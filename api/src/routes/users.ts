import { Router } from "express";
import { prisma } from "../lib/prisma";
import { bump } from "../lib/rateLimit";

export const usersRouter = Router();

usersRouter.get("/search", async (req, res) => {
  const viewerId = req.userId!;
  const q = String(req.query.q ?? "")
    .trim()
    .toLowerCase()
    .replace(/^@/, "")
    .replace(/[^a-z0-9_]/g, "");

  if (q.length < 3) return res.json([]);

  if (bump(`usearch:${viewerId}`, 5 * 60_000) > 30)
    return res
      .status(429)
      .json({ error: "Terlalu banyak pencarian. Coba lagi nanti." });

  const users = await prisma.user.findMany({
    where: {
      username: { startsWith: q },
      status: "ACTIVE",
      deletedAt: null,
      id: { not: viewerId },
      profile: { searchableByUsername: true },
      // blokir ke dua arah
      blocksMade: { none: { blockedId: viewerId } },
      blocksReceived: { none: { blockerId: viewerId } },
    },
    select: {
      id: true,
      username: true,
      profile: { select: { displayName: true, avatarKey: true } },
      progress: { select: { level: true } },
    },
    orderBy: { username: "asc" },
    take: 15,
  });

  res.json(
    users.map((u) => ({
      id: u.id,
      username: u.username,
      name: u.profile?.displayName ?? null,
      avatarKey: u.profile?.avatarKey ?? null,
      level: u.progress?.level ?? 1,
    })),
  );
});

usersRouter.get("/:userId", async (req, res) => {
  const viewerId = req.userId!;
  const targetId = String(req.params.userId);

  const user = await prisma.user.findFirst({
    where: { id: targetId, deletedAt: null, status: "ACTIVE" },
    select: {
      id: true,
      username: true,
      createdAt: true,
      profile: {
        select: {
          displayName: true,
          avatarKey: true,
          bio: true,
          searchableByUsername: true,
        },
      },
      progress: { select: { level: true } },
      badges: { select: { level: true }, orderBy: { level: "asc" } },
    },
  });
  if (!user) return res.status(404).json({ error: "Profil tidak ditemukan" });

  const isSelf = viewerId === targetId;

  const blocked = isSelf
    ? null
    : await prisma.userBlock.findFirst({
        where: {
          OR: [
            { blockerId: viewerId, blockedId: targetId },
            { blockerId: targetId, blockedId: viewerId },
          ],
        },
        select: { id: true },
      });
  if (blocked) return res.status(404).json({ error: "Profil tidak ditemukan" });

  const sharedSpaces = isSelf
    ? []
    : await prisma.space.findMany({
        where: {
          archivedAt: null,
          AND: [
            { members: { some: { userId: viewerId, leftAt: null } } },
            { members: { some: { userId: targetId, leftAt: null } } },
          ],
        },
        select: { id: true, name: true, type: true },
        orderBy: { name: "asc" },
      });

  if (!isSelf && sharedSpaces.length === 0) {
    const searchable = user.profile?.searchableByUsername ?? true;
    const invited = searchable
      ? null
      : await prisma.invitation.findFirst({
          where: {
            status: "PENDING",
            OR: [
              { inviterId: viewerId, inviteeId: targetId },
              { inviterId: targetId, inviteeId: viewerId },
            ],
          },
          select: { id: true },
        });
    if (!searchable && !invited)
      return res.status(404).json({ error: "Profil tidak ditemukan" });
  }

  res.json({
    id: user.id,
    username: user.username,
    name: user.profile?.displayName ?? null,
    avatarKey: user.profile?.avatarKey ?? null,
    bio: user.profile?.bio ?? null,
    joinedAt: user.createdAt,
    level: user.progress?.level ?? 1,
    badges: user.badges,
    sharedSpaces,
    isSelf,
  });
});
