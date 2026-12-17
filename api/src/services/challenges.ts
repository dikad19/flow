import { Prisma } from "../generated/prisma/client";
import { ApiError } from "../lib/errors";
import { prisma } from "../lib/prisma";
import { awardExp } from "./gamification.service";

const DAY_MS = 86_400_000;
const TARGET_RATIO = 0.7;
const OPTIONS = [
  { durationDays: 7, exp: 20 },
  { durationDays: 14, exp: 40 },
  { durationDays: 30, exp: 80 },
].map((o) => ({ ...o, targetDays: Math.ceil(o.durationDays * TARGET_RATIO) }));

type Cfg = {
  durationDays: number;
  targetDays: number;
  startKey: string;
  tz: string;
  successDays?: number;
};
type Row = { id: string; spaceId: string; config: Prisma.JsonValue };
type DayState = "CLEAN" | "SPENT" | "TODAY" | "UPCOMING";

const cfgOf = (c: Row) => c.config as unknown as Cfg;

const dayKey = (d: Date, tz: string) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);

const addDays = (key: string, n: number) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};

/** Hari (kunci lokal) yang punya pengeluaran non-esensial milik user ini. */
async function spendDays(userId: string, cfg: Cfg, upToKey: string) {
  const rows = await prisma.transaction.findMany({
    where: {
      createdById: userId,
      type: "EXPENSE",
      deletedAt: null,
      // jendela dilebarkan 2 hari supaya aman untuk semua zona waktu
      date: {
        gte: new Date(`${addDays(cfg.startKey, -1)}T00:00:00Z`),
        lt: new Date(`${addDays(upToKey, 2)}T00:00:00Z`),
      },
      OR: [{ categoryId: null }, { category: { isEssential: false } }],
    },
    select: { date: true },
  });
  return new Set(rows.map((r) => dayKey(r.date, cfg.tz)));
}

async function view(c: Row, userId: string, now: Date) {
  const cfg = cfgOf(c);
  const today = dayKey(now, cfg.tz);
  const lastKey = addDays(cfg.startKey, cfg.durationDays - 1);
  const spent = await spendDays(userId, cfg, today < lastKey ? today : lastKey);

  const days: { key: string; state: DayState }[] = [];
  let success = 0;
  for (let i = 0; i < cfg.durationDays; i++) {
    const key = addDays(cfg.startKey, i);
    let state: DayState;
    if (key < today) {
      state = spent.has(key) ? "SPENT" : "CLEAN";
      if (state === "CLEAN") success++;
    } else if (key === today) {
      state = spent.has(key) ? "SPENT" : "TODAY";
    } else {
      state = "UPCOMING";
    }
    days.push({ key, state });
  }

  let streak = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    if (days[i].key >= today) continue;
    if (days[i].state !== "CLEAN") break;
    streak++;
  }

  return {
    cfg,
    today,
    lastKey,
    days,
    success,
    streak,
    todaySpent: spent.has(today),
    daysLeft: days.filter((d) => d.key >= today).length,
    finished: today > lastKey,
  };
}

type View = Awaited<ReturnType<typeof view>>;

async function finalize(c: Row, v: View, userId: string) {
  const passed = v.success >= v.cfg.targetDays;
  const exp =
    OPTIONS.find((o) => o.durationDays === v.cfg.durationDays)?.exp ?? 20;
  // award dulu: idempoten, jadi aman kalau langkah berikutnya gagal lalu diulang
  if (passed) await awardExp(userId, "CHALLENGE_DONE", c.id, exp, v.success);

  const claim = await prisma.challenge.updateMany({
    where: { id: c.id, status: "ACTIVE" },
    data: {
      status: passed ? "COMPLETED" : "FAILED",
      config: { ...v.cfg, successDays: v.success } as Prisma.InputJsonObject,
    },
  });
  if (claim.count === 0) return;
  await prisma.challengeCheckIn.createMany({
    data: v.days.map((d) => ({
      challengeId: c.id,
      userId,
      date: new Date(`${d.key}T00:00:00Z`),
      success: d.state === "CLEAN",
    })),
    skipDuplicates: true,
  });
}

export async function listChallenges(
  userId: string,
  spaceId: string,
  now = new Date(),
) {
  const base = { spaceId, createdById: userId, type: "NO_SPEND_DAY" as const };

  const act = await prisma.challenge.findFirst({
    where: { ...base, status: "ACTIVE" },
  });
  let active = null;
  if (act) {
    const v = await view(act, userId, now);
    if (v.finished) {
      await finalize(act, v, userId);
    } else {
      active = {
        id: act.id,
        durationDays: v.cfg.durationDays,
        targetDays: v.cfg.targetDays,
        startKey: v.cfg.startKey,
        endKey: v.lastKey,
        successDays: v.success,
        streak: v.streak,
        todaySpent: v.todaySpent,
        daysLeft: v.daysLeft,
        days: v.days,
      };
    }
  }

  const past = await prisma.challenge.findMany({
    where: { ...base, status: { not: "ACTIVE" } },
    orderBy: { createdAt: "desc" },
    take: 10,
  });

  return {
    options: OPTIONS,
    active,
    past: past.map((p) => {
      const cfg = cfgOf(p);
      return {
        id: p.id,
        status: p.status,
        durationDays: cfg.durationDays,
        targetDays: cfg.targetDays,
        successDays: cfg.successDays ?? 0,
        startKey: cfg.startKey,
        endKey: addDays(cfg.startKey, cfg.durationDays - 1),
      };
    }),
  };
}

export async function startChallenge(
  userId: string,
  spaceId: string,
  durationDays: number,
) {
  const opt = OPTIONS.find((o) => o.durationDays === durationDays);
  if (!opt) throw new ApiError(400, "Durasi tidak valid");

  const exists = await prisma.challenge.findFirst({
    where: { createdById: userId, type: "NO_SPEND_DAY", status: "ACTIVE" },
    select: { id: true },
  });
  if (exists)
    throw new ApiError(
      409,
      "Masih ada tantangan berjalan, mungkin di space lain",
    );

  const profile = await prisma.userProfile.findUnique({
    where: { userId },
    select: { timezone: true },
  });
  const tz = profile?.timezone ?? "Asia/Jakarta";
  const now = new Date();
  const cfg: Cfg = {
    durationDays,
    targetDays: opt.targetDays,
    startKey: dayKey(now, tz),
    tz,
  };

  return prisma.challenge.create({
    data: {
      spaceId,
      createdById: userId,
      type: "NO_SPEND_DAY",
      title: `No-spend ${durationDays} hari`,
      startDate: now,
      endDate: new Date(now.getTime() + durationDays * DAY_MS),
      config: cfg as unknown as Prisma.InputJsonObject,
    },
    select: { id: true },
  });
}

export async function cancelChallenge(
  userId: string,
  spaceId: string,
  id: string,
) {
  const r = await prisma.challenge.updateMany({
    where: { id, spaceId, createdById: userId, status: "ACTIVE" },
    data: { status: "CANCELLED" },
  });
  if (r.count === 0) throw new ApiError(404, "Tantangan tidak ditemukan");
}

export async function finalizeDueChallenges() {
  const rows = await prisma.challenge.findMany({
    where: { status: "ACTIVE", type: "NO_SPEND_DAY" },
    select: { id: true, createdById: true, spaceId: true },
  });
  for (const r of rows) {
    try {
      await listChallenges(r.createdById, r.spaceId);
    } catch (e) {
      console.error("[challenge-job]", r.id, e);
    }
  }
}
