import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { hasRole, requireMember, Role } from "../lib/access";
import { listWalletsWithBalance } from "../lib/balances";
import { Prisma } from "../generated/prisma/client";

const MAX_WALLETS = 30;

const createSchema = z.object({
  name: z.string().trim().min(1).max(40),
  type: z
    .enum([
      "CASH",
      "BANK",
      "EWALLET",
      "CREDIT_CARD",
      "PAYLATER",
      "SAVINGS",
      "INVESTMENT",
      "OTHER",
    ])
    .default("CASH"),
  // boleh negatif, misalnya kartu kredit yang sudah berisi tagihan
  initialBalance: z.number().finite().min(-1e13).max(1e13).default(0),
  institution: z.string().trim().max(40).optional(),
  includeInTotal: z.boolean().optional(),
});

const updateSchema = z
  .object({
    name: z.string().trim().min(1).max(40).optional(),
    initialBalance: z.number().finite().min(-1e13).max(1e13).optional(),
    institution: z.string().trim().max(40).nullable().optional(),
    includeInTotal: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, {
    message: "Tidak ada data yang diubah",
  });

export const walletsRouter = Router({ mergeParams: true });

walletsRouter.get("/", requireMember(), async (req, res) => {
  res.json(await listWalletsWithBalance(req.membership!.spaceId));
});

walletsRouter.post("/", requireMember("MEMBER"), async (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    return res
      .status(400)
      .json({ error: "Data tidak valid", details: parsed.error.issues });
  }
  const me = req.membership!;

  const count = await prisma.wallet.count({
    where: { spaceId: me.spaceId, isArchived: false },
  });
  if (count >= MAX_WALLETS) {
    return res
      .status(409)
      .json({ error: `Maksimal ${MAX_WALLETS} dompet per space` });
  }

  const v = parsed.data;
  const wallet = await prisma.wallet.create({
    data: {
      spaceId: me.spaceId,
      ownerId: me.userId,
      name: v.name,
      type: v.type,
      currency: me.space.currency,
      initialBalance: v.initialBalance,
      institution: v.institution || null,
      includeInTotal: v.includeInTotal ?? true,
      sortOrder: count,
    },
  });

  res.status(201).json({
    id: wallet.id,
    name: wallet.name,
    type: wallet.type,
    institution: wallet.institution,
    ownerId: wallet.ownerId,
    includeInTotal: wallet.includeInTotal,
    initialBalance: Number(wallet.initialBalance),
    balance: Number(wallet.initialBalance),
  });
});

async function loadEditableWallet(req: any, res: any) {
  const me = req.membership!;
  const wallet = await prisma.wallet.findFirst({
    where: {
      id: String(req.params.walletId),
      spaceId: me.spaceId,
      isArchived: false,
    },
  });
  if (!wallet) {
    res.status(404).json({ error: "Dompet tidak ditemukan" });
    return null;
  }
  if (wallet.ownerId !== me.userId && !hasRole(me.role as Role, "ADMIN")) {
    res
      .status(403)
      .json({ error: "Hanya pemilik dompet atau admin yang bisa mengubahnya" });
    return null;
  }
  return wallet;
}

walletsRouter.patch("/:walletId", requireMember("MEMBER"), async (req, res) => {
  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res
      .status(400)
      .json({ error: "Data tidak valid", details: parsed.error.issues });
  }
  const wallet = await loadEditableWallet(req, res);
  if (!wallet) return;

  const v = parsed.data;
  const updated = await prisma.wallet.update({
    where: { id: wallet.id },
    data: {
      name: v.name,
      initialBalance: v.initialBalance,
      institution:
        v.institution === undefined ? undefined : v.institution || null,
      includeInTotal: v.includeInTotal,
    },
  });
  res.json({ id: updated.id, name: updated.name });
});

// Dompet diarsipkan, bukan dihapus, supaya riwayat transaksi tetap utuh
walletsRouter.delete(
  "/:walletId",
  requireMember("MEMBER"),
  async (req, res) => {
    const wallet = await loadEditableWallet(req, res);
    if (!wallet) return;
    await prisma.wallet.update({
      where: { id: wallet.id },
      data: { isArchived: true },
    });
    res.status(204).end();
  },
);

/* ---------- Kategori ---------- */

export const categoriesRouter = Router({ mergeParams: true });

categoriesRouter.get("/", requireMember(), async (req, res) => {
  const type =
    req.query.type === "INCOME" || req.query.type === "EXPENSE"
      ? req.query.type
      : undefined;

  const rows = await prisma.category.findMany({
    where: { spaceId: req.membership!.spaceId, isArchived: false, type },
    orderBy: { sortOrder: "asc" },
  });

  res.json(
    rows.map((c) => ({
      id: c.id,
      name: c.name,
      type: c.type,
      icon: c.icon,
      color: c.color,
      isEssential: c.isEssential,
    })),
  );
});

const MAX_CATEGORIES = 60;

const categoryCreateSchema = z.object({
  name: z.string().trim().min(1).max(30),
  type: z.enum(["INCOME", "EXPENSE"]),
  icon: z.string().trim().max(40).optional(),
  color: z.string().trim().max(20).optional(),
  isEssential: z.boolean().optional(),
});

const categoryUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(30).optional(),
    icon: z.string().trim().max(40).nullable().optional(),
    color: z.string().trim().max(20).nullable().optional(),
    isEssential: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, {
    message: "Tidak ada data yang diubah",
  });

const toDto = (c: any) => ({
  id: c.id,
  name: c.name,
  type: c.type,
  icon: c.icon,
  color: c.color,
  isEssential: c.isEssential,
});

categoriesRouter.post("/", requireMember("MEMBER"), async (req, res) => {
  const parsed = categoryCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res
      .status(400)
      .json({ error: "Data tidak valid", details: parsed.error.issues });
  }
  const { spaceId } = req.membership!;
  const v = parsed.data;

  const count = await prisma.category.count({
    where: { spaceId, isArchived: false },
  });
  if (count >= MAX_CATEGORIES) {
    return res
      .status(409)
      .json({ error: `Maksimal ${MAX_CATEGORIES} kategori per space` });
  }

  // Nama yang sama dengan kategori terarsip: aktifkan lagi, jangan bentrok unique
  const archived = await prisma.category.findFirst({
    where: { spaceId, name: v.name, type: v.type, isArchived: true },
  });
  if (archived) {
    const revived = await prisma.category.update({
      where: { id: archived.id },
      data: {
        isArchived: false,
        icon: v.icon ?? archived.icon,
        color: v.color ?? archived.color,
        isEssential: v.isEssential ?? archived.isEssential,
        sortOrder: count,
      },
    });
    return res.status(201).json(toDto(revived));
  }

  try {
    const created = await prisma.category.create({
      data: {
        spaceId,
        name: v.name,
        type: v.type,
        icon: v.icon || null,
        color: v.color || null,
        isEssential: v.isEssential ?? false,
        sortOrder: count,
      },
    });
    res.status(201).json(toDto(created));
  } catch (e) {
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      e.code === "P2002"
    ) {
      return res
        .status(409)
        .json({ error: "Kategori dengan nama itu sudah ada" });
    }
    throw e;
  }
});

categoriesRouter.patch(
  "/:categoryId",
  requireMember("ADMIN"),
  async (req, res) => {
    const parsed = categoryUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res
        .status(400)
        .json({ error: "Data tidak valid", details: parsed.error.issues });
    }
    const { spaceId } = req.membership!;
    const cat = await prisma.category.findFirst({
      where: { id: String(req.params.categoryId), spaceId, isArchived: false },
    });
    if (!cat)
      return res.status(404).json({ error: "Kategori tidak ditemukan" });

    const v = parsed.data;
    try {
      const updated = await prisma.category.update({
        where: { id: cat.id },
        data: {
          name: v.name,
          icon: v.icon,
          color: v.color,
          isEssential: v.isEssential,
        },
      });
      res.json(toDto(updated));
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === "P2002"
      ) {
        return res
          .status(409)
          .json({ error: "Kategori dengan nama itu sudah ada" });
      }
      throw e;
    }
  },
);

// Diarsipkan, bukan dihapus, supaya transaksi lama tetap punya kategorinya
categoriesRouter.delete(
  "/:categoryId",
  requireMember("ADMIN"),
  async (req, res) => {
    const { spaceId } = req.membership!;
    const cat = await prisma.category.findFirst({
      where: { id: String(req.params.categoryId), spaceId, isArchived: false },
    });
    if (!cat)
      return res.status(404).json({ error: "Kategori tidak ditemukan" });
    await prisma.category.update({
      where: { id: cat.id },
      data: { isArchived: true },
    });
    res.status(204).end();
  },
);
