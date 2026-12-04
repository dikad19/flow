import { prisma } from "../lib/prisma";
import { ApiError } from "../lib/errors";
import type { ActiveMembership } from "../lib/access";

type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

type GoalRow = {
  id: string;
  name: string;
  emoji: string | null;
  targetAmount: unknown;
  currentAmount: unknown;
  targetDate: Date | null;
  priority: number;
  status: string;
  isEmergencyFund: boolean;
  achievedAt: Date | null;
};

function serialize(g: GoalRow) {
  const target = Number(g.targetAmount);
  const current = Number(g.currentAmount);
  return {
    id: g.id,
    name: g.name,
    emoji: g.emoji,
    targetAmount: target,
    currentAmount: current,
    remaining: Math.max(0, target - current),
    ratio: target > 0 ? Math.min(1, current / target) : 0,
    targetDate: g.targetDate,
    priority: g.priority,
    status: g.status,
    isEmergencyFund: g.isEmergencyFund,
    achievedAt: g.achievedAt,
  };
}

async function findGoal(spaceId: string, goalId: string) {
  const goal = await prisma.savingsGoal.findFirst({
    where: { id: goalId, spaceId },
  });
  if (!goal) throw new ApiError(404, "Target tidak ditemukan");
  return goal;
}

/** Hitung ulang currentAmount dari kontribusi, lalu sinkronkan status. */
async function recompute(tx: Tx, spaceId: string, goalId: string) {
  // Kunci baris agar kontribusi bersamaan berjalan berurutan
  await tx.$queryRaw`SELECT id FROM savings_goals WHERE id = ${goalId} FOR UPDATE`;

  const agg = await tx.goalContribution.aggregate({
    where: { goalId },
    _sum: { amount: true },
  });
  const current = Number(agg._sum.amount ?? 0);
  const goal = await tx.savingsGoal.findUniqueOrThrow({
    where: { id: goalId },
  });
  const reached = current >= Number(goal.targetAmount);

  let status = goal.status;
  let achievedAt = goal.achievedAt;
  let justAchieved = false;

  if (reached && status === "ACTIVE") {
    status = "ACHIEVED";
    achievedAt = new Date();
    justAchieved = true;
  } else if (!reached && status === "ACHIEVED") {
    status = "ACTIVE";
    achievedAt = null;
  }

  const updated = await tx.savingsGoal.update({
    where: { id: goalId },
    data: { currentAmount: current, status, achievedAt },
  });

  if (justAchieved) {
    const members = await tx.spaceMember.findMany({
      where: { spaceId, leftAt: null },
      select: { userId: true },
    });
    await tx.notification.createMany({
      data: members.map((m) => ({
        userId: m.userId,
        type: "GOAL_ACHIEVED" as const,
        title: "Target tabungan tercapai 🎉",
        body: updated.name,
        actionUrl: "/goals",
        data: { goalId },
      })),
    });
  }
  return updated;
}

export async function listGoals(spaceId: string) {
  const goals = await prisma.savingsGoal.findMany({
    where: { spaceId, status: { not: "CANCELLED" } },
    orderBy: [{ priority: "asc" }, { createdAt: "desc" }],
  });
  return goals.map(serialize);
}

export async function createGoal(
  spaceId: string,
  input: {
    name: string;
    emoji?: string | null;
    targetAmount: number;
    targetDate?: Date | null;
    priority: number;
    isEmergencyFund: boolean;
    monthsOfExpenses?: number | null;
  },
) {
  const goal = await prisma.savingsGoal.create({
    data: {
      spaceId,
      name: input.name,
      emoji: input.emoji ?? null,
      targetAmount: input.targetAmount,
      targetDate: input.targetDate ?? null,
      priority: input.priority,
      isEmergencyFund: input.isEmergencyFund,
      monthsOfExpenses: input.monthsOfExpenses ?? null,
    },
  });
  return { id: goal.id };
}

export async function updateGoal(
  spaceId: string,
  goalId: string,
  input: {
    name?: string;
    emoji?: string | null;
    targetAmount?: number;
    targetDate?: Date | null;
    status?: "ACTIVE" | "PAUSED" | "CANCELLED";
  },
) {
  await findGoal(spaceId, goalId);
  await prisma.$transaction(async (tx) => {
    await tx.savingsGoal.update({ where: { id: goalId }, data: input });
    // targetAmount berubah bisa mengubah status tercapai/belum
    await recompute(tx, spaceId, goalId);
  });
}

export async function deleteGoal(spaceId: string, goalId: string) {
  await findGoal(spaceId, goalId);
  await prisma.savingsGoal.delete({ where: { id: goalId } }); // kontribusi ikut terhapus (cascade)
}

export async function listContributions(spaceId: string, goalId: string) {
  await findGoal(spaceId, goalId);
  const rows = await prisma.goalContribution.findMany({
    where: { goalId },
    orderBy: { date: "desc" },
    take: 50,
    include: { user: { select: { id: true, username: true } } },
  });
  return rows.map((r) => ({
    id: r.id,
    amount: Number(r.amount),
    note: r.note,
    date: r.date,
    user: r.user,
  }));
}

export async function addContribution(
  me: ActiveMembership,
  goalId: string,
  input: { amount: number; note?: string; date?: Date },
) {
  const goal = await findGoal(me.spaceId, goalId);
  if (goal.status === "CANCELLED") {
    throw new ApiError(400, "Target ini sudah dibatalkan");
  }
  const updated = await prisma.$transaction(async (tx) => {
    await tx.goalContribution.create({
      data: {
        goalId,
        userId: me.userId,
        amount: input.amount,
        note: input.note ?? null,
        date: input.date ?? new Date(),
      },
    });
    return recompute(tx, me.spaceId, goalId);
  });
  return serialize(updated);
}

export async function deleteContribution(
  me: ActiveMembership,
  goalId: string,
  contributionId: string,
) {
  await findGoal(me.spaceId, goalId);
  const c = await prisma.goalContribution.findFirst({
    where: { id: contributionId, goalId },
  });
  if (!c) throw new ApiError(404, "Kontribusi tidak ditemukan");

  const isAdmin = me.role === "OWNER" || me.role === "ADMIN";
  if (c.userId !== me.userId && !isAdmin) {
    throw new ApiError(403, "Hanya pembuat atau admin yang bisa menghapus");
  }

  await prisma.$transaction(async (tx) => {
    await tx.goalContribution.delete({ where: { id: contributionId } });
    await recompute(tx, me.spaceId, goalId);
  });
}
