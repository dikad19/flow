import crypto from "node:crypto";
import { prisma } from "./prisma";

// Bisa menerima prisma biasa maupun tx di dalam $transaction
type Db = Pick<typeof prisma, "user" | "reservedUsername" | "usernameHistory">;

const MIN_LEN = 3;
const MAX_LEN = 20; // sama dengan aturan di /me/profile

/** "Dwi.Andika+flow@gmail.com" -> "dwi_andika" */
export function usernameBase(email: string) {
  const local = (email.split("@")[0] ?? "").split("+")[0].toLowerCase();
  let base = local.replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  if (base.length < MIN_LEN) base = `${base}_user`.replace(/^_/, "");
  return base.slice(0, MAX_LEN).replace(/_+$/, "");
}

const withSuffix = (base: string, suffix: string) =>
  base.slice(0, MAX_LEN - suffix.length).replace(/_+$/, "") + suffix;

/** Nama mana saja dari daftar yang sudah tidak bisa dipakai */
async function findTaken(db: Db, names: string[]) {
  const [users, reserved, held] = await Promise.all([
    // termasuk akun yang sudah dihapus: username tetap unik di tabel users
    db.user.findMany({
      where: { username: { in: names } },
      select: { username: true },
    }),
    db.reservedUsername.findMany({
      where: { username: { in: names } },
      select: { username: true },
    }),
    // username lama yang masih dicadangkan setelah diganti pemiliknya
    db.usernameHistory.findMany({
      where: { oldUsername: { in: names }, reservedUntil: { gt: new Date() } },
      select: { oldUsername: true },
    }),
  ]);
  return new Set([
    ...users.map((u) => u.username),
    ...reserved.map((r) => r.username),
    ...held.map((h) => h.oldUsername),
  ]);
}

export async function generateUsername(db: Db, email: string) {
  const base = usernameBase(email);

  // 1) dwi_andika, dwi_andika2, dwi_andika3, ... (30 kandidat, satu kali cek)
  const sequential = [
    base,
    ...Array.from({ length: 29 }, (_, i) => withSuffix(base, String(i + 2))),
  ];
  let taken = await findTaken(db, sequential);
  const free = sequential.find((n) => !taken.has(n));
  if (free) return free;

  // 2) kalau masih bentrok semua: akhiran 4 digit acak
  for (let round = 0; round < 5; round++) {
    const random = Array.from({ length: 20 }, () =>
      withSuffix(base, String(crypto.randomInt(1000, 10000))),
    );
    taken = await findTaken(db, random);
    const ok = random.find((n) => !taken.has(n));
    if (ok) return ok;
  }

  // 3) pilihan terakhir
  return "user_" + crypto.randomBytes(5).toString("hex");
}
