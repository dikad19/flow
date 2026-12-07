import nodemailer from "nodemailer";

/**
 * Kirim email lewat SMTP. Env yang dipakai:
 *   SMTP_HOST, SMTP_PORT (587), SMTP_SECURE ("true" untuk port 465),
 *   SMTP_USER, SMTP_PASS, MAIL_FROM
 *
 * Tanpa SMTP_HOST:
 *  - development: kode dicetak ke console (tidak perlu SMTP untuk tes)
 *  - production : error, supaya tidak diam-diam gagal
 */

let transporter: nodemailer.Transporter | null = null;

function getTransporter() {
  if (transporter) return transporter;
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: process.env.SMTP_SECURE === "true",
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
      : undefined,
  });
  return transporter;
}

export const RESET_CODE_TTL_MINUTES = 15;

export async function sendResetCode(to: string, code: string) {
  if (!process.env.SMTP_HOST) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("SMTP_HOST belum diatur, email reset tidak terkirim");
    }
    console.log(`[DEV] Kode reset password untuk ${to}: ${code}`);
    return;
  }

  const from = process.env.MAIL_FROM ?? "Poketto <no-reply@poketto.app>";
  const text =
    `Kode reset password Poketto kamu: ${code}\n\n` +
    `Kode berlaku ${RESET_CODE_TTL_MINUTES} menit. ` +
    `Kalau kamu tidak meminta reset password, abaikan email ini.`;
  const html =
    `<p>Kode reset password Poketto kamu:</p>` +
    `<p style="font-size:28px;font-weight:700;letter-spacing:6px">${code}</p>` +
    `<p>Kode berlaku ${RESET_CODE_TTL_MINUTES} menit. ` +
    `Kalau kamu tidak meminta reset password, abaikan email ini.</p>`;

  await getTransporter().sendMail({
    from,
    to,
    subject: "Kode reset password Poketto",
    text,
    html,
  });
}