import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { requireMember } from "../lib/access";
import { ApiError } from "../lib/errors";
import { notifyBudgetAlerts } from "../services/budgets";

export const wishlistRouter = Router({ mergeParams: true });

const DAY_MS = 86_400_000;
const money = z.number().positive().max(1e13);
const DAYS = [1, 3, 7, 14, 30] as const;

const createSchema = z.object({
  name: z.string().trim().min(1).max(80),
  estimatedPrice: money,
  categoryId: z.string().min(1).nullable().optional(),
  reason: z.string().trim().max(300).optional(),
  url: z.string().trim().url().max(500).optional(),
  coolingDays: z
    .number()
    .int()
    .refine((n) => (DAYS as readonly number[]).includes(n))
    .default(7),
  source: z.enum(["MANUAL", "PAUSE"]).default("MANUAL"),
});

const extendSchema = z.object({
  days: z
    .number()
    .int()
    .refine((n) => (DAYS as readonly number[]).includes(n)),
});

const purchaseSchema = z.object({
  walletId: z.string().min(1),
  amount: money.optional(), // harga sebenarnya, default = estimasi
  categoryId: z.string().min(1).optional(),
  title: z.string().trim().min(1).max(100).optional(),
});

const itemInclude = {
  category: { select: { id: true, name: true, icon: true } },
} as const;

type Row = Awaited<ReturnType<typeof prisma.wishlistItem.findFirstOrThrow>> & {
  category: { id: string; name: string; icon: string | null } | null;
};

const serialize = (w: Row) => ({
  id: w.id,
  name: w.name,
  estimatedPrice: Number(w.estimatedPrice),
  reason: w.reason,
  url: w.url,
  source: w.source,
  status: w.status,
  coolingDays: w.coolingDays,
  remindAt: w.remindAt,
  extendedCount: w.extendedCount,
  decidedAt: w.decidedAt,
  transactionId: w.transactionId,
  createdAt: w.createdAt,
  category: w.category,
});

/** Item yang masa tunggunya habis langsung jadi READY, tanpa menunggu job. */
async function promoteDue(userId: string, spaceId: string) {
  await prisma.wishlistItem.updateMany({
    where: {
      userId,
      spaceId,
      status: "WAITING",
      remindAt: { lte: new Date() },
    },
    data: { status: "READY" },
  });
}

async function findMine(userId: string, spaceId: string, id: string) {
  const item = await prisma.wishlistItem.findFirst({
    where: { id, userId, spaceId },
    include: itemInclude,
  });
  if (!item) throw new ApiError(404, "Item tidak ditemukan");
  return item;
}

const open = ["WAITING", "READY"] as const;

// Semua query difilter userId: wishlist bersifat pribadi walau ada di dalam space
wishlistRouter.get("/", requireMember(), async (req, res) => {
  const me = req.membership!;
  await promoteDue(me.userId, me.spaceId);

  const [items, saved] = await Promise.all([
    prisma.wishlistItem.findMany({
      where: { userId: me.userId, spaceId: me.spaceId },
      include: itemInclude,
      orderBy: [{ remindAt: "asc" }],
      take: 200,
    }),
    prisma.wishlistItem.aggregate({
      where: { userId: me.userId, spaceId: me.spaceId, status: "CANCELLED" },
      _sum: { estimatedPrice: true },
      _count: { _all: true },
    }),
  ]);

  res.json({
    summary: {
      saved: Number(saved._sum.estimatedPrice ?? 0),
      cancelledCount: saved._count._all,
      waiting: items.filter((i) => i.status === "WAITING").length,
      ready: items.filter((i) => i.status === "READY").length,
    },
    items: items.map(serialize),
  });
});

wishlistRouter.post("/", requireMember(), async (req, res) => {
  const me = req.membership!;
  const v = createSchema.parse(req.body);

  if (v.categoryId) {
    const cat = await prisma.category.findFirst({
      where: {
        id: v.categoryId,
        spaceId: me.spaceId,
        type: "EXPENSE",
        isArchived: false,
      },
      select: { id: true },
    });
    if (!cat) throw new ApiError(400, "Kategori pengeluaran tidak ditemukan");
  }

  const created = await prisma.wishlistItem.create({
    data: {
      userId: me.userId,
      spaceId: me.spaceId,
      categoryId: v.categoryId ?? null,
      name: v.name,
      estimatedPrice: v.estimatedPrice,
      reason: v.reason || null,
      url: v.url || null,
      source: v.source,
      coolingDays: v.coolingDays,
      remindAt: new Date(Date.now() + v.coolingDays * DAY_MS),
    },
    include: itemInclude,
  });
  res.status(201).json(serialize(created));
});

wishlistRouter.post("/:id/extend", requireMember(), async (req, res) => {
  const me = req.membership!;
  const { days } = extendSchema.parse(req.body);
  const item = await findMine(me.userId, me.spaceId, String(req.params.id));
  if (!open.includes(item.status as (typeof open)[number])) {
    throw new ApiError(409, "Item ini sudah diputuskan");
  }
  const updated = await prisma.wishlistItem.update({
    where: { id: item.id },
    data: {
      status: "WAITING",
      remindAt: new Date(Date.now() + days * DAY_MS),
      coolingDays: days,
      extendedCount: { increment: 1 },
    },
    include: itemInclude,
  });
  res.json(serialize(updated));
});

wishlistRouter.post("/:id/cancel", requireMember(), async (req, res) => {
  const me = req.membership!;
  const item = await findMine(me.userId, me.spaceId, String(req.params.id));
  // updateMany sebagai "klaim": dua request bersamaan tidak bisa sama-sama menang
  const r = await prisma.wishlistItem.updateMany({
    where: { id: item.id, status: { in: [...open] } },
    data: { status: "CANCELLED", decidedAt: new Date() },
  });
  if (r.count === 0) throw new ApiError(409, "Item ini sudah diputuskan");
  res.json(serialize(await findMine(me.userId, me.spaceId, item.id)));
});

wishlistRouter.post(
  "/:id/purchase",
  requireMember("MEMBER"),
  async (req, res) => {
    const me = req.membership!;
    const v = purchaseSchema.parse(req.body);
    const item = await findMine(me.userId, me.spaceId, String(req.params.id));

    const wallet = await prisma.wallet.findFirst({
      where: { id: v.walletId, spaceId: me.spaceId, isArchived: false },
      select: { id: true },
    });
    if (!wallet) throw new ApiError(400, "Dompet tidak ditemukan");

    const categoryId = v.categoryId ?? item.categoryId ?? null;
    if (categoryId) {
      const cat = await prisma.category.findFirst({
        where: {
          id: categoryId,
          spaceId: me.spaceId,
          type: "EXPENSE",
          isArchived: false,
        },
        select: { id: true },
      });
      if (!cat) throw new ApiError(400, "Kategori pengeluaran tidak ditemukan");
    }

    const amount = v.amount ?? Number(item.estimatedPrice);
    const date = new Date();

    const tx = await prisma.$transaction(async (db) => {
      const claim = await db.wishlistItem.updateMany({
        where: { id: item.id, status: { in: [...open] } },
        data: { status: "PURCHASED", decidedAt: date },
      });
      if (claim.count === 0)
        throw new ApiError(409, "Item ini sudah diputuskan");

      const created = await db.transaction.create({
        data: {
          spaceId: me.spaceId,
          createdById: me.userId,
          type: "EXPENSE",
          walletId: wallet.id,
          categoryId,
          amount,
          currency: me.space.currency,
          title: v.title ?? item.name,
          date,
          isImpulse: false, // dibeli setelah menunggu = keputusan sadar
        },
        select: { id: true, categoryId: true, date: true },
      });
      await db.wishlistItem.update({
        where: { id: item.id },
        data: { transactionId: created.id },
      });
      return created;
    });

    await notifyBudgetAlerts(me.spaceId, me.userId, {
      categoryId: tx.categoryId,
      amount,
      date: tx.date,
    }).catch((e) => console.error("budget alert gagal", e));

    res.status(201).json({ transactionId: tx.id });
  },
);

wishlistRouter.delete("/:id", requireMember(), async (req, res) => {
  const me = req.membership!;
  const item = await findMine(me.userId, me.spaceId, String(req.params.id));
  if (item.status === "PURCHASED") {
    throw new ApiError(409, "Item yang sudah dibeli tidak bisa dihapus");
  }
  await prisma.wishlistItem.delete({ where: { id: item.id } });
  res.status(204).end();
});
