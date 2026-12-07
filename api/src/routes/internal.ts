import crypto from "node:crypto";
import { Router } from "express";
import { dispatchPushes } from "../services/push";
import { runReminders } from "../services/reminders";

/**
 * Dipasang di /internal TANPA requireAuth (lihat DEPLOY-RENDER.md).
 *
 *   GET  /internal/health    -> { ok: true }  (health check Render + penjaga agar tidak tidur)
 *   POST /internal/run-jobs  -> jalankan pengingat + kirim push satu putaran
 *                               header wajib: x-cron-secret = CRON_SECRET
 *
 * Dipanggil terjadwal oleh pg_cron di Supabase (lihat supabase-cron.sql).
 */
export const internalRouter = Router();

const safeEqual = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

internalRouter.get("/health", (_req, res) => {
  res.json({ ok: true });
});

let running = false;

internalRouter.post("/run-jobs", async (req, res) => {
  const secret = process.env.CRON_SECRET;
  const given = req.get("x-cron-secret") ?? "";
  // Tanpa CRON_SECRET di server, endpoint ini selalu menolak
  if (!secret || !safeEqual(given, secret)) {
    return res.status(401).json({ error: "Tidak diizinkan" });
  }

  if (running) return res.status(202).json({ status: "busy" });
  running = true;
  try {
    await runReminders(); // aman dipanggil berulang: dedupeKey + jam kirim 08.00-21.00 WIB
    const pushes = await dispatchPushes();
    res.json({ ok: true, pushes });
  } finally {
    running = false;
  }
});
