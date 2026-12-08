import { Request, Response, Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { requireMember } from "../lib/access";

export const settlementsRouter = Router({ mergeParams: true });

/**
 * GET /spaces/:spaceId/settlements
 * Utang saya, piutang saya, dan pelunasan yang masih menunggu konfirmasi.
 */
settlementsRouter.get("/", requireMember(), async (req, res) => {
  const me = req.membership!;

  const splits = await prisma.transactionSplit.findMany({
    where: {
      isSettled: false,
      transaction: { spaceId: me.spaceId, deletedAt: null },
    },
    select: {
      userId: true,
      amount: true,
      settlementId: true,
      transaction: { select: { createdById: true } },
    },
  });

  // Hanya yang melibatkan saya dan belum diajukan pelunasan
  const totals = new Map<
    string,
    { from: string; to: string; amount: number }
  >();
  for (const s of splits) {
    const to = s.transaction.createdById;
    if (s.settlementId || s.userId === to) continue;
    if (s.userId !== me.userId && to !== me.userId) continue;
    const key = `${s.userId}>${to}`;
    const row = totals.get(key) ?? { from: s.userId, to, amount: 0 };
    row.amount += Number(s.amount);
    totals.set(key, row);
  }

  const pending = await prisma.settlement.findMany({
    where: {
      spaceId: me.spaceId,
      status: "PENDING",
      OR: [{ fromUserId: me.userId }, { toUserId: me.userId }],
    },
    orderBy: { createdAt: "desc" },
  });

  const ids = new Set<string>();
  for (const r of totals.values()) {
    ids.add(r.from);
    ids.add(r.to);
  }
  for (const p of pending) {
    ids.add(p.fromUserId);
    ids.add(p.toUserId);
  }

  const users = await prisma.user.findMany({
    where: { id: { in: [...ids] } },
    select: {
      id: true,
      username: true,
      profile: { select: { displayName: true, avatarKey: true } },
    },
  });
  const who = new Map(
    users.map((u) => [
      u.id,
      {
        id: u.id,
        username: u.username,
        name: u.profile?.displayName ?? u.username,
        avatarKey: u.profile?.avatarKey ?? null,
      },
    ]),
  );

  res.json({
    youOwe: [...totals.values()]
      .filter((r) => r.from === me.userId)
      .map((r) => ({ user: who.get(r.to), amount: r.amount })),
    owedToYou: [...totals.values()]
      .filter((r) => r.to === me.userId)
      .map((r) => ({ user: who.get(r.from), amount: r.amount })),
    pending: pending.map((p) => ({
      id: p.id,
      amount: Number(p.amount),
      direction: p.fromUserId === me.userId ? "OUT" : "IN",
      user: who.get(p.fromUserId === me.userId ? p.toUserId : p.fromUserId),
      createdAt: p.createdAt,
    })),
  });
});

/** POST: ajukan pelunasan semua utang saya ke satu orang. */
settlementsRouter.post("/", requireMember("MEMBER"), async (req, res) => {
  const parsed = z
    .object({
      toUserId: z.string().min(1),
      note: z.string().trim().max(200).optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Data tidak valid" });
  }
  const me = req.membership!;
  const { toUserId, note } = parsed.data;
  if (toUserId === me.userId) {
    return res.status(400).json({ error: "Tidak bisa ke diri sendiri" });
  }

  const target = await prisma.spaceMember.findFirst({
    where: { spaceId: me.spaceId, userId: toUserId, leftAt: null },
    select: { id: true },
  });
  if (!target) {
    return res.status(400).json({ error: "Penerima bukan anggota space ini" });
  }

  const open = await prisma.transactionSplit.findMany({
    where: {
      userId: me.userId,
      isSettled: false,
      settlementId: null,
      transaction: {
        spaceId: me.spaceId,
        deletedAt: null,
        createdById: toUserId,
      },
    },
    select: { id: true, amount: true },
  });
  if (open.length === 0) {
    return res.status(400).json({ error: "Tidak ada utang ke orang ini" });
  }
  const amount = open.reduce((s, x) => s + Number(x.amount), 0);

  const settlement = await prisma.$transaction(async (tx) => {
    const st = await tx.settlement.create({
      data: {
        spaceId: me.spaceId,
        fromUserId: me.userId,
        toUserId,
        amount,
        note: note || null,
      },
    });
    await tx.transactionSplit.updateMany({
      where: { id: { in: open.map((x) => x.id) } },
      data: { settlementId: st.id },
    });
    await tx.notification.create({
      data: {
        userId: toUserId,
        type: "SETTLEMENT_REQUEST",
        title: "Pelunasan menunggu konfirmasi",
        data: { spaceId: me.spaceId, settlementId: st.id, amount },
        dedupeKey: `settlement:${st.id}:request`,
      },
    });
    return st;
  });

  res.status(201).json({ id: settlement.id, amount });
});

async function respond(
  req: Request,
  res: Response,
  action: "CONFIRMED" | "REJECTED",
) {
  const me = req.membership!;
  const st = await prisma.settlement.findFirst({
    where: {
      id: String(req.params.id),
      spaceId: me.spaceId,
      toUserId: me.userId, // hanya penerima yang boleh menanggapi
      status: "PENDING",
    },
  });
  if (!st) return res.status(404).json({ error: "Pelunasan tidak ditemukan" });

  await prisma.$transaction(async (tx) => {
    await tx.settlement.update({
      where: { id: st.id },
      data: {
        status: action,
        settledAt: action === "CONFIRMED" ? new Date() : null,
      },
    });
    await tx.transactionSplit.updateMany({
      where: { settlementId: st.id },
      data:
        action === "CONFIRMED" ? { isSettled: true } : { settlementId: null },
    });
    if (action === "CONFIRMED") {
      await tx.notification.create({
        data: {
          userId: st.fromUserId,
          type: "SETTLEMENT_CONFIRMED",
          title: "Pelunasan dikonfirmasi",
          data: { spaceId: me.spaceId, settlementId: st.id },
          dedupeKey: `settlement:${st.id}:confirmed`,
        },
      });
    }
  });
  res.status(204).end();
}

settlementsRouter.post("/:id/confirm", requireMember("MEMBER"), (req, res) =>
  respond(req, res, "CONFIRMED"),
);
settlementsRouter.post("/:id/reject", requireMember("MEMBER"), (req, res) =>
  respond(req, res, "REJECTED"),
);
