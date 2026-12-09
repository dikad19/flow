import { prisma } from "../lib/prisma";

/**
 * Push notification lewat Expo Push Service.
 *
 * Cara kerja: setiap baris di tabel `notifications` yang belum punya `pushedAt`
 * dikirim sebagai push ke semua perangkat milik user itu. Jadi semua sumber
 * notifikasi (undangan, utang, tagihan, target tabungan, anggaran, dst.) otomatis
 * ikut dapat push tanpa mengubah kode masing-masing.
 *
 * - Klaim baris memakai UPDATE ... FOR UPDATE SKIP LOCKED, aman di banyak instance.
 * - Hanya notifikasi yang dibuat dalam 15 menit terakhir yang dikirim, jadi
 *   notifikasi lama tidak ikut meledak setelah deploy.
 * - Token yang sudah tidak valid (DeviceNotRegistered) dihapus otomatis.
 * - "ok" pada tiket hanya berarti Expo menerima pesan. Hasil ke FCM/APNs baru
 *   ada di receipt, jadi receipt dicek ~2 menit kemudian dan error-nya dicatat
 *   (mis. InvalidCredentials = kunci FCM V1 belum terpasang / salah project).
 *   Antrean receipt ada di memori, jadi hilang kalau server restart.
 *
 * Env opsional: EXPO_ACCESS_TOKEN (kalau "Enhanced Push Security" diaktifkan di Expo),
 *               DISABLE_PUSH=true untuk mematikan.
 */

const EXPO_URL = "https://exp.host/--/api/v2/push/send";
const EXPO_RECEIPTS_URL = "https://exp.host/--/api/v2/push/getReceipts";
const CLAIM_WINDOW_MS = 15 * 60_000;
const BATCH = 100;
const INTERVAL_MS = 15_000;
const RECEIPT_MIN_AGE_MS = 2 * 60_000;
const RECEIPT_MAX_AGE_MS = 30 * 60_000;

/** Layar yang dibuka saat notifikasi diketuk */
const URL_BY_TYPE: Record<string, string> = {
  INVITATION_RECEIVED: "/invitations",
  INVITATION_ACCEPTED: "/notifications",
  INVITATION_DECLINED: "/notifications",
  BUDGET_ALERT: "/budgets",
  BILL_DUE: "/",
  DEBT_DUE: "/debts",
  GOAL_ACHIEVED: "/goals",
  SETTLEMENT_REQUEST: "/settlements",
  SETTLEMENT_CONFIRMED: "/settlements",
  SYSTEM: "/notifications",
};

type Claimed = {
  id: string;
  userId: string;
  type: string;
  title: string;
  body: string | null;
};

type ExpoMessage = {
  to: string;
  title: string;
  body?: string;
  sound: "default";
  channelId: "default";
  priority: "high";
  badge?: number;
  data: { notificationId: string; type: string; url: string };
};

type ExpoTicket = {
  id?: string;
  status: "ok" | "error";
  message?: string;
  details?: { error?: string };
};

type ExpoReceipt = {
  status: "ok" | "error";
  message?: string;
  details?: { error?: string };
};

type PendingReceipt = { id: string; token: string; at: number };
const pending: PendingReceipt[] = [];

function expoHeaders() {
  return {
    Accept: "application/json",
    "Content-Type": "application/json",
    ...(process.env.EXPO_ACCESS_TOKEN
      ? { Authorization: `Bearer ${process.env.EXPO_ACCESS_TOKEN}` }
      : {}),
  };
}

/** Ambil dan tandai notifikasi yang belum dikirim, secara atomik */
async function claim(): Promise<Claimed[]> {
  const since = new Date(Date.now() - CLAIM_WINDOW_MS);
  return prisma.$queryRaw<Claimed[]>`
    UPDATE notifications
    SET "pushedAt" = now()
    WHERE id IN (
      SELECT id FROM notifications
      WHERE "pushedAt" IS NULL AND "createdAt" > ${since}
      ORDER BY "createdAt" ASC
      LIMIT ${BATCH}
      FOR UPDATE SKIP LOCKED
    )
    RETURNING id, "userId", type::text AS type, title, body
  `;
}

/** Kirim ke Expo per 100 pesan. Mengembalikan id notifikasi yang gagal terkirim. */
async function sendAll(messages: ExpoMessage[]): Promise<Set<string>> {
  const failed = new Set<string>();
  const dead = new Set<string>();

  for (let i = 0; i < messages.length; i += 100) {
    const chunk = messages.slice(i, i + 100);
    try {
      const res = await fetch(EXPO_URL, {
        method: "POST",
        headers: expoHeaders(),
        body: JSON.stringify(chunk),
      });
      if (!res.ok) throw new Error(`Expo ${res.status}: ${await res.text()}`);

      const json = (await res.json()) as { data?: ExpoTicket[] };
      (json.data ?? []).forEach((t, idx) => {
        if (t.status === "ok" && t.id) {
          pending.push({ id: t.id, token: chunk[idx].to, at: Date.now() });
        } else if (
          t.status === "error" &&
          t.details?.error === "DeviceNotRegistered"
        ) {
          dead.add(chunk[idx].to);
        } else if (t.status === "error") {
          console.warn("[push] ditolak Expo:", t.details?.error, t.message);
        }
      });
    } catch (e) {
      console.error("[push] gagal mengirim ke Expo", e);
      for (const m of chunk) failed.add(m.data.notificationId);
    }
  }

  if (dead.size > 0) {
    await prisma.pushToken.deleteMany({ where: { token: { in: [...dead] } } });
  }
  return failed;
}

/** Cek hasil pengiriman ke FCM/APNs dan catat error-nya */
async function checkReceipts(): Promise<void> {
  const now = Date.now();
  for (let i = pending.length - 1; i >= 0; i--) {
    if (now - pending[i].at > RECEIPT_MAX_AGE_MS) pending.splice(i, 1);
  }
  const ready = pending
    .filter((p) => now - p.at >= RECEIPT_MIN_AGE_MS)
    .slice(0, 300);
  if (ready.length === 0) return;

  const res = await fetch(EXPO_RECEIPTS_URL, {
    method: "POST",
    headers: expoHeaders(),
    body: JSON.stringify({ ids: ready.map((r) => r.id) }),
  });
  if (!res.ok) throw new Error(`Expo receipts ${res.status}`);

  const json = (await res.json()) as { data?: Record<string, ExpoReceipt> };
  const done = new Set<string>();
  const dead = new Set<string>();

  for (const r of ready) {
    const receipt = json.data?.[r.id];
    if (!receipt) continue; // belum tersedia, dicek lagi nanti
    done.add(r.id);
    if (receipt.status === "error") {
      console.warn(
        `[push] receipt error: ${receipt.details?.error ?? "?"} - ${receipt.message ?? ""}`,
      );
      if (receipt.details?.error === "DeviceNotRegistered") dead.add(r.token);
    }
  }

  if (done.size > 0) {
    for (let i = pending.length - 1; i >= 0; i--) {
      if (done.has(pending[i].id)) pending.splice(i, 1);
    }
  }
  if (dead.size > 0) {
    await prisma.pushToken.deleteMany({ where: { token: { in: [...dead] } } });
  }
}

export async function dispatchPushes(): Promise<number> {
  await checkReceipts().catch((e) =>
    console.error("[push] gagal cek receipt", e),
  );

  const rows = await claim();
  if (rows.length === 0) return 0;

  const userIds = [...new Set(rows.map((r) => r.userId))];
  const [tokens, unread] = await Promise.all([
    prisma.pushToken.findMany({
      where: { userId: { in: userIds } },
      select: { userId: true, token: true },
    }),
    prisma.notification.groupBy({
      by: ["userId"],
      where: { userId: { in: userIds }, isRead: false },
      _count: { _all: true },
    }),
  ]);

  const tokensBy = new Map<string, string[]>();
  for (const t of tokens) {
    const list = tokensBy.get(t.userId) ?? [];
    list.push(t.token);
    tokensBy.set(t.userId, list);
  }
  const unreadBy = new Map(unread.map((u) => [u.userId, u._count._all]));

  const messages: ExpoMessage[] = [];
  for (const r of rows) {
    for (const token of tokensBy.get(r.userId) ?? []) {
      messages.push({
        to: token,
        title: r.title,
        body: r.body ?? undefined,
        sound: "default",
        channelId: "default",
        priority: "high",
        badge: unreadBy.get(r.userId),
        data: {
          notificationId: r.id,
          type: r.type,
          url: URL_BY_TYPE[r.type] ?? "/notifications",
        },
      });
    }
  }

  // Catatan penting untuk debugging: kalau "pesan" = 0, user belum punya token
  // (cek tabel push_tokens), bukan masalah pengiriman.
  console.log(
    `[push] ${rows.length} notifikasi untuk ${userIds.length} user, ${messages.length} pesan ke perangkat`,
  );

  if (messages.length > 0) {
    const failed = await sendAll(messages);
    if (failed.size > 0) {
      // lepas lagi supaya dicoba ulang di putaran berikutnya (selama < 15 menit)
      await prisma.notification.updateMany({
        where: { id: { in: [...failed] } },
        data: { pushedAt: null },
      });
    }
  }
  return rows.length;
}

/** Panggil sekali dari server.ts. Matikan dengan DISABLE_PUSH=true. */
export function startPushDispatcher() {
  if (process.env.DISABLE_PUSH === "true") return;

  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      await dispatchPushes();
    } catch (e) {
      console.error("[push] gagal", e);
    } finally {
      running = false;
    }
  };

  setInterval(tick, INTERVAL_MS).unref();
}
