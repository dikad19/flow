import { prisma } from "../lib/prisma";
import { notifyMany, type NotifyInput } from "../lib/notify";

/**
 * Pengingat terjadwal. Berjalan tiap jam, aman dijalankan berulang (atau di banyak
 * instance) karena setiap notifikasi punya dedupeKey yang unik per user.
 *
 * Pengingat hanya dibuat antara jam 08.00 dan 21.00 waktu Jakarta, supaya
 * push notification tidak membangunkan orang tengah malam.
 */

const REMINDER_TZ = "Asia/Jakarta"; // tanggal jatuh tempo dihitung di zona ini
const DAY_MS = 86_400_000;
const SEND_FROM_HOUR = 8;
const SEND_UNTIL_HOUR = 21;

const DEBT_SOON_DAYS = 3; // ingatkan mulai H-3
const OVERDUE_LOOKBACK_DAYS = 7; // utang yang telat lebih lama dari ini tidak diingatkan lagi

const BILL_OVERDUE_DAYS = 3; // tagihan telat lebih dari ini tidak diingatkan lagi
const BILL_MAX_SOON_DAYS = 14; // batas atas remindDaysBefore

const idr = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

/** "YYYY-MM-DD" di zona waktu tertentu */
function dateKey(d: Date, tz = REMINDER_TZ): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

/** Jam (0-23) di zona waktu tertentu */
function localHour(d: Date, tz = REMINDER_TZ): number {
  return Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: tz,
      hour: "2-digit",
      hourCycle: "h23",
    }).format(d),
  );
}

/** Nomor hari (UTC) dari "YYYY-MM-DD", untuk selisih hari yang bebas DST */
function dayNumber(key: string): number {
  const [y, m, d] = key.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / DAY_MS;
}

/** "YYYY-MM-DD" ditambah n hari */
function addDays(key: string, n: number): string {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/* ------------------------------------------------------------------ */
/* DEBT_DUE: utang/piutang mendekati atau lewat jatuh tempo             */
/* Satu notifikasi per tahap: "soon" (H-3), "today" (H), "overdue"       */
/* ------------------------------------------------------------------ */
type DueState = "soon" | "today" | "overdue";

const DEBT_TITLE: Record<"DEBT" | "RECEIVABLE", Record<DueState, string>> = {
  DEBT: {
    soon: "Utang segera jatuh tempo",
    today: "Utang jatuh tempo hari ini",
    overdue: "Utang sudah lewat jatuh tempo",
  },
  RECEIVABLE: {
    soon: "Piutang segera jatuh tempo",
    today: "Piutang jatuh tempo hari ini",
    overdue: "Piutang sudah lewat jatuh tempo",
  },
};

export async function remindDebts(now = new Date()): Promise<number> {
  const today = dayNumber(dateKey(now));

  const debts = await prisma.debt.findMany({
    where: {
      status: { in: ["ACTIVE", "OVERDUE"] },
      remaining: { gt: 0 },
      dueDate: {
        gte: new Date(now.getTime() - (OVERDUE_LOOKBACK_DAYS + 1) * DAY_MS),
        lte: new Date(now.getTime() + (DEBT_SOON_DAYS + 1) * DAY_MS),
      },
    },
    select: {
      id: true,
      type: true,
      counterpartyName: true,
      dueDate: true,
      createdById: true,
    },
  });

  const items: NotifyInput[] = [];
  for (const d of debts) {
    if (!d.dueDate) continue;
    const dueKey = dateKey(d.dueDate);
    const daysLeft = dayNumber(dueKey) - today;

    let state: DueState | null = null;
    if (daysLeft < 0 && daysLeft >= -OVERDUE_LOOKBACK_DAYS) state = "overdue";
    else if (daysLeft === 0) state = "today";
    else if (daysLeft > 0 && daysLeft <= DEBT_SOON_DAYS) state = "soon";
    if (!state) continue;

    const body =
      state === "soon"
        ? `${d.counterpartyName} - ${daysLeft} hari lagi`
        : state === "today"
          ? `${d.counterpartyName} - jatuh tempo hari ini`
          : `${d.counterpartyName} - telat ${-daysLeft} hari`;

    items.push({
      userId: d.createdById,
      type: "DEBT_DUE",
      title: DEBT_TITLE[d.type][state],
      body,
      data: {
        debtId: d.id,
        debtType: d.type,
        state,
        name: d.counterpartyName,
        daysLeft,
      },
      dedupeKey: `debt:${d.id}:${dueKey}:${state}`,
    });
  }

  return notifyMany(items);
}

/* ------------------------------------------------------------------ */
/* BILL_DUE: tagihan (RecurringTransaction.isBill) yang belum dibayar   */
/* Aturan jatuh tempo SAMA dengan occurrencesInMonth() di app            */
/* (lib/bills.ts): MONTHLY / YEARLY, interval, tanggal dipotong ke       */
/* akhir bulan. Status lunas = ada transaksi dengan                      */
/* (recurringId = tagihan, occurrenceKey = "YYYY-MM-DD" jatuh tempo).    */
/* ------------------------------------------------------------------ */
const BILL_TITLE: Record<DueState, string> = {
  soon: "Tagihan segera jatuh tempo",
  today: "Tagihan jatuh tempo hari ini",
  overdue: "Tagihan sudah lewat jatuh tempo",
};

type BillRule = {
  startDate: Date;
  endDate: Date | null;
  frequency: string;
  interval: number;
};

/** Apakah tagihan jatuh tempo pada tanggal `key` ("YYYY-MM-DD") */
function isDueOn(bill: BillRule, key: string): boolean {
  const [y, m, d] = key.split("-").map(Number); // m = 1..12
  const [sy, sm, sd] = dateKey(bill.startDate).split("-").map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const step = Math.max(bill.interval || 1, 1);

  let dueDay: number | null = null;
  if (bill.frequency === "MONTHLY") {
    const diff = (y - sy) * 12 + (m - sm);
    if (diff >= 0 && diff % step === 0) dueDay = Math.min(sd, lastDay);
  } else if (bill.frequency === "YEARLY") {
    const diff = y - sy;
    if (m === sm && diff >= 0 && diff % step === 0) {
      dueDay = Math.min(sd, lastDay);
    }
  }
  if (dueDay !== d) return false;
  if (bill.endDate && key > dateKey(bill.endDate)) return false;
  return true;
}

export async function remindBills(now = new Date()): Promise<number> {
  const todayKey = dateKey(now);

  const bills = await prisma.recurringTransaction.findMany({
    where: {
      isBill: true,
      isActive: true,
      startDate: {
        lte: new Date(now.getTime() + (BILL_MAX_SOON_DAYS + 1) * DAY_MS),
      },
      OR: [
        { endDate: null },
        {
          endDate: {
            gte: new Date(now.getTime() - (BILL_OVERDUE_DAYS + 1) * DAY_MS),
          },
        },
      ],
    },
    select: {
      id: true,
      spaceId: true,
      title: true,
      amount: true,
      frequency: true,
      interval: true,
      startDate: true,
      endDate: true,
      remindDaysBefore: true,
    },
  });
  if (bills.length === 0) return 0;

  // Kandidat: (tagihan, tanggal jatuh tempo) dalam jendela pengingat
  type Candidate = {
    bill: (typeof bills)[number];
    dueKey: string;
    daysLeft: number;
  };
  const candidates: Candidate[] = [];
  for (const bill of bills) {
    const ahead = Math.min(
      Math.max(bill.remindDaysBefore, 0),
      BILL_MAX_SOON_DAYS,
    );
    for (let offset = -BILL_OVERDUE_DAYS; offset <= ahead; offset++) {
      const dueKey = addDays(todayKey, offset);
      if (isDueOn(bill, dueKey))
        candidates.push({ bill, dueKey, daysLeft: offset });
    }
  }
  if (candidates.length === 0) return 0;

  // Buang yang sudah dibayar
  const paidRows = await prisma.transaction.findMany({
    where: {
      recurringId: { in: [...new Set(candidates.map((c) => c.bill.id))] },
      occurrenceKey: { in: [...new Set(candidates.map((c) => c.dueKey))] },
      deletedAt: null,
    },
    select: { recurringId: true, occurrenceKey: true },
  });
  const paid = new Set(
    paidRows.map((p) => `${p.recurringId}:${p.occurrenceKey}`),
  );
  const due = candidates.filter((c) => !paid.has(`${c.bill.id}:${c.dueKey}`));
  if (due.length === 0) return 0;

  // Penerima: semua anggota aktif space (kecuali pengamat) karena tagihan dibayar bersama
  const members = await prisma.spaceMember.findMany({
    where: {
      spaceId: { in: [...new Set(due.map((c) => c.bill.spaceId))] },
      leftAt: null,
      role: { not: "VIEWER" },
    },
    select: { spaceId: true, userId: true },
  });
  const bySpace = new Map<string, string[]>();
  for (const m of members) {
    const list = bySpace.get(m.spaceId) ?? [];
    list.push(m.userId);
    bySpace.set(m.spaceId, list);
  }

  const items: NotifyInput[] = [];
  for (const c of due) {
    const state: DueState =
      c.daysLeft < 0 ? "overdue" : c.daysLeft === 0 ? "today" : "soon";
    const amount = idr.format(Number(c.bill.amount));
    const body =
      state === "soon"
        ? `${c.bill.title} - ${amount} - ${c.daysLeft} hari lagi`
        : state === "today"
          ? `${c.bill.title} - ${amount} - jatuh tempo hari ini`
          : `${c.bill.title} - ${amount} - telat ${-c.daysLeft} hari`;

    for (const userId of bySpace.get(c.bill.spaceId) ?? []) {
      items.push({
        userId,
        type: "BILL_DUE",
        title: BILL_TITLE[state],
        body,
        data: {
          billId: c.bill.id,
          spaceId: c.bill.spaceId,
          dueDate: c.dueKey,
          state,
          name: c.bill.title,
          daysLeft: c.daysLeft,
        },
        dedupeKey: `bill:${c.bill.id}:${c.dueKey}:${state}`,
      });
    }
  }

  return notifyMany(items);
}

/* ------------------------------------------------------------------ */

export async function runReminders(now = new Date()) {
  // Jangan kirim pengingat di luar jam wajar (dedupeKey menjamin tidak ada yang hilang,
  // hanya tertunda sampai jam 08.00 berikutnya)
  const hour = localHour(now);
  if (hour < SEND_FROM_HOUR || hour >= SEND_UNTIL_HOUR) return;

  const debts = await remindDebts(now);
  if (debts > 0) console.log(`[reminders] debt: ${debts} notifikasi dibuat`);

  const bills = await remindBills(now);
  if (bills > 0) console.log(`[reminders] bill: ${bills} notifikasi dibuat`);

  const wishes = await remindWishlist(now);
  if (wishes > 0)
    console.log(`[reminders] wishlist: ${wishes} notifikasi dibuat`);
}

/** Panggil sekali dari server.ts. Matikan dengan DISABLE_REMINDERS=true. */
export function startReminders() {
  if (process.env.DISABLE_REMINDERS === "true") return;

  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      await runReminders();
    } catch (e) {
      console.error("[reminders] gagal", e);
    } finally {
      running = false;
    }
  };

  setTimeout(tick, 30_000).unref(); // jalan sekali setelah server siap
  setInterval(tick, 60 * 60_000).unref(); // lalu tiap jam
}

export async function remindWishlist(now = new Date()): Promise<number> {
  const due = await prisma.wishlistItem.findMany({
    where: { status: { in: ["WAITING", "READY"] }, remindAt: { lte: now } },
    select: {
      id: true,
      userId: true,
      spaceId: true,
      name: true,
      extendedCount: true,
    },
    take: 500,
  });
  if (due.length === 0) return 0;

  await prisma.wishlistItem.updateMany({
    where: { id: { in: due.map((d) => d.id) }, status: "WAITING" },
    data: { status: "READY" },
  });

  return notifyMany(
    due.map((d) => ({
      userId: d.userId,
      type: "WISHLIST_READY" as const,
      title: "Masih mau beli?",
      body: `${d.name} - masa tunggu selesai`,
      data: { wishId: d.id, spaceId: d.spaceId, name: d.name },
      dedupeKey: `wish:${d.id}:${d.extendedCount}:ready`,
    })),
  );
}
