import { prisma } from "../lib/prisma";
import { ApiError } from "../lib/errors";
import { BudgetPeriod, periodRange } from "../lib/period";

export type CreateBudgetInput = {
  categoryId?: string | null;
  name?: string;
  amount: number;
  period: BudgetPeriod;
  alertThreshold: number;
  nonEssentialOnly?: boolean;
};

export type UpdateBudgetInput = {
  name?: string;
  amount?: number;
  alertThreshold?: number;
};

async function userTimezone(userId: string) {
  const p = await prisma.userProfile.findUnique({
    where: { userId },
    select: { timezone: true },
  });
  return p?.timezone ?? "Asia/Jakarta";
}

function status(ratio: number, threshold: number) {
  if (ratio >= 1) return "OVER" as const;
  if (ratio * 100 >= threshold) return "WARNING" as const;
  return "OK" as const;
}

/** Daftar anggaran aktif beserta pemakaian di periode berjalan. */
export async function listBudgets(
  spaceId: string,
  userId: string,
  now = new Date(),
) {
  const [tz, budgets, essentials] = await Promise.all([
    userTimezone(userId),
    prisma.budget.findMany({
      where: { spaceId, isActive: true },
      include: { category: { select: { id: true, name: true, icon: true } } },
      orderBy: [{ createdAt: "asc" }],
    }),
    prisma.category.findMany({
      where: { spaceId, type: "EXPENSE", isEssential: true },
      select: { id: true },
    }),
  ]);
  const essentialIds = new Set(essentials.map((c) => c.id));
  const periods = [...new Set(budgets.map((b) => b.period))];
  const spentByPeriod = new Map<
    string,
    { byCategory: Map<string, number>; total: number; nonEssential: number }
  >();

  await Promise.all(
    periods.map(async (period) => {
      const { from, to } = periodRange(period, now, tz);
      const rows = await prisma.transaction.groupBy({
        by: ["categoryId"],
        where: {
          spaceId,
          type: "EXPENSE",
          deletedAt: null,
          date: { gte: from, lt: to },
        },
        _sum: { amount: true },
      });
      const byCategory = new Map<string, number>();
      let total = 0;
      let essential = 0;
      for (const r of rows) {
        const n = Number(r._sum.amount ?? 0);
        total += n;
        if (r.categoryId) {
          byCategory.set(r.categoryId, n);
          if (essentialIds.has(r.categoryId)) essential += n;
        }
      }
      spentByPeriod.set(period, {
        byCategory,
        total,
        nonEssential: total - essential,
      });
    }),
  );

  return budgets.map((b) => {
    const amount = Number(b.amount);
    const s = spentByPeriod.get(b.period)!;
    const spent = b.nonEssentialOnly
      ? s.nonEssential
      : b.categoryId
        ? (s.byCategory.get(b.categoryId) ?? 0)
        : s.total;
    const ratio = amount > 0 ? spent / amount : 0;
    const { startKey, endKey } = periodRange(b.period, now, tz);
    return {
      id: b.id,
      name: b.name,
      period: b.period,
      category: b.category,
      amount,
      alertThreshold: b.alertThreshold,
      spent,
      remaining: amount - spent,
      ratio,
      status: status(ratio, b.alertThreshold),
      periodStart: startKey,
      periodEnd: endKey,
      nonEssentialOnly: b.nonEssentialOnly,
    };
  });
}

export async function createBudget(spaceId: string, input: CreateBudgetInput) {
  const categoryId = input.categoryId ?? null;
  const nonEssentialOnly = input.nonEssentialOnly ?? false;
  let defaultName = nonEssentialOnly ? "Non-esensial" : "Total anggaran";

  if (categoryId) {
    const category = await prisma.category.findFirst({
      where: { id: categoryId, spaceId, type: "EXPENSE", isArchived: false },
      select: { name: true },
    });
    if (!category)
      throw new ApiError(400, "Kategori pengeluaran tidak ditemukan");
    defaultName = category.name;
  }

  // Satu anggaran aktif per kategori dan periode
  const duplicate = await prisma.budget.findFirst({
    where: {
      spaceId,
      categoryId,
      period: input.period,
      isActive: true,
      nonEssentialOnly,
    },
    select: { id: true },
  });
  if (duplicate) {
    throw new ApiError(
      409,
      "Anggaran untuk kategori dan periode ini sudah ada",
    );
  }

  const created = await prisma.budget.create({
    data: {
      spaceId,
      categoryId,
      name: input.name ?? defaultName,
      amount: input.amount,
      period: input.period,
      alertThreshold: input.alertThreshold,
      nonEssentialOnly,
    },
    select: { id: true },
  });
  return created;
}

async function findBudget(spaceId: string, id: string) {
  const budget = await prisma.budget.findFirst({
    where: { id, spaceId, isActive: true },
    select: { id: true },
  });
  if (!budget) throw new ApiError(404, "Anggaran tidak ditemukan");
  return budget;
}

export async function updateBudget(
  spaceId: string,
  id: string,
  input: UpdateBudgetInput,
) {
  await findBudget(spaceId, id);
  await prisma.budget.update({
    where: { id },
    data: {
      name: input.name,
      amount: input.amount,
      alertThreshold: input.alertThreshold,
    },
  });
}

export async function deleteBudget(spaceId: string, id: string) {
  await findBudget(spaceId, id);
  await prisma.budget.delete({ where: { id } });
}

/** Dipanggil setelah pengeluaran dibuat: notifikasi saat melewati ambang atau batas. */
export async function notifyBudgetAlerts(
  spaceId: string,
  userId: string,
  t: { categoryId: string | null; amount: number; date: Date },
) {
  const [tz, budgets] = await Promise.all([
    userTimezone(userId),
    prisma.budget.findMany({
      where: {
        spaceId,
        isActive: true,
        OR: [
          { categoryId: null },
          ...(t.categoryId ? [{ categoryId: t.categoryId }] : []),
        ],
      },
    }),
  ]);
  if (budgets.length === 0) return;

  const now = new Date();
  const level = (spent: number, limit: number, threshold: number) =>
    spent >= limit ? 2 : spent * 100 >= threshold * limit ? 1 : 0;

  const members = await prisma.spaceMember.findMany({
    where: { spaceId, leftAt: null },
    select: { userId: true },
  });

  const txCat = t.categoryId
    ? await prisma.category.findUnique({
        where: { id: t.categoryId },
        select: { isEssential: true },
      })
    : null;
  const txEssential = txCat?.isEssential ?? false;

  for (const b of budgets) {
    // pengeluaran esensial tidak menggeser anggaran non-esensial
    if (b.nonEssentialOnly && txEssential) continue;

    const { from, to, startKey } = periodRange(b.period, now, tz); // startKey sebelumnya hilang
    if (t.date < from || t.date >= to) continue;

    const agg = await prisma.transaction.aggregate({
      where: {
        spaceId,
        type: "EXPENSE",
        deletedAt: null,
        date: { gte: from, lt: to },
        ...(b.categoryId ? { categoryId: b.categoryId } : {}),
        ...(b.nonEssentialOnly
          ? { OR: [{ categoryId: null }, { category: { isEssential: false } }] }
          : {}),
      },
      _sum: { amount: true },
    });
    const spent = Number(agg._sum.amount ?? 0);
    const limit = Number(b.amount);
    const now2 = level(spent, limit, b.alertThreshold);
    const before = level(spent - t.amount, limit, b.alertThreshold);
    if (now2 <= before) continue;

    const pct = Math.round((spent / limit) * 100);
    await prisma.notification.createMany({
      data: members.map((m) => ({
        userId: m.userId,
        type: "BUDGET_ALERT" as const,
        // teks cadangan; aplikasi merender sesuai bahasa user dari `data`
        title: now2 === 2 ? "Anggaran terlampaui" : "Anggaran hampir habis",
        body: `${pct}% dari batas sudah terpakai`,
        data: { budgetId: b.id, name: b.name, pct, level: now2 },
        // satu peringatan per anggaran, periode, dan tingkat. Mengedit/menghapus lalu
        // menambah transaksi lagi tidak memicu peringatan yang sama dua kali.
        dedupeKey: `budget:${b.id}:${startKey}:L${now2}`,
      })),
      skipDuplicates: true,
    });
  }
}
