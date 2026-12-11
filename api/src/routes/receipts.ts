import { Router } from "express";
import { asyncHandler } from "../lib/asyncHandler"; // ganti jadi `import asyncHandler from` kalau default export
import { requireAuth } from "../middleware/auth";

const router = Router();

const MODEL = process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite";
const MAX_BASE64 = 6_000_000; // ±4,5 MB gambar
const ALLOWED_MIME = ["image/jpeg", "image/png", "image/webp"];
const TYPES = ["EXPENSE", "INCOME", "TRANSFER"];
const WALLET_TYPES = [
  "CASH",
  "BANK",
  "EWALLET",
  "CREDIT_CARD",
  "PAYLATER",
  "SAVINGS",
  "INVESTMENT",
  "OTHER",
];

type WalletHint = { name: string; type: string; institution?: string };

// Pembatas sederhana per user (in-memory): 20 scan / 24 jam
const hits = new Map<string, number[]>();
function allow(userId: string, max = 20, windowMs = 24 * 60 * 60 * 1000) {
  const now = Date.now();
  const recent = (hits.get(userId) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) {
    hits.set(userId, recent);
    return false;
  }
  recent.push(now);
  hits.set(userId, recent);
  return true;
}

const num = (v: unknown) =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v) : null;
const str = (v: unknown, max: number) =>
  typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null;

function buildPrompt(categories: string[], wallets: WalletHint[]) {
  const today = new Date().toISOString().slice(0, 10);
  const walletList =
    wallets
      .map(
        (w, i) =>
          `${i}. ${w.name} (${w.type}${w.institution ? `, ${w.institution}` : ""})`,
      )
      .join("\n") || "(kosong)";

  return `Ekstrak data transaksi dari gambar ini. Gambar bisa berupa foto struk atau screenshot dari aplikasi (Gojek, Grab, Shopee, Tokopedia, m-banking, e-wallet, bukti transfer). Hari ini ${today}.
Balas HANYA JSON:
{"type": "EXPENSE"|"INCOME"|"TRANSFER"|null, "merchant": string|null, "date": "YYYY-MM-DD"|null, "total": number|null, "category": string|null,
 "paymentMethod": {"name": string, "type": "${WALLET_TYPES.join('"|"')}"}|null, "walletIndex": number|null}
Aturan:
- "type": EXPENSE jika membayar/belanja atau transfer ke orang lain; INCOME jika menerima uang; TRANSFER jika memindahkan uang antar rekening/dompet milik sendiri (mis. top up e-wallet).
- "total": jumlah akhir yang dibayar setelah diskon, ongkir, dan biaya. Bukan subtotal, bukan saldo. Rupiah tanpa pemisah ribuan (Rp 25.000 -> 25000).
- "date": ubah format Indonesia ("11 Des 2026") ke YYYY-MM-DD.
- "merchant": nama toko/layanan atau nama penerima/pengirim.
- "category": pilih dari daftar ini saja, persis seperti tertulis: ${categories.join(", ") || "-"}. Jika tidak cocok atau type bukan EXPENSE, null.
- Marketplace (Shopee, Tokopedia, dll): "total" = Total Pembayaran setelah voucher, diskon, dan ongkir, bukan Total Harga Produk. Abaikan koin dan cashback. Jika pesanan dibatalkan/refund, semua field null.
- "paymentMethod": metode/sumber dana yang dipakai membayar, persis seperti tertulis di gambar (mis. "GoPay", "ShopeePay", "SPayLater", "BCA", "Tunai"). Null jika tidak tertulis. Isi "type" dengan jenis yang paling sesuai.
- "walletIndex": nomor dompet dari daftar di bawah yang paling cocok dengan paymentMethod (cocokkan nama DAN jenis; "Tunai/COD" cocok dengan CASH). Jika tidak ada yang cocok, atau ada beberapa kandidat yang sama kuat, isi null. Jangan menebak.
Daftar dompet:
${walletList}
- Jika tidak terbaca, isi null. Jangan menebak.`;
}

router.post(
  "/scan",
  requireAuth,
  asyncHandler(async (req, res) => {
    const {
      image,
      mimeType = "image/jpeg",
      categories = [],
      wallets = [],
    } = req.body ?? {};

    if (typeof image !== "string" || !image) {
      return res.status(400).json({ error: "Gambar tidak ditemukan." });
    }
    if (image.length > MAX_BASE64) {
      return res.status(413).json({ error: "Gambar terlalu besar." });
    }
    if (!ALLOWED_MIME.includes(mimeType)) {
      return res.status(400).json({ error: "Format gambar tidak didukung." });
    }
    if (!allow(req.userId!)) {
      return res
        .status(429)
        .json({ error: "Batas scan hari ini tercapai. Coba lagi besok." });
    }

    const cats: string[] = Array.isArray(categories)
      ? categories.filter((c: unknown) => typeof c === "string").slice(0, 60)
      : [];

    const ws: WalletHint[] = Array.isArray(wallets)
      ? wallets
          .filter((w: any) => w && typeof w.name === "string")
          .slice(0, 30)
          .map((w: any) => ({
            name: String(w.name).slice(0, 40),
            type: WALLET_TYPES.includes(w.type) ? w.type : "OTHER",
            institution:
              typeof w.institution === "string"
                ? w.institution.slice(0, 40)
                : undefined,
          }))
      : [];

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({
        error: "GEMINI_API_KEY kosong di server (.env tidak terbaca?)",
      });
    }

    let r: Response;
    try {
      r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": process.env.GEMINI_API_KEY,
          },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  { text: buildPrompt(cats, ws) },
                  { inline_data: { mime_type: mimeType, data: image } },
                ],
              },
            ],
            generationConfig: {
              responseMimeType: "application/json",
              temperature: 0,
            },
          }),
        },
      );
    } catch (e) {
      console.error("Gemini fetch failed", e);
      return res.status(502).json({
        error: `Fetch gagal: ${(e as Error).message}`,
      });
    }

    if (!r.ok) {
      const body = await r.text();
      console.error("Gemini error", r.status, body);
      const debug = process.env.NODE_ENV !== "production";
      return res.status(502).json({
        error: debug
          ? `Gemini ${r.status}: ${body.replace(/\s+/g, " ").slice(0, 300)}`
          : "Layanan scan sedang bermasalah. Isi manual dulu ya.",
      });
    }

    const data: any = await r.json();
    const text = (data.candidates?.[0]?.content?.parts ?? [])
      .map((p: any) => p.text ?? "")
      .join("");

    let raw: any;
    try {
      raw = JSON.parse(text);
    } catch {
      return res
        .status(422)
        .json({ error: "Struk tidak terbaca. Coba foto lebih jelas." });
    }

    // Validasi: jangan percaya mentah-mentah output model
    const category =
      cats.find(
        (c) => c.toLowerCase() === String(raw.category ?? "").toLowerCase(),
      ) ?? null;

    const date =
      typeof raw.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.date)
        ? raw.date
        : null;

    const walletIndex =
      Number.isInteger(raw.walletIndex) &&
      raw.walletIndex >= 0 &&
      raw.walletIndex < ws.length
        ? raw.walletIndex
        : null;

    const pmName = str(raw.paymentMethod?.name, 40);

    res.json({
      type: TYPES.includes(raw.type) ? raw.type : null,
      merchant: str(raw.merchant, 100),
      date,
      total: num(raw.total),
      category,
      walletIndex,
      paymentMethod: pmName
        ? {
            name: pmName,
            type: WALLET_TYPES.includes(raw.paymentMethod?.type)
              ? raw.paymentMethod.type
              : "OTHER",
          }
        : null,
    });
  }),
);

export default router;
