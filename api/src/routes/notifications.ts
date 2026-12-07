import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { ApiError } from "../lib/errors";

export const notificationsRouter = Router();

const listSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(30),
  cursor: z.string().min(1).optional(),
});

const pushTokenSchema = z.object({
  token: z
    .string()
    .max(200)
    .regex(/^(Exponent|Expo)PushToken\[.+\]$/),
  platform: z.enum(["ios", "android"]).optional(),
  deviceName: z.string().max(100).optional(),
});

const pushTokenRemoveSchema = z.object({
  token: z.string().min(1).max(200),
});

notificationsRouter.get("/", async (req, res) => {
  const q = listSchema.parse(req.query);
  const userId = req.userId!;

  const [rows, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: { userId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: q.limit + 1,
      ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
    }),
    prisma.notification.count({ where: { userId, isRead: false } }),
  ]);

  const hasMore = rows.length > q.limit;
  const items = hasMore ? rows.slice(0, q.limit) : rows;
  res.json({
    items: items.map((n) => ({
      id: n.id,
      type: n.type,
      title: n.title,
      body: n.body,
      data: n.data,
      isRead: n.isRead,
      createdAt: n.createdAt,
    })),
    nextCursor: hasMore ? items[items.length - 1].id : null,
    unreadCount,
  });
});

notificationsRouter.get("/unread-count", async (req, res) => {
  const count = await prisma.notification.count({
    where: { userId: req.userId!, isRead: false },
  });
  res.json({ count });
});

notificationsRouter.post("/read-all", async (req, res) => {
  await prisma.notification.updateMany({
    where: { userId: req.userId!, isRead: false },
    data: { isRead: true, readAt: new Date() },
  });
  res.status(204).end();
});

/**
 * Daftarkan token push perangkat ini. Dipanggil app setiap kali dibuka.
 * Kalau token sudah ada (misalnya dipakai akun lain di HP yang sama),
 * kepemilikannya dipindah ke user yang sekarang login.
 */
notificationsRouter.post("/push-token", async (req, res) => {
  const { token, platform, deviceName } = pushTokenSchema.parse(req.body);
  await prisma.pushToken.upsert({
    where: { token },
    create: { userId: req.userId!, token, platform, deviceName },
    update: { userId: req.userId!, platform, deviceName },
  });
  res.status(204).end();
});

/** Lepas token perangkat ini (dipanggil saat logout) */
notificationsRouter.post("/push-token/remove", async (req, res) => {
  const { token } = pushTokenRemoveSchema.parse(req.body);
  await prisma.pushToken.deleteMany({
    where: { token, userId: req.userId! },
  });
  res.status(204).end();
});

notificationsRouter.post("/:id/read", async (req, res) => {
  const result = await prisma.notification.updateMany({
    where: { id: String(req.params.id), userId: req.userId! },
    data: { isRead: true, readAt: new Date() },
  });
  if (result.count === 0) {
    throw new ApiError(404, "Notifikasi tidak ditemukan");
  }
  res.status(204).end();
});
