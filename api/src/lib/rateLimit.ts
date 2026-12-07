/**
 * Pembatas sederhana (in-memory), sama polanya dengan passwordReset.ts dan
 * emailVerification.ts. Cukup untuk satu instance server; untuk banyak
 * instance, pindahkan ke Redis.
 */
type Bucket = { n: number; resetAt: number };
const buckets = new Map<string, Bucket>();

/** Tambah hitungan untuk key, kembalikan hitungan terbaru dalam jendela. */
export function bump(key: string, windowMs: number): number {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    buckets.set(key, { n: 1, resetAt: now + windowMs });
    return 1;
  }
  b.n += 1;
  return b.n;
}

/** Hitungan saat ini tanpa menambah. */
export function count(key: string): number {
  const b = buckets.get(key);
  return b && b.resetAt > Date.now() ? b.n : 0;
}

export function clear(key: string): void {
  buckets.delete(key);
}

setInterval(() => {
  const now = Date.now();
  for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
}, 5 * 60_000).unref();
