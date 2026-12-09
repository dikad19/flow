import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { requireMember } from "../lib/access";

export const leaderboardRouter = Router({ mergeParams: true });

const querySchema = z.object({
  from: z.coerce.date().optional(), // inklusif
  to: z.coerce.date().optional(), // eksklusif
});

type Kind = "INCOME" | "EXPENSE";

/**
 * GET /spaces/:spaceId/leaderboard?from=&to=
 * Peringkat anggota berdasarkan total pemasukan dan total pengeluaran yang
 * mereka catat. Transaksi PRIVATE dan TRANSFER tidak dihitung, jadi tidak
 * ada data privat anggota lain yang bocor lewat total.
 */
leaderboardRouter.get("/", requireMember(), async (req, res) => {
  const parsed = querySchema.safeParse(req.query);
  if (!parsed.success) {
    return res
      .status(400)
      .json({ error: "Parameter tidak valid", details: parsed.error.issues });
  }
  const { from, to } = parsed.data;
  const me = req.membership!;

  const [groups, members] = await Promise.all([
    prisma.transaction.groupBy({
      by: ["createdById", "type"],
      where: {
        spaceId: me.spaceId,
        deletedAt: null,
        visibility: "SHARED",
        type: { in: ["INCOME", "EXPENSE"] },
        ...(from || to ? { date: { gte: from, lt: to } } : {}),
      },
      _sum: { amount: true },
      _count: { _all: true },
    }),
    prisma.spaceMember.findMany({
      where: { spaceId: me.spaceId, leftAt: null },
      include: {
        user: {
          select: {
            username: true,
            profile: { select: { displayName: true, avatarKey: true } },
          },
        },
      },
    }),
  ]);

  const build = (kind: Kind) => {
    const rows = members
      .map((m) => {
        const g = groups.find(
          (x) => x.createdById === m.userId && x.type === kind,
        );
        return {
          userId: m.userId,
          username: m.user.username,
          avatarUrl: m.user.profile?.avatarUrl ?? null,
          name: m.nickname ?? m.user.profile?.displayName ?? m.user.username,
          avatarKey: m.user.profile?.avatarKey ?? null,
          amount: Number(g?._sum.amount ?? 0),
          count: g?._count._all ?? 0,
        };
      })
      .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name));

    const total = rows.reduce((s, r) => s + r.amount, 0);
    return rows.map((r, i) => ({
      ...r,
      rank: i + 1,
      percent: total ? Math.round((r.amount / total) * 100) : 0,
      isMe: r.userId === me.userId,
    }));
  };

  res.json({ income: build("INCOME"), expense: build("EXPENSE") });
});
