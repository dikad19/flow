import { prisma } from "../lib/prisma";
import { ApiError } from "../lib/errors";
import { hasRole, type ActiveMembership, type Role } from "../lib/access";

type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

type DebtRow = {
  id: string;
  type: string;
  createdById: string;
  counterpartyName: string;
  principal: unknown;
  remaining: unknown;
  interestRatePct: unknown;
  installmentAmount: unknown;
  installmentCount: number | null;
  startDate: Date;
  dueDate: Date | null;
  status: string;
  priority: number;
  note: string | null;
};

const numOrNull = (v: unknown) => (v == null ? null : Number(v));

function serialize(d: DebtRow, now = new Date()) {
  const principal = Number(d.principal);
  const remaining = Number(d.remaining);
  const overdue = d.status === "ACTIVE" && !!d.dueDate && d.dueDate < now;
  return {
    id: d.id,
    type: d.type,
    createdById: d.createdById,
    counterpartyName: d.counterpartyName,
    principal,
    remaining,
    paid: Math.max(0, principal - remaining),
    ratio: principal > 0 ? Math.min(1, (principal - remaining) / principal) : 0,
    interestRatePct: numOrNull(d.interestRatePct),
    installmentAmount: numOrNull(d.installmentAmount),
    installmentCount: d.installmentCount,
    startDate: d.startDate,
    dueDate: d.dueDate,
    status: overdue ? "OVERDUE" : d.status,
    priority: d.priority,
    note: d.note,
  };
}

function nextStatus(current: string, remaining: number) {
  if (current === "FORGIVEN") return "FORGIVEN" as const;
  return remaining <= 0 ? ("PAID" as const) : ("ACTIVE" as const);
}

function assertCanManage(me: ActiveMembership, debt: { createdById: string }) {
  if (debt.createdById !== me.userId && !hasRole(me.role as Role, "ADMIN")) {
    throw new ApiError(403, "Hanya pembuat atau admin yang bisa mengubah ini");
  }
}

async function findDebt(spaceId: string, id: string) {
  const debt = await prisma.debt.findFirst({ where: { id, spaceId } });
  if (!debt) throw new ApiError(404, "Catatan utang/piutang tidak ditemukan");
  return debt;
}

async function lockDebt(tx: Tx, spaceId: string, id: string) {
  await tx.$queryRaw`SELECT id FROM debts WHERE id = ${id} FOR UPDATE`;
  const debt = await tx.debt.findFirst({ where: { id, spaceId } });
  if (!debt) throw new ApiError(404, "Catatan utang/piutang tidak ditemukan");
  return debt;
}

export async function listDebts(spaceId: string) {
  const rows = await prisma.debt.findMany({
    where: { spaceId },
    orderBy: [{ createdAt: "desc" }],
  });
  const now = new Date();
  const items = rows.map((r) => serialize(r, now));

  const sum = (type: string) =>
    items
      .filter(
        (d) =>
          d.type === type && (d.status === "ACTIVE" || d.status === "OVERDUE"),
      )
      .reduce((s, d) => s + d.remaining, 0);

  return {
    summary: { totalDebt: sum("DEBT"), totalReceivable: sum("RECEIVABLE") },
    items,
  };
}

export async function createDebt(
  me: ActiveMembership,
  input: {
    type: "DEBT" | "RECEIVABLE";
    counterpartyName: string;
    principal: number;
    remaining?: number;
    interestRatePct?: number | null;
    installmentAmount?: number | null;
    installmentCount?: number | null;
    startDate?: Date;
    dueDate?: Date | null;
    priority: number;
    note?: string;
  },
) {
  const remaining = input.remaining ?? input.principal;
  if (remaining > input.principal) {
    throw new ApiError(400, "Sisa tidak boleh lebih besar dari pokok");
  }
  const created = await prisma.debt.create({
    data: {
      spaceId: me.spaceId,
      createdById: me.userId,
      type: input.type,
      counterpartyName: input.counterpartyName,
      principal: input.principal,
      remaining,
      interestRatePct: input.interestRatePct ?? null,
      installmentAmount: input.installmentAmount ?? null,
      installmentCount: input.installmentCount ?? null,
      startDate: input.startDate ?? new Date(),
      dueDate: input.dueDate ?? null,
      priority: input.priority,
      note: input.note || null,
      status: nextStatus("ACTIVE", remaining),
    },
    select: { id: true },
  });
  return created;
}

export async function updateDebt(
  me: ActiveMembership,
  id: string,
  input: {
    counterpartyName?: string;
    interestRatePct?: number | null;
    installmentAmount?: number | null;
    installmentCount?: number | null;
    dueDate?: Date | null;
    priority?: number;
    note?: string | null;
    status?: "ACTIVE" | "FORGIVEN";
  },
) {
  const debt = await findDebt(me.spaceId, id);
  assertCanManage(me, debt);

  if (input.status === "ACTIVE" && Number(debt.remaining) <= 0) {
    throw new ApiError(400, "Utang ini sudah lunas");
  }
  await prisma.debt.update({ where: { id }, data: input });
}

export async function deleteDebt(me: ActiveMembership, id: string) {
  const debt = await findDebt(me.spaceId, id);
  assertCanManage(me, debt);
  // Pembayaran ikut terhapus (cascade); transaksi tetap ada (debtId -> null)
  await prisma.debt.delete({ where: { id } });
}

export async function listPayments(spaceId: string, debtId: string) {
  await findDebt(spaceId, debtId);
  const rows = await prisma.debtPayment.findMany({
    where: { debtId },
    orderBy: { paidAt: "desc" },
    take: 50,
    include: {
      transaction: { select: { wallet: { select: { id: true, name: true } } } },
    },
  });
  return rows.map((p) => ({
    id: p.id,
    amount: Number(p.amount),
    principalPart: Number(p.principalPart),
    interestPart: Number(p.interestPart),
    paidAt: p.paidAt,
    note: p.note,
    wallet: p.transaction?.wallet ?? null,
  }));
}

export async function addPayment(
  me: ActiveMembership,
  debtId: string,
  input: {
    walletId: string;
    amount: number;
    interestPart: number;
    date?: Date;
    note?: string;
  },
) {
  return prisma.$transaction(async (tx) => {
    const debt = await lockDebt(tx, me.spaceId, debtId);
    assertCanManage(me, debt);

    if (debt.status === "PAID" || debt.status === "FORGIVEN") {
      throw new ApiError(400, "Catatan ini sudah selesai");
    }

    const principalPart = input.amount - input.interestPart;
    if (principalPart <= 0) {
      throw new ApiError(
        400,
        "Bunga tidak boleh sama dengan atau melebihi nominal",
      );
    }
    const remaining = Number(debt.remaining);
    if (principalPart > remaining) {
      throw new ApiError(400, "Pembayaran melebihi sisa");
    }

    const wallet = await tx.wallet.findFirst({
      where: { id: input.walletId, spaceId: me.spaceId, isArchived: false },
      select: { id: true },
    });
    if (!wallet) throw new ApiError(400, "Dompet tidak ditemukan");

    const isDebt = debt.type === "DEBT";
    const category = isDebt
      ? await tx.category.findFirst({
          where: {
            spaceId: me.spaceId,
            name: "Debt & Installments",
            type: "EXPENSE",
            isArchived: false,
          },
          select: { id: true },
        })
      : null;

    const trx = await tx.transaction.create({
      data: {
        spaceId: me.spaceId,
        createdById: me.userId,
        type: isDebt ? "EXPENSE" : "INCOME",
        walletId: input.walletId,
        categoryId: category?.id ?? null,
        amount: input.amount,
        currency: me.space.currency,
        title: isDebt
          ? `Bayar utang ${debt.counterpartyName}`
          : `Terima piutang ${debt.counterpartyName}`,
        note: input.note || null,
        date: input.date ?? new Date(),
        debtId,
      },
      select: { id: true },
    });

    await tx.debtPayment.create({
      data: {
        debtId,
        transactionId: trx.id,
        amount: input.amount,
        principalPart,
        interestPart: input.interestPart,
        paidAt: input.date ?? new Date(),
        note: input.note || null,
      },
    });

    const newRemaining = remaining - principalPart;
    const updated = await tx.debt.update({
      where: { id: debtId },
      data: {
        remaining: newRemaining,
        status: nextStatus(debt.status, newRemaining),
      },
    });
    return serialize(updated);
  });
}

export async function deletePayment(
  me: ActiveMembership,
  debtId: string,
  paymentId: string,
) {
  await prisma.$transaction(async (tx) => {
    const debt = await lockDebt(tx, me.spaceId, debtId);
    assertCanManage(me, debt);

    const payment = await tx.debtPayment.findFirst({
      where: { id: paymentId, debtId },
    });
    if (!payment) throw new ApiError(404, "Pembayaran tidak ditemukan");

    await tx.debtPayment.delete({ where: { id: paymentId } });
    if (payment.transactionId) {
      await tx.transaction.update({
        where: { id: payment.transactionId },
        data: { deletedAt: new Date() },
      });
    }

    const restored = Math.min(
      Number(debt.principal),
      Number(debt.remaining) + Number(payment.principalPart),
    );
    await tx.debt.update({
      where: { id: debtId },
      data: { remaining: restored, status: nextStatus(debt.status, restored) },
    });
  });
}
