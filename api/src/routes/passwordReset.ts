import crypto from "node:crypto";
import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { RESET_CODE_TTL_MINUTES, sendResetCode } from "../lib/mailer";

/**
 * Dipasang di authRouter, jadi endpoint-nya:
 *   POST /auth/forgot-password  { email }                    -> 204
 *   POST /auth/reset-password   { email, code, password }    -> 204
 *
 * Alur: kode 6 digit dikirim ke email, berlaku 15 menit, sekali pakai.
 * Pakai tabel PasswordResetToken yang sudah ada (tanpa migrasi).
 */
export const passwordResetRouter = Router();

const RESEND_COOLDOWN_MS = 60_000;
const MAX_FAILS = 5; // salah kode per email dalam satu jendela
const FAIL_WINDOW_MS = 15 * 60_000;
const MAX_REQUESTS_PER_IP = 10;
const IP_WINDOW_MS = 15 * 60_000;

const forgotSchema = z.object({
  email: z.email().transform((s) => s.trim().toLowerCase()),
});

const resetSchema = z.object({
  email: z.email().transform((s) => s.trim().toLowerCase()),
  code: z.string().regex(/^\d{6}$/),
  password: z.string().min(8).max(72),
});

/* ---------- pembatas sederhana (in-memory) ----------
 * Cukup untuk satu instance server. Kalau nanti jalan di banyak instance,
 * pindahkan ke Redis atau tambah kolom attempts di PasswordResetToken. */
type Bucket = { n: number; resetAt: number };
const buckets = new Map<string, Bucket>();

function bump(key: string, windowMs: number): number {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    buckets.set(key, { n: 1, resetAt: now + windowMs });
    return 1;
  }
  b.n += 1;
  return b.n;
}

function count(key: string): number {
  const b = buckets.get(key);
  return b && b.resetAt > Date.now() ? b.n : 0;
}

setInterval(() => {
  const now = Date.now();
  for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
}, 5 * 60_000).unref();

/* ---------- helper ---------- */

// HMAC dengan JWT_SECRET: kode 6 digit tidak bisa ditebak offline kalau DB bocor
const hashCode = (userId: string, code: string) =>
  crypto
    .createHmac("sha256", process.env.JWT_SECRET!)
    .update(`${userId}:${code}`)
    .digest("hex");

const newCode = () => crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");

/* ---------- POST /forgot-password ---------- */

passwordResetRouter.post("/forgot-password", async (req, res) => {
  const parsed = forgotSchema.safeParse(req.body);
  if (!parsed.success)
    return res.status(400).json({ error: "Email tidak valid" });
  const { email } = parsed.data;

  if (bump(`fp:ip:${req.ip}`, IP_WINDOW_MS) > MAX_REQUESTS_PER_IP) {
    return res
      .status(429)
      .json({ error: "Terlalu banyak permintaan. Coba lagi nanti." });
  }

  const user = await prisma.user.findFirst({
    where: { email, deletedAt: null, status: "ACTIVE" },
    select: { id: true, email: true },
  });

  // Respons selalu sama, ada atau tidaknya akun, supaya email tidak bisa ditebak
  if (user) {
    const recent = await prisma.passwordResetToken.findFirst({
      where: {
        userId: user.id,
        createdAt: { gt: new Date(Date.now() - RESEND_COOLDOWN_MS) },
      },
      select: { id: true },
    });

    if (!recent) {
      const code = newCode();
      await prisma.$transaction([
        // kode lama otomatis hangus
        prisma.passwordResetToken.updateMany({
          where: { userId: user.id, usedAt: null },
          data: { usedAt: new Date() },
        }),
        prisma.passwordResetToken.create({
          data: {
            userId: user.id,
            tokenHash: hashCode(user.id, code),
            expiresAt: new Date(Date.now() + RESET_CODE_TTL_MINUTES * 60_000),
          },
        }),
      ]);
      try {
        await sendResetCode(user.email, code);
      } catch (e) {
        console.error("Gagal mengirim email reset password", e);
      }
    }
  }

  res.status(204).end();
});

/* ---------- POST /reset-password ---------- */

passwordResetRouter.post("/reset-password", async (req, res) => {
  const parsed = resetSchema.safeParse(req.body);
  if (!parsed.success)
    return res.status(400).json({ error: "Data tidak valid" });
  const { email, code, password } = parsed.data;

  const failKey = `rp:fail:${email}`;
  if (
    count(failKey) >= MAX_FAILS ||
    bump(`rp:ip:${req.ip}`, IP_WINDOW_MS) > MAX_REQUESTS_PER_IP * 3
  ) {
    return res
      .status(429)
      .json({ error: "Terlalu banyak percobaan. Coba lagi nanti." });
  }

  const user = await prisma.user.findFirst({
    where: { email, deletedAt: null, status: "ACTIVE" },
    select: { id: true },
  });

  const token = user
    ? await prisma.passwordResetToken.findUnique({
        where: { tokenHash: hashCode(user.id, code) },
      })
    : null;

  const valid =
    !!user &&
    !!token &&
    token.userId === user.id &&
    !token.usedAt &&
    token.expiresAt > new Date();

  if (!valid) {
    bump(failKey, FAIL_WINDOW_MS);
    return res
      .status(400)
      .json({ error: "Kode salah atau sudah kedaluwarsa" });
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const now = new Date();

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
    }),
    prisma.passwordResetToken.updateMany({
      where: { userId: user.id, usedAt: null },
      data: { usedAt: now },
    }),
    // keluarkan dari semua perangkat
    prisma.session.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: now },
    }),
  ]);

  buckets.delete(failKey);
  res.status(204).end();
});