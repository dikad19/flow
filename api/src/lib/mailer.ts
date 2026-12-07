import nodemailer from "nodemailer";

/**
 * Pengiriman email. Pilih SALAH SATU lewat env (urutan prioritas):
 *
 *  A) Brevo HTTP API  -> BREVO_API_KEY + MAIL_FROM (pengirim terverifikasi di Brevo)
 *  B) Resend HTTP API -> RESEND_API_KEY + MAIL_FROM (domain terverifikasi di Resend)
 *  C) SMTP            -> SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS, MAIL_FROM
 *
 * PENTING: Render (paket gratis) memblokir SMTP (port 25/465/587). Di Render gratis
 * pakai A atau B, yang lewat HTTPS (port 443). SMTP/Gmail cocok untuk development lokal.
 *
 * Tanpa semuanya:
 *  - development: kode dicetak ke console
 *  - production : error (lihat checkMailerConfig)
 */

export const RESET_CODE_TTL_MINUTES = 15;
export const VERIFY_CODE_TTL_MINUTES = 10;
export const PIN_RESET_CODE_TTL_MINUTES = 10;

const APP_NAME = "Flow";
const LOGO_URL =
  process.env.MAIL_LOGO_URL ??
  "https://res.cloudinary.com/osrifjk8/image/upload/v1796618728/logo.png";
const BRAND_COLOR = "#263B63"; // = primary light theme di lib/theme.ts

type Provider = "brevo" | "resend" | "smtp" | "none";

function provider(): Provider {
  if (process.env.BREVO_API_KEY) return "brevo";
  if (process.env.RESEND_API_KEY) return "resend";
  if (process.env.SMTP_HOST) return "smtp";
  return "none";
}

/** "Flow <a@b.com>" -> { name: "Flow", email: "a@b.com" } */
function parseFrom(from: string): { name?: string; email: string } {
  const m = from.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
  if (m) return { name: m[1].trim() || undefined, email: m[2].trim() };
  return { email: from.trim() };
}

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

/** Panggil sekali saat server start (lihat server.ts). */
export async function checkMailerConfig(): Promise<void> {
  const p = provider();
  const isProd = process.env.NODE_ENV === "production";

  if (p === "none") {
    if (isProd) {
      throw new Error(
        "Email belum dikonfigurasi: isi BREVO_API_KEY, RESEND_API_KEY, atau SMTP_HOST (+ MAIL_FROM).",
      );
    }
    console.warn(
      "[mailer] Email belum dikonfigurasi, kode dicetak ke console.",
    );
    return;
  }

  if (!process.env.MAIL_FROM && isProd) {
    throw new Error(
      `MAIL_FROM belum diatur, contoh: "${APP_NAME} <alamat-terverifikasi@domainmu.com>"`,
    );
  }

  if (p === "brevo") {
    try {
      const res = await fetch("https://api.brevo.com/v3/account", {
        headers: {
          "api-key": process.env.BREVO_API_KEY!,
          accept: "application/json",
        },
      });
      if (!res.ok) throw new Error(`Brevo ${res.status}`);
      console.log("[mailer] Brevo siap");
    } catch (e) {
      if (isProd)
        throw new Error(`BREVO_API_KEY tidak valid: ${(e as Error).message}`);
      console.warn(
        "[mailer] Brevo tidak bisa dihubungi:",
        (e as Error).message,
      );
    }
  } else if (p === "smtp") {
    try {
      await getTransporter().verify();
      console.log("[mailer] SMTP siap");
    } catch (e) {
      if (isProd)
        throw new Error(`SMTP tidak bisa dihubungi: ${(e as Error).message}`);
      console.warn("[mailer] SMTP tidak bisa dihubungi:", (e as Error).message);
    }
  } else {
    console.log("[mailer] Resend siap");
  }
}

async function deliver(
  to: string,
  subject: string,
  text: string,
  html: string,
  devLabel: string,
  code: string,
) {
  const p = provider();

  if (p === "none") {
    if (process.env.NODE_ENV === "production") {
      throw new Error("Email belum dikonfigurasi");
    }
    console.log(`[DEV] ${devLabel} untuk ${to}: ${code}`);
    return;
  }

  const from = process.env.MAIL_FROM ?? `${APP_NAME} <no-reply@flow.app>`;

  if (p === "brevo") {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": process.env.BREVO_API_KEY!,
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify({
        sender: parseFrom(from),
        to: [{ email: to }],
        subject,
        textContent: text,
        htmlContent: html,
      }),
    });
    if (!res.ok) throw new Error(`Brevo ${res.status}: ${await res.text()}`);
    return;
  }

  if (p === "resend") {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from, to, subject, text, html }),
    });
    if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
    return;
  }

  await getTransporter().sendMail({ from, to, subject, text, html });
}

// ---------------------------------------------------------------------------
// Template email: table-based + inline style supaya aman di Gmail/Outlook/Apple Mail
// ---------------------------------------------------------------------------

type Template = {
  preheader: string;
  title: string;
  intro: string;
  /** kosong = email pemberitahuan tanpa kode */
  code?: string;
  ttlMinutes?: number;
  outro: string;
};

const FONT =
  "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

function renderHtml(t: Template): string {
  const year = new Date().getFullYear();
  // satu <td> per digit: kotak kode rapi dan tetap terbaca di semua klien email
  const digits = (t.code ?? "")
    .split("")
    .map(
      (d) =>
        `<td align="center" width="44" height="56" style="width:44px;height:56px;background:#EDF1F7;border:1px solid #E2E8F0;border-radius:6px;font-family:${FONT};font-size:28px;font-weight:700;color:#202B3E;">${d}</td>`,
    )
    .join(
      `<td width="8" style="width:8px;font-size:0;line-height:0;">&nbsp;</td>`,
    );

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="color-scheme" content="light only">
  <title>${t.title}</title>
</head>
<body style="margin:0;padding:0;background:#F5F7FB;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">
    ${t.preheader}
  </div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F5F7FB;">
    <tr>
      <td align="center" style="padding:32px 16px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:480px;">
          <tr>
            <td align="center" style="padding:0 0 20px;font-family:${FONT};font-size:22px;font-weight:700;letter-spacing:-0.5px;color:${BRAND_COLOR};">
              <img src="${LOGO_URL}" width="72" height="43" alt="${APP_NAME}" style="display:block;width:72px;height:auto;margin:0 auto;border:0;border-radius:4px;font-size:22px;font-weight:700;color:${BRAND_COLOR};">
              <div style="padding-top:8px;font-family:${FONT};font-size:18px;font-weight:700;letter-spacing:-0.3px;color:${BRAND_COLOR};">${APP_NAME}</div>
            </td>
          </tr>
          <tr>
            <td style="background:#FFFFFF;border-radius:10px;padding:36px 28px">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td align="center" style="font-family:${FONT};font-size:20px;font-weight:600;color:#202B3E;padding-bottom:8px;">
                    ${t.title}
                  </td>
                </tr>
                <tr>
                  <td align="center" style="font-family:${FONT};font-size:14px;line-height:22px;color:#64748B;padding-bottom:24px;">
                    ${t.intro}
                  </td>
                </tr>
                ${
                  t.code
                    ? `<tr>
                  <td align="center" style="padding-bottom:24px;">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                      <tr>${digits}</tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td align="center" style="font-family:${FONT};font-size:13px;line-height:20px;color:#64748B;padding-bottom:4px;">
                    This code expires in <strong style="color:#202B3E;">${t.ttlMinutes} minutes</strong>.
                  </td>
                </tr>`
                    : ""
                }
                <tr>
                  <td align="center" style="font-family:${FONT};font-size:13px;line-height:20px;color:#64748B;">
                    ${t.outro}
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:20px 8px 0;font-family:${FONT};font-size:12px;line-height:18px;color:#94A3B8;">
              ${t.code ? `For your security, never share this code with anyone, including the ${APP_NAME} team.<br>` : ""}
              &copy; ${year} ${APP_NAME}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function renderText(t: Template): string {
  return (
    `${t.title}\n\n` +
    `${t.intro}\n\n` +
    (t.code
      ? `Code: ${t.code}\n\nThis code expires in ${t.ttlMinutes} minutes. ${t.outro}\n\n` +
        `For your security, never share this code with anyone, including the ${APP_NAME} team.`
      : t.outro)
  );
}

export function sendResetCode(to: string, code: string) {
  const tpl: Template = {
    preheader: `Your ${APP_NAME} password reset code: ${code}`,
    title: "Reset your password",
    intro: `Enter the code below in the ${APP_NAME} app to create a new password.`,
    code,
    ttlMinutes: RESET_CODE_TTL_MINUTES,
    outro:
      "If you didn't request a password reset, you can safely ignore this email.",
  };
  return deliver(
    to,
    `Your ${APP_NAME} password reset code`,
    renderText(tpl),
    renderHtml(tpl),
    "Kode reset password",
    code,
  );
}

export function sendVerificationCode(to: string, code: string) {
  const tpl: Template = {
    preheader: `Your ${APP_NAME} email verification code: ${code}`,
    title: "Verify your email",
    intro: `Welcome to ${APP_NAME}! Enter the code below in the app to verify your email address.`,
    code,
    ttlMinutes: VERIFY_CODE_TTL_MINUTES,
    outro: `If you didn't sign up for ${APP_NAME}, you can safely ignore this email.`,
  };
  return deliver(
    to,
    `Your ${APP_NAME} email verification code`,
    renderText(tpl),
    renderHtml(tpl),
    "Kode verifikasi email",
    code,
  );
}

export function sendPinResetCode(to: string, code: string) {
  const tpl: Template = {
    preheader: `Your ${APP_NAME} PIN reset code: ${code}`,
    title: "Reset your PIN",
    intro: `Enter the code below in the ${APP_NAME} app to create a new app lock PIN.`,
    code,
    ttlMinutes: PIN_RESET_CODE_TTL_MINUTES,
    outro:
      "If you didn't request a PIN reset, you can safely ignore this email.",
  };
  return deliver(
    to,
    `Your ${APP_NAME} PIN reset code`,
    renderText(tpl),
    renderHtml(tpl),
    "Kode reset PIN",
    code,
  );
}

/** Pemberitahuan setelah PIN diganti, supaya pemilik akun tahu kalau bukan dia. */
export function sendPinChangedNotice(to: string) {
  const tpl: Template = {
    preheader: `Your ${APP_NAME} PIN was just changed`,
    title: "Your PIN was changed",
    intro: `The app lock PIN for your ${APP_NAME} account was just changed.`,
    outro:
      "If this was you, no action is needed. If it wasn't, change your account password right away.",
  };
  return deliver(
    to,
    `Your ${APP_NAME} PIN was changed`,
    renderText(tpl),
    renderHtml(tpl),
    "Pemberitahuan PIN diganti",
    "-",
  );
}
