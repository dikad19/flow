import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { requireMember } from "../lib/access";

export const billsRouter = Router({ mergeParams: true });

// Kolom yang dikirim ke FE (sesuai tipe `Bill` di FE)
const billSelect = {
  id: true,
  title: true,
  amount: true,
  frequency: true,
  interval: true,
  startDate: true,
  endDate: true,
  walletId: true,
} as const;

type BillRow = {
  id: string;
  title: string;
  amount: { toNumber(): number };
  frequency: string;
  interval: number;
  startDate: Date;
  endDate: Date | null;
  walletId: string;
};

// Decimal dari Prisma harus diubah ke number, karena FE mengharapkan number
const serializeBill = (b: BillRow) => ({ ...b, amount: b.amount.toNumber() });

const billSchema = z.object({
  title: z.string().trim().min(1).max(100),
  amount: z.number().positive().max(999_999_999_999),
  frequency: z.enum(["MONTHLY", "YEARLY"]),
  startDate: z.coerce.date(),
  walletId: z.string().min(1),
});

const paySchema = z.object({
  dueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD"),
  amount: z.number().positive().max(999_999_999_999),
  walletId: z.string().min(1),
});

const canEditRole = (role: string) =>
  ["OWNER", "ADMIN", "MEMBER"].includes(role);

// Pastikan wallet benar-benar milik space ini
const walletInSpace = (spaceId: string, walletId: string) =>
  prisma.wallet.findFirst({
    where: { id: walletId, spaceId },
    select: { id: true },
  });

// "2026-11-31" lolos regex tapi bukan tanggal yang ada di kalender
const isRealDate = (key: string) => {
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
};

class AlreadyPaid extends Error {}

const isUniqueViolation = (e: unknown) =>
  typeof e === "object" &&
  e !== null &&
  (e as { code?: string }).code === "P2002";

/* ---------- GET /spaces/:spaceId/bills ---------- */
billsRouter.get("/", requireMember(), async (req, res) => {
  const me = req.membership!;
  const rows = await prisma.recurringTransaction.findMany({
    where: { spaceId: me.spaceId, isBill: true, isActive: true },
    select: billSelect,
    orderBy: { startDate: "asc" },
  });

  // Jatuh tempo yang sudah dibayar = transaksi aktif yang terhubung ke tagihan.
  // Status "lunas" diturunkan dari sini, bukan disimpan sebagai flag terpisah.
  const payments =
    rows.length === 0
      ? []
      : await prisma.transaction.findMany({
          where: {
            spaceId: me.spaceId,
            deletedAt: null,
            recurringId: { in: rows.map((r) => r.id) },
            occurrenceKey: { not: null },
          },
          select: { recurringId: true, occurrenceKey: true },
        });

  const paidByBill = new Map<string, string[]>();
  for (const p of payments) {
    if (!p.recurringId || !p.occurrenceKey) continue;
    const list = paidByBill.get(p.recurringId) ?? [];
    list.push(p.occurrenceKey);
    paidByBill.set(p.recurringId, list);
  }

  res.json(
    rows.map((r) => ({
      ...serializeBill(r),
      paidDates: paidByBill.get(r.id) ?? [],
    })),
  );
});

/* ---------- POST /spaces/:spaceId/bills ---------- */
billsRouter.post("/", requireMember(), async (req, res) => {
  const me = req.membership!;
  if (!canEditRole(me.role)) {
    return res.status(403).json({ error: "Tidak punya izin mengubah tagihan" });
  }

  const parsed = billSchema.safeParse(req.body);
  if (!parsed.success) {
    return res
      .status(400)
      .json({ error: "Data tidak valid", details: parsed.error.issues });
  }
  const input = parsed.data;

  if (!(await walletInSpace(me.spaceId, input.walletId))) {
    return res.status(400).json({ error: "Wallet tidak ditemukan" });
  }

  const created = await prisma.recurringTransaction.create({
    data: {
      spaceId: me.spaceId,
      createdById: me.userId,
      walletId: input.walletId,
      type: "EXPENSE",
      isBill: true,
      title: input.title,
      amount: input.amount,
      frequency: input.frequency,
      startDate: input.startDate,
      nextRunAt: input.startDate,
    },
    select: billSelect,
  });
  res.status(201).json({ ...serializeBill(created), paidDates: [] });
});

/* ---------- POST /spaces/:spaceId/bills/:id/pay ---------- */
// Membayar satu jatuh tempo: membuat transaksi EXPENSE di dompet yang dipilih.
// Saldo dompet dihitung dari transaksi (lib/balances.ts), jadi otomatis berkurang.
billsRouter.post("/:id/pay", requireMember(), async (req, res) => {
  const me = req.membership!;
  if (!canEditRole(me.role)) {
    return res.status(403).json({ error: "Tidak punya izin membayar tagihan" });
  }

  const parsed = paySchema.safeParse(req.body);
  if (!parsed.success) {
    return res
      .status(400)
      .json({ error: "Data tidak valid", details: parsed.error.issues });
  }
  const input = parsed.data;
  if (!isRealDate(input.dueDate)) {
    return res.status(400).json({ error: "Tanggal jatuh tempo tidak valid" });
  }

  const bill = await prisma.recurringTransaction.findFirst({
    where: { id: String(req.params.id), spaceId: me.spaceId, isBill: true },
    select: { id: true, title: true, categoryId: true },
  });
  if (!bill) return res.status(404).json({ error: "Tagihan tidak ditemukan" });

  const wallet = await prisma.wallet.findFirst({
    where: { id: input.walletId, spaceId: me.spaceId, isArchived: false },
    select: { id: true },
  });
  if (!wallet) return res.status(400).json({ error: "Dompet tidak ditemukan" });

  const data = {
    spaceId: me.spaceId,
    createdById: me.userId,
    type: "EXPENSE" as const,
    walletId: input.walletId,
    categoryId: bill.categoryId,
    amount: input.amount,
    currency: me.space.currency,
    title: bill.title,
    date: new Date(), // tercatat saat dibayar
    visibility: "SHARED" as const,
    recurringId: bill.id,
    occurrenceKey: input.dueDate,
  };

  try {
    const tx = await prisma.$transaction(async (db) => {
      const prev = await db.transaction.findFirst({
        where: { recurringId: bill.id, occurrenceKey: input.dueDate },
        select: { id: true, deletedAt: true },
      });
      if (prev && !prev.deletedAt) throw new AlreadyPaid();

      // Pembayaran sebelumnya sudah dihapus (soft delete): hidupkan lagi
      // supaya unique (recurringId, occurrenceKey) tidak bentrok.
      return prev
        ? db.transaction.update({
            where: { id: prev.id },
            data: { ...data, deletedAt: null },
            select: { id: true },
          })
        : db.transaction.create({ data, select: { id: true } });
    });
    res.status(201).json({ transactionId: tx.id });
  } catch (e) {
    if (e instanceof AlreadyPaid || isUniqueViolation(e)) {
      return res.status(409).json({ error: "Tagihan ini sudah dibayar" });
    }
    throw e;
  }
});

/* ---------- PATCH /spaces/:spaceId/bills/:id ---------- */
billsRouter.patch("/:id", requireMember(), async (req, res) => {
  const me = req.membership!;
  if (!canEditRole(me.role)) {
    return res.status(403).json({ error: "Tidak punya izin mengubah tagihan" });
  }

  const parsed = billSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    return res
      .status(400)
      .json({ error: "Data tidak valid", details: parsed.error.issues });
  }
  const input = parsed.data;
  const id = String(req.params.id);

  const existing = await prisma.recurringTransaction.findFirst({
    where: { id, spaceId: me.spaceId, isBill: true },
    select: { id: true },
  });
  if (!existing)
    return res.status(404).json({ error: "Tagihan tidak ditemukan" });

  if (input.walletId && !(await walletInSpace(me.spaceId, input.walletId))) {
    return res.status(400).json({ error: "Wallet tidak ditemukan" });
  }

  const updated = await prisma.recurringTransaction.update({
    where: { id },
    data: {
      ...input,
      ...(input.startDate ? { nextRunAt: input.startDate } : {}),
    },
    select: billSelect,
  });
  res.json(serializeBill(updated));
});

/* ---------- DELETE /spaces/:spaceId/bills/:id ---------- */
billsRouter.delete("/:id", requireMember(), async (req, res) => {
  const me = req.membership!;
  if (!canEditRole(me.role)) {
    return res.status(403).json({ error: "Tidak punya izin mengubah tagihan" });
  }

  const { count } = await prisma.recurringTransaction.deleteMany({
    where: { id: String(req.params.id), spaceId: me.spaceId, isBill: true },
  });
  if (count === 0)
    return res.status(404).json({ error: "Tagihan tidak ditemukan" });
  res.status(204).end();
});
