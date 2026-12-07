import { prisma } from "../lib/prisma";
import type { NotificationType } from "../generated/prisma/enums";

export type NotifyInput = {
  userId: string;
  type: NotificationType;
  /** Teks cadangan (Indonesia). Aplikasi menampilkan teks sesuai bahasa user dari `type` + `data`. */
  title: string;
  body?: string;
  /** Data mentah untuk dirender klien (angka, nama, id). Jangan taruh data sensitif. */
  data?: Record<string, string | number | boolean | null>;
  /** Kunci anti-duplikat; kalau sudah ada untuk user yang sama, dilewati. */
  dedupeKey?: string;
};

/** Buat banyak notifikasi sekaligus. Mengembalikan jumlah yang benar-benar dibuat. */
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
