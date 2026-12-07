import crypto from "node:crypto";
import { VERIFY_CODE_TTL_MINUTES, sendVerificationCode } from "./mailer";

/**
 * Verifikasi email saat register, tanpa tabel baru (tanpa migrasi).
 *
 * Kode 6 digit diturunkan dari HMAC(JWT_SECRET, userId + jendela waktu 10 menit),
 * jadi tidak perlu disimpan. Kode valid di jendela saat ini dan satu jendela
 * sebelumnya (sekitar 10-20 menit). Setelah email terverifikasi, kode tidak
 * dipakai lagi.
 */

const WINDOW_MS = VERIFY_CODE_TTL_MINUTES * 60_000;
const MAX_FAILS = 5; // salah kode per email dalam satu jendela
const FAIL_WINDOW_MS = 15 * 60_000;
const SEND_COOLDOWN_MS = 60_000;
const IP_WINDOW_MS = 15 * 60_000;

/* ---------- pembatas sederhana (in-memory) ----------
 * Cukup untuk satu instance server. Untuk banyak instance, pindahkan ke Redis. */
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

/* ---------- kode ---------- */

function codeFor(userId: string, window: number): string {
  const digest = crypto
    .createHmac("sha256", process.env.JWT_SECRET!)
    .update(`verify:${userId}:${window}`)
    .digest();
  return (digest.readUInt32BE(0) % 1_000_000).toString().padStart(6, "0");
}

const safeEqual = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

const currentWindow = () => Math.floor(Date.now() / WINDOW_MS);

export const currentCode = (userId: string) => codeFor(userId, currentWindow());

export function isValidCode(userId: string, code: string): boolean {
  const w = currentWindow();
  return (
    safeEqual(code, codeFor(userId, w)) ||
    safeEqual(code, codeFor(userId, w - 1))
  );
}

/* ---------- kirim + pembatas ---------- */

/** Kirim kode ke email. Jeda 60 detik per email (diam-diam dilewati kalau terlalu cepat). */
export async function sendVerification(userId: string, email: string) {
  if (bump(`vf:send:${email}`, SEND_COOLDOWN_MS) > 1) return;
  try {
    await sendVerificationCode(email, currentCode(userId));
  } catch (e) {
    console.error("Gagal mengirim email verifikasi", e);
  }
}

export const verifyBlocked = (email: string) =>
  count(`vf:fail:${email}`) >= MAX_FAILS;

export const verifyFailed = (email: string) =>
  bump(`vf:fail:${email}`, FAIL_WINDOW_MS);

export const verifyCleared = (email: string) =>
  buckets.delete(`vf:fail:${email}`);

/** true = IP ini sudah melewati batas untuk aksi tersebut */
export const ipLimited = (scope: string, ip: string | undefined, max: number) =>
  bump(`ip:${scope}:${ip}`, IP_WINDOW_MS) > max;
