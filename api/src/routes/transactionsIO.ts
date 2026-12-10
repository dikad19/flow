import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { requireMember } from "../lib/access";
import { categoryLabel } from "../lib/categoryLabels";
import { visibleTo, txInclude } from "./transactions";

export const transactionsIORouter = Router({ mergeParams: true });

type TxType = "INCOME" | "EXPENSE" | "TRANSFER";

const MAX_IMPORT_ROWS = 5000;
const MAX_EXPORT_ROWS = 20000;
const MAX_MONEY = 1e13;
const CHUNK = 500;
const DAY_MS = 86_400_000;
const MAX_WALLETS = 30;
const MAX_WALLET_NAME = 40;

const DEFAULT_TITLE: Record<TxType, string> = {
  INCOME: "Pemasukan",
  EXPENSE: "Pengeluaran",
  TRANSFER: "Transfer",
};

/* ---------- Header & nilai yang diterima ---------- */

const ALIASES: Record<string, string[]> = {
  date: ["tanggal", "tgl", "date"],
  type: ["tipe", "jenis", "type"],
  amount: ["jumlah", "nominal", "amount"],
  wallet: ["dompet", "wallet", "akun"],
  category: ["kategori", "category"],
  title: ["judul", "title"],
  note: ["catatan", "note", "keterangan"],
  merchant: ["merchant", "toko"],
  toWallet: ["dompet_tujuan", "to_wallet", "tujuan"],
  fee: ["biaya_admin", "biaya", "fee"],
  visibility: ["visibilitas", "visibility"],
};

const FIELD_BY_HEADER = new Map<string, string>();
for (const [field, names] of Object.entries(ALIASES)) {
  for (const n of names) FIELD_BY_HEADER.set(n, field);
}

const TYPE_ALIASES: Record<string, TxType> = {
  income: "INCOME",
  pemasukan: "INCOME",
  masuk: "INCOME",
  expense: "EXPENSE",
  pengeluaran: "EXPENSE",
  keluar: "EXPENSE",
  transfer: "TRANSFER",
};

const normHeader = (k: string) =>
  k
    .replace(/^\uFEFF/, "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");

// Ekspor menambah "'" di depan teks berawalan = + - @ (anti formula injection)
const clean = (v: string) => v.trim().replace(/^'(?=[=+\-@])/, "");

function toFields(data: Record<string, string>) {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(data)) {
    const f = FIELD_BY_HEADER.get(normHeader(k));
    if (f && out[f] === undefined) out[f] = clean(v);
  }
  return out;
}

function guessWalletType(name: string) {
  const n = name.toLowerCase();
  if (/(tunai|cash)/.test(n)) return "CASH" as const;
  if (/(gopay|ovo|dana|shopeepay|linkaja)/.test(n)) return "EWALLET" as const;
  if (/(bca|bri|bni|mandiri|cimb|permata|jago|seabank|btn|bank)/.test(n)) {
    return "BANK" as const;
  }
  return "OTHER" as const;
}

function parseDay(s: string, tzOffset: number): Date | null {
  const t = s.trim();
  let y: number, m: number, d: number;
  let mt = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/.exec(t);
  if (mt) {
    [y, m, d] = [Number(mt[1]), Number(mt[2]), Number(mt[3])];
  } else if ((mt = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/.exec(t))) {
    [d, m, y] = [Number(mt[1]), Number(mt[2]), Number(mt[3])];
  } else {
    return null;
  }
  const probe = new Date(Date.UTC(y, m - 1, d));
  if (
    probe.getUTCFullYear() !== y ||
    probe.getUTCMonth() !== m - 1 ||
    probe.getUTCDate() !== d
  ) {
    return null;
  }
  // jam 12:00 waktu lokal klien, sama seperti noonDaysAgo di form tambah
  return new Date(Date.UTC(y, m - 1, d, 12, 0, 0) + tzOffset * 60_000);
}

const dayKey = (date: Date, tzOffset: number) =>
  new Date(date.getTime() - tzOffset * 60_000).toISOString().slice(0, 10);

/**
 * Menerima "25000", "25000.50", "1.500.000", "1,500,000.50", "Rp 25.000".
 * Satu pemisah yang diikuti tepat 3 digit dianggap pemisah ribuan ("1.500" = 1500).
 */
function parseAmount(raw: string): number | null {
  let s = raw.replace(/rp\.?/gi, "").replace(/\s/g, "");
  if (!/^\d[\d.,]*$/.test(s)) return null;
  const dots = (s.match(/\./g) ?? []).length;
  const commas = (s.match(/,/g) ?? []).length;
  if (dots && commas) {
    const dec = s.lastIndexOf(".") > s.lastIndexOf(",") ? "." : ",";
    const grp = dec === "." ? "," : ".";
    s = s.split(grp).join("").replace(dec, ".");
  } else if (dots || commas) {
    const sep = dots ? "." : ",";
    const count = dots || commas;
    const tail = s.length - s.lastIndexOf(sep) - 1;
    if (count > 1 || tail === 3) s = s.split(sep).join("");
    else s = s.replace(sep, ".");
  }
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return Math.round(n * 100) / 100;
}

/* ---------- Impor ---------- */

const importSchema = z.object({
  rows: z
    .array(
      z.object({
        line: z.number().int().positive(),
        data: z.record(z.string(), z.string().max(1000)),
      }),
    )
    .min(1)
    .max(MAX_IMPORT_ROWS),
  dryRun: z.boolean().default(true),
  createMissingWallets: z.boolean().default(false),
  skipDuplicates: z.boolean().default(true),
  defaultWalletId: z.string().min(1).optional(),
  tzOffset: z.number().int().min(-840).max(840).default(0),
  fileName: z.string().trim().max(200).default("import.csv"),
});

type Issue = { line: number; message: string };

type OkRow = {
  line: number;
  type: TxType;
  amount: number;
  fee: number;
  walletId: string;
  toWalletId: string | null;
  categoryId: string | null;
  title: string;
  note: string | null;
  merchant: string | null;
  date: Date;
  visibility: "SHARED" | "PRIVATE";
  sig: string;
};

const signature = (r: {
  day: string;
  type: string;
  amount: number;
  walletId: string;
  toWalletId: string | null;
  title: string;
}) =>
  [
    r.day,
    r.type,
    r.amount.toFixed(2),
    r.walletId,
    r.toWalletId ?? "",
    r.title.toLowerCase(),
  ].join("|");

transactionsIORouter.post(
  "/import",
  requireMember("MEMBER"),
  async (req, res) => {
    const parsed = importSchema.safeParse(req.body);
    if (!parsed.success) {
      return res
        .status(400)
        .json({ error: "Data tidak valid", details: parsed.error.issues });
    }
    const v = parsed.data;
    const me = req.membership!;
    const tz = v.tzOffset;

    const [wallets, categories] = await Promise.all([
      prisma.wallet.findMany({
        where: { spaceId: me.spaceId, isArchived: false },
        select: { id: true, name: true },
      }),
      prisma.category.findMany({
        where: { spaceId: me.spaceId, isArchived: false },
        select: { id: true, name: true, type: true },
      }),
    ]);

    const walletByName = new Map<string, string>();
    for (const w of wallets) {
      const k = w.name.trim().toLowerCase();
      if (!walletByName.has(k)) walletByName.set(k, w.id);
    }
    if (v.defaultWalletId && !wallets.some((w) => w.id === v.defaultWalletId)) {
      return res.status(400).json({ error: "Dompet default tidak ditemukan" });
    }
    const pendingNames = new Map<string, string>(); // key -> nama tampilan

    const resolveWallet = (raw: string): string | undefined => {
      const name = raw.trim();
      const k = name.toLowerCase();
      const found = walletByName.get(k);
      if (found) return found;
      if (!v.createMissingWallets || name.length > MAX_WALLET_NAME) {
        return undefined;
      }
      if (!pendingNames.has(k)) pendingNames.set(k, name);
      return `new:${k}`;
    };

    const missingWallet = (raw: string, label: string) =>
      v.createMissingWallets && raw.trim().length > MAX_WALLET_NAME
        ? `${label} "${raw.slice(0, 20)}…" terlalu panjang (maks ${MAX_WALLET_NAME} karakter)`
        : `${label} "${raw}" tidak ditemukan`;
    // nama asli dan label Indonesia sama-sama dikenali
    const catByType: Record<
      "INCOME" | "EXPENSE",
      Map<string, { id: string; name: string }>
    > = { INCOME: new Map(), EXPENSE: new Map() };
    for (const c of categories) {
      const map = catByType[c.type as "INCOME" | "EXPENSE"];
      const entry = { id: c.id, name: c.name };
      for (const key of [c.name, categoryLabel(c.name)]) {
        const k = key.trim().toLowerCase();
        if (!map.has(k)) map.set(k, entry);
      }
    }

    const ok: OkRow[] = [];
    const errors: Issue[] = [];
    const warnings: Issue[] = [];

    for (const { line, data } of v.rows) {
      const f = toFields(data);
      const err = (message: string) => errors.push({ line, message });
      const warn = (message: string) => warnings.push({ line, message });

      const type = TYPE_ALIASES[(f.type ?? "").toLowerCase()];
      if (!type) {
        err(
          `Tipe "${f.type ?? ""}" tidak dikenal (pakai INCOME, EXPENSE, atau TRANSFER)`,
        );
        continue;
      }

      const date = f.date ? parseDay(f.date, tz) : null;
      if (!date) {
        err("Tanggal tidak valid (pakai YYYY-MM-DD atau DD/MM/YYYY)");
        continue;
      }
      if (date.getTime() > Date.now() + DAY_MS) {
        err("Tanggal di masa depan");
        continue;
      }

      const amount = f.amount ? parseAmount(f.amount) : null;
      if (amount === null || amount <= 0 || amount > MAX_MONEY) {
        err("Jumlah tidak valid (harus angka lebih dari 0)");
        continue;
      }

      let walletId: string | undefined;
      if (f.wallet) {
        walletId = resolveWallet(f.wallet);
        if (!walletId) {
          err(missingWallet(f.wallet, "Dompet"));
          continue;
        }
      } else if (v.defaultWalletId) {
        walletId = v.defaultWalletId;
      } else {
        err("Dompet kosong");
        continue;
      }

      let toWalletId: string | null = null;
      let fee = 0;
      let categoryId: string | null = null;
      let categoryName: string | null = null;

      if (type === "TRANSFER") {
        if (!f.toWallet) {
          err("Dompet tujuan wajib untuk transfer");
          continue;
        }
        const to = resolveWallet(f.toWallet);
        if (!to) {
          err(missingWallet(f.toWallet, "Dompet tujuan"));
          continue;
        }
        if (to === walletId) {
          err("Dompet tujuan harus berbeda dari dompet asal");
          continue;
        }
        toWalletId = to;
        if (f.fee) {
          const fv = parseAmount(f.fee);
          if (fv === null || fv > MAX_MONEY) {
            err("Biaya admin tidak valid");
            continue;
          }
          fee = fv;
        }
        if (f.category) warn("Transfer tidak memakai kategori, diabaikan");
      } else {
        if (f.toWallet) warn("Dompet tujuan hanya untuk transfer, diabaikan");
        if (f.fee) warn("Biaya admin hanya untuk transfer, diabaikan");
        if (f.category) {
          const c = catByType[type].get(f.category.toLowerCase());
          if (c) {
            categoryId = c.id;
            categoryName = c.name;
          } else {
            warn(`Kategori "${f.category}" tidak ditemukan, dikosongkan`);
          }
        }
      }

      let visibility: "SHARED" | "PRIVATE" = "SHARED";
      const vis = (f.visibility ?? "").toUpperCase();
      if (vis === "PRIVATE" || vis === "PRIBADI") visibility = "PRIVATE";
      else if (vis && vis !== "SHARED" && vis !== "BERSAMA") {
        warn(`Visibilitas "${f.visibility}" tidak dikenal, dipakai SHARED`);
      }

      const cut = (s: string | undefined, max: number, label: string) => {
        if (!s) return null;
        if (s.length > max) warn(`${label} dipotong jadi ${max} karakter`);
        return s.slice(0, max);
      };
      const titleIn = cut(f.title, 100, "Judul");
      const title = titleIn ?? categoryName ?? DEFAULT_TITLE[type];

      ok.push({
        line,
        type,
        amount,
        fee,
        walletId,
        toWalletId,
        categoryId,
        title,
        note: cut(f.note, 500, "Catatan"),
        merchant: cut(f.merchant, 100, "Merchant"),
        date,
        visibility,
        sig: signature({
          day: dayKey(date, tz),
          type,
          amount,
          walletId,
          toWalletId,
          title,
        }),
      });
    }

    /* ----- Deteksi duplikat (multiset) ----- */
    // Transaksi yang sudah ada dihitung per tanda tangan. Baris ke-n di file
    // dengan tanda tangan yang sama dianggap duplikat hanya kalau yang sudah
    // ada jumlahnya lebih dari n. Jadi dua kopi yang sama-sama sah di dalam
    // satu file tetap masuk, tapi mengimpor file yang sama dua kali tidak
    // menggandakan data.
    const duplicateLines = new Set<number>();
    if (ok.length > 0) {
      const times = ok.map((r) => r.date.getTime());
      const existing = await prisma.transaction.findMany({
        where: {
          spaceId: me.spaceId,
          deletedAt: null,
          ...visibleTo(me.userId),
          date: {
            gte: new Date(Math.min(...times) - DAY_MS),
            lt: new Date(Math.max(...times) + DAY_MS),
          },
        },
        select: {
          type: true,
          amount: true,
          walletId: true,
          toWalletId: true,
          title: true,
          date: true,
        },
      });
      const have = new Map<string, number>();
      for (const e of existing) {
        const s = signature({
          day: dayKey(e.date, tz),
          type: e.type,
          amount: Number(e.amount),
          walletId: e.walletId,
          toWalletId: e.toWalletId,
          title: e.title,
        });
        have.set(s, (have.get(s) ?? 0) + 1);
      }
      const seen = new Map<string, number>();
      for (const r of ok) {
        const idx = seen.get(r.sig) ?? 0;
        seen.set(r.sig, idx + 1);
        if (idx < (have.get(r.sig) ?? 0)) duplicateLines.add(r.line);
      }
    }

    const toImport = v.skipDuplicates
      ? ok.filter((r) => !duplicateLines.has(r.line))
      : ok;

    const usedNew = new Set<string>();
    for (const r of toImport) {
      if (r.walletId.startsWith("new:")) usedNew.add(r.walletId.slice(4));
      if (r.toWalletId?.startsWith("new:")) usedNew.add(r.toWalletId.slice(4));
    }
    const newWallets = [...usedNew].map((key) => {
      const name = pendingNames.get(key)!;
      return { key, name, type: guessWalletType(name) };
    });

    if (wallets.length + newWallets.length > MAX_WALLETS) {
      return res.status(409).json({
        error: `Impor ini butuh ${newWallets.length} dompet baru, padahal batas ${MAX_WALLETS} dompet per space (sekarang ${wallets.length}). Kurangi nama dompet di file atau arsipkan dompet yang tidak dipakai.`,
      });
    }

    const totals = { income: 0, expense: 0, transfer: 0 };
    for (const r of toImport) {
      if (r.type === "INCOME") totals.income += r.amount;
      else if (r.type === "EXPENSE") totals.expense += r.amount;
      else totals.transfer += r.amount;
    }
    const days = toImport.map((r) => dayKey(r.date, tz)).sort();

    const summary = {
      total: v.rows.length,
      importable: toImport.length,
      duplicates: duplicateLines.size,
      errorCount: errors.length,
      newWallets: newWallets.map(({ name, type }) => ({ name, type })),
      errors: errors.slice(0, 100),
      warningCount: warnings.length,
      warnings: warnings.slice(0, 50),
      range: days.length ? { from: days[0], to: days[days.length - 1] } : null,
      totals,
    };

    if (v.dryRun) return res.json({ dryRun: true, ...summary });

    if (toImport.length === 0) {
      return res
        .status(400)
        .json({ error: "Tidak ada baris yang bisa diimpor" });
    }

    await prisma.$transaction(
      async (tx) => {
        const idByKey = new Map<string, string>();
        let order = wallets.length;
        for (const w of newWallets) {
          const created = await tx.wallet.create({
            data: {
              spaceId: me.spaceId,
              ownerId: me.userId,
              name: w.name,
              type: w.type,
              currency: me.space.currency,
              initialBalance: 0,
              sortOrder: order++,
            },
            select: { id: true },
          });
          idByKey.set(w.key, created.id);
        }
        const real = (id: string | null) =>
          id && id.startsWith("new:") ? idByKey.get(id.slice(4))! : id;

        const data = toImport.map((r) => ({
          spaceId: me.spaceId,
          createdById: me.userId,
          type: r.type,
          walletId: real(r.walletId)!,
          toWalletId: real(r.toWalletId),
          categoryId: r.categoryId,
          amount: r.amount,
          fee: r.fee,
          currency: me.space.currency,
          title: r.title,
          note: r.note,
          merchant: r.merchant,
          date: r.date,
          visibility: r.visibility,
        }));
        for (let i = 0; i < data.length; i += CHUNK) {
          await tx.transaction.createMany({ data: data.slice(i, i + CHUNK) });
        }

        await tx.importJob.create({
          data: {
            spaceId: me.spaceId,
            walletId: v.defaultWalletId ?? null,
            userId: me.userId,
            source: "CSV",
            status: "COMPLETED",
            fileName: v.fileName,
            fileUrl: "",
            totalRows: v.rows.length,
            importedRows: toImport.length,
            skippedRows: v.rows.length - toImport.length,
            errors: errors.slice(0, 100),
            finishedAt: new Date(),
          },
        });
      },
      { timeout: 60_000, maxWait: 10_000 },
    );

    res.status(201).json({
      dryRun: false,
      ...summary,
      imported: toImport.length,
    });
  },
);

/* ---------- Ekspor ---------- */

const exportSchema = z.object({
  from: z.coerce.date().optional(), // inklusif
  to: z.coerce.date().optional(), // eksklusif
  walletId: z.string().min(1).optional(),
  tzOffset: z.coerce.number().int().min(-840).max(840).default(0),
});

transactionsIORouter.get("/export", requireMember(), async (req, res) => {
  const parsed = exportSchema.safeParse(req.query);
  if (!parsed.success) {
    return res
      .status(400)
      .json({ error: "Parameter tidak valid", details: parsed.error.issues });
  }
  const q = parsed.data;
  const me = req.membership!;

  const rows = await prisma.transaction.findMany({
    where: {
      spaceId: me.spaceId,
      deletedAt: null,
      ...visibleTo(me.userId), // transaksi privat orang lain tidak ikut
      ...(q.from || q.to ? { date: { gte: q.from, lt: q.to } } : {}),
      ...(q.walletId
        ? {
            AND: [
              { OR: [{ walletId: q.walletId }, { toWalletId: q.walletId }] },
            ],
          }
        : {}),
    },
    include: txInclude,
    orderBy: [{ date: "asc" }, { createdAt: "asc" }, { id: "asc" }],
    take: MAX_EXPORT_ROWS + 1,
  });

  const truncated = rows.length > MAX_EXPORT_ROWS;
  const items = truncated ? rows.slice(0, MAX_EXPORT_ROWS) : rows;

  res.json({
    truncated,
    rows: items.map((t) => ({
      date: dayKey(t.date, q.tzOffset),
      type: t.type,
      amount: Number(t.amount),
      wallet: t.wallet.name,
      category: t.category ? categoryLabel(t.category.name) : "",
      title: t.title,
      note: t.note ?? "",
      merchant: t.merchant ?? "",
      toWallet: t.toWallet?.name ?? "",
      fee: t.type === "TRANSFER" ? Number(t.fee) : 0,
      visibility: t.visibility,
    })),
  });
});
