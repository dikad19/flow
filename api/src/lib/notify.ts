import { prisma } from "../lib/prisma";
import type { NotificationType } from "../generated/prisma/enums";

export type NotifyInput = {
  userId: string;
  type: NotificationType;
  title: string;
  body?: string;
  data?: Record<string, string | number | boolean | null>;
  dedupeKey?: string;
};

export async function notifyMany(items: NotifyInput[]): Promise<number> {
  if (items.length === 0) return 0;
  const res = await prisma.notification.createMany({
    data: items.map((i) => ({
      userId: i.userId,
      type: i.type,
      title: i.title,
      body: i.body ?? null,
      data: i.data ?? undefined,
      dedupeKey: i.dedupeKey ?? null,
    })),
    skipDuplicates: true,
  });
  return res.count;
}
