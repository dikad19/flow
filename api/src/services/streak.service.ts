import type { Prisma } from "../generated/prisma/client";
import { prisma } from "../lib/prisma";
import { dayKey } from "../lib/period";

const DAY_MS = 86_400_000;
const MAX_FREEZE = 2;
const FREEZE_EVERY = 7;

export type StreakKind = "INCOME" | "EXPENSE" | "NO_SPEND";

const shift = (key: string, n: number) =>
  new Date(Date.parse(key) + n * DAY_MS).toISOString().slice(0, 10);

const daysBetween = (from: string, to: string) =>
  (Date.parse(to) - Date.parse(from)) / DAY_MS;

async function timezoneOf(userId: string) {
  const p = await prisma.userProfile.findUnique({
    where: { userId },
    select: { timezone: true },
  });
  return p?.timezone ?? "Asia/Jakarta";
}

async function markStreak(
  tx: Prisma.TransactionClient,
  userId: string,
  today: string,
  kind: StreakKind,
) {
  // kunci yang sama dengan gamification, supaya tidak balapan
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${userId}))`;

  const { count } = await tx.streakDay.createMany({
    data: [{ userId, dayKey: today, noSpend: kind === "NO_SPEND" }],
    skipDuplicates: true,
  });
  if (count === 0) {
    // hari ini sudah dihitung, cukup sesuaikan tanda "tidak jajan"
    if (kind !== "INCOME") {
      await tx.streakDay.updateMany({
        where: { userId, dayKey: today },
        data: { noSpend: kind === "NO_SPEND" },
      });
    }
    return;
  }

  const p = await tx.userProgress.upsert({
    where: { userId },
    create: { userId },
    update: {},
  });

  const gap = p.lastStreakKey ? daysBetween(p.lastStreakKey, today) : null;
  // zona waktu berubah dan "hari ini" mundur: jangan reset streak
  if (gap !== null && gap <= 0) return;

  const missed = gap === null ? 0 : gap - 1;
  const alive = gap !== null && missed <= p.freezeCount;

  let freeze = p.freezeCount;
  if (alive && missed > 0) {
    freeze -= missed;
    await tx.streakDay.createMany({
      data: Array.from({ length: missed }, (_, i) => ({
        userId,
        dayKey: shift(today, -(i + 1)),
        frozen: true,
      })),
      skipDuplicates: true,
    });
  }

  const current = alive ? p.currentStreak + 1 : 1;
  if (current % FREEZE_EVERY === 0) freeze = Math.min(MAX_FREEZE, freeze + 1);

  await tx.userProgress.update({
    where: { userId },
    data: {
      currentStreak: current,
      longestStreak: Math.max(current, p.longestStreak),
      freezeCount: freeze,
      lastStreakKey: today,
    },
  });
}

export async function recordStreak(userId: string, kind: StreakKind) {
  const today = dayKey(new Date(), await timezoneOf(userId));
  await prisma.$transaction((tx) => markStreak(tx, userId, today, kind));
}

/** true kalau ada pengeluaran bertanggal hari ini. */
export async function spentToday(userId: string) {
  const tz = await timezoneOf(userId);
  const today = dayKey(new Date(), tz);
  const rows = await prisma.transaction.findMany({
    where: {
      createdById: userId,
      type: "EXPENSE",
      deletedAt: null,
      date: {
        gte: new Date(Date.now() - 2 * DAY_MS),
        lt: new Date(Date.now() + 2 * DAY_MS),
      },
    },
    select: { date: true },
  });
  return rows.some((r) => dayKey(r.date, tz) === today);
}

export async function getStreak(userId: string, month?: string) {
  const today = dayKey(new Date(), await timezoneOf(userId));
  const shown = month ?? today.slice(0, 7);

  const [p, days, first] = await Promise.all([
    prisma.userProgress.findUnique({ where: { userId } }),
    prisma.streakDay.findMany({
      where: { userId, dayKey: { startsWith: shown } },
      orderBy: { dayKey: "asc" },
      select: { dayKey: true, noSpend: true, frozen: true },
    }),
    prisma.streakDay.findFirst({
      where: { userId },
      orderBy: { dayKey: "asc" },
      select: { dayKey: true },
    }),
  ]);

  const last = p?.lastStreakKey ?? null;
  const missed = last ? Math.max(0, daysBetween(last, today) - 1) : 0;
  const alive = !!last && missed <= (p?.freezeCount ?? 0);

  // hari bolong yang akan ditutup freeze tapi belum tersimpan
  const pending =
    alive && last
      ? Array.from({ length: missed }, (_, i) => ({
          dayKey: shift(last, i + 1),
          noSpend: false,
          frozen: true,
        })).filter((d) => d.dayKey.startsWith(shown))
      : [];

  return {
    today,
    current: alive ? p!.currentStreak : 0,
    longest: p?.longestStreak ?? 0,
    freezeCount: (p?.freezeCount ?? 0) - (alive ? missed : 0),
    doneToday: last === today,
    firstDay: first?.dayKey ?? null,
    days: [...days, ...pending],
  };
}
