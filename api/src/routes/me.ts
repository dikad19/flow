import { Router, Response } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import {
  AVATAR_KEYS,
  AVATARS_BY_GENDER,
  SECRET_AVATAR_KEYS,
  isSecretAvatar,
  secretAvatarLevel,
} from "../lib/avatars";
import {
  getExpHistory,
  getProgressSummary,
  getQuestStatus,
  normalizeLang,
} from "../services/gamification.service";
import crypto from "node:crypto";
import {
  PIN_RESET_CODE_TTL_MINUTES,
  sendPinChangedNotice,
  sendPinResetCode,
} from "../lib/mailer";
import { bump, clear, count } from "../lib/rateLimit";
import { OAuth2Client } from "google-auth-library";
import {
  getStreak,
  recordStreak,
  spentToday,
} from "../services/streak.service";

export const meRouter = Router();

const googleClient = new OAuth2Client();
const MAX_PIN_FAILS = 5;
const PIN_LOCK_MS = 5 * 60 * 1000;
const AUTO_USERNAME = /^user_[0-9a-f]{10}$/;
const USERNAME_COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000;
const USERNAME_RESERVE_MS = 90 * 24 * 60 * 60 * 1000;

class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

const blockId = z.enum([
  "wallets",
  "recent",
  "budgets",
  "insight",
  "calendar",
  "quest",
  "impulse",
  "ai",
]);
const layoutSchema = z.object({
  order: z.array(blockId).max(20),
  hidden: z.array(z.union([blockId, z.literal("spaces")])).max(20),
});

async function readPrefs(userId: string): Promise<Record<string, any>> {
  const p = await prisma.userProfile.findUnique({
    where: { userId },
    select: { preferences: true },
  });
  return (p?.preferences ?? {}) as Record<string, any>;
}

async function assertValidPinCode(userId: string, code: string) {
  const failKey = `pr:fail:${userId}`;
  if (count(failKey) >= PIN_CODE_MAX_FAILS)
    throw new HttpError(429, "Terlalu banyak percobaan. Coba lagi nanti.");

  const token = await prisma.pinResetToken.findUnique({
    where: { tokenHash: hashPinCode(userId, code) },
  });
  const valid =
    !!token &&
    token.userId === userId &&
    !token.usedAt &&
    token.expiresAt > new Date();

  if (!valid) {
    bump(failKey, PIN_CODE_WINDOW_MS);
    throw new HttpError(400, "Kode salah atau sudah kedaluwarsa");
  }
}

function fail(res: Response, e: unknown, uniqueMsg = "Data sudah dipakai") {
  if (e instanceof HttpError)
    return res.status(e.status).json({ error: e.message });
  if ((e as { code?: string })?.code === "P2002")
    return res.status(409).json({ error: uniqueMsg });
  throw e;
}

const isWeakPin = (p: string) =>
  /^(\d)\1{5}$/.test(p) || "0123456789".includes(p) || "9876543210".includes(p);

const newPin = z
  .string()
  .regex(/^\d{6}$/, "PIN harus 6 digit angka")
  .refine((p) => !isWeakPin(p), "PIN terlalu mudah ditebak");

const profileSchema = z
  .object({
    avatarKey: z.enum([...AVATAR_KEYS, ...SECRET_AVATAR_KEYS]).optional(),
    gender: z.enum(["MALE", "FEMALE"]).optional(),
    name: z
      .string()
      .trim()
      .min(1, "Nama tidak boleh kosong")
      .max(100, "Nama maksimal 100 karakter")
      .optional(),
    username: z
      .string()
      .trim()
      .toLowerCase()
      .regex(
        /^[a-z0-9_]{3,20}$/,
        "Username 3-20 karakter: huruf kecil, angka, atau _",
      )
      .optional(),
  })
  .refine(
    (d) => d.avatarKey || d.gender || d.name || d.username,
    "Tidak ada perubahan",
  );

meRouter.get("/dashboard-layout", async (req, res) => {
  const prefs = await readPrefs(req.userId!);
  res.json({ layout: prefs.dashboardLayout ?? null });
});

meRouter.put("/dashboard-layout", async (req, res) => {
  const parsed = layoutSchema.safeParse(req.body);
  if (!parsed.success)
    return res.status(400).json({ error: "Data tidak valid" });

  const userId = req.userId!;
  // gabungkan, supaya isi preferences yang lain tidak tertimpa
  const preferences = {
    ...(await readPrefs(userId)),
    dashboardLayout: parsed.data,
  };
  await prisma.userProfile.upsert({
    where: { userId },
    update: { preferences },
    create: { userId, preferences },
  });
  res.json({ ok: true });
});

meRouter.patch("/profile", async (req, res) => {
  const parsed = profileSchema.safeParse(req.body);
  if (!parsed.success)
    return res
      .status(400)
      .json({ error: parsed.error.issues[0]?.message ?? "Data tidak valid" });

  const userId = req.userId!;
  const { avatarKey, gender, name, username } = parsed.data;

  try {
    await prisma.$transaction(async (tx) => {
      if (avatarKey || gender || name) {
        const current = await tx.userProfile.findUnique({
          where: { userId },
          select: { gender: true, avatarKey: true },
        });

        const finalGender = gender ?? current?.gender ?? null;
        let finalAvatar = avatarKey ?? current?.avatarKey ?? null;

        // avatar secret: cek level, tidak terikat gender
        const pickedSecret = !!avatarKey && isSecretAvatar(avatarKey);
        if (pickedSecret) {
          const progress = await tx.userProgress.findUnique({
            where: { userId },
            select: { level: true },
          });
          const need = secretAvatarLevel(avatarKey!)!;
          if ((progress?.level ?? 1) < need)
            throw new HttpError(403, `Avatar ini terbuka di level ${need}`);
        }

        if (finalGender) {
          const allowed = AVATARS_BY_GENDER[finalGender] as readonly string[];
          if (avatarKey && !pickedSecret && !allowed.includes(avatarKey))
            throw new HttpError(400, "Avatar tidak sesuai jenis kelamin");
          // avatar secret tidak ikut direset saat ganti gender
          if (
            finalAvatar &&
            !isSecretAvatar(finalAvatar) &&
            !allowed.includes(finalAvatar)
          )
            finalAvatar = allowed[0] ?? null;
        }

        const data = {
          ...(gender && { gender }),
          ...(finalAvatar && { avatarKey: finalAvatar }),
          ...(name && { fullName: name, displayName: name }),
          ...(!!finalGender && !!finalAvatar && { onboardingDone: true }),
        };
        await tx.userProfile.upsert({
          where: { userId },
          update: data,
          create: { userId, ...data },
        });
      }

      if (username) {
        const me = await tx.user.findUniqueOrThrow({
          where: { id: userId },
          select: { username: true, usernameChangedAt: true },
        });
        if (me.username === username) return;

        const isAuto = !me.usernameChangedAt || AUTO_USERNAME.test(me.username);
        if (
          !isAuto &&
          me.usernameChangedAt &&
          Date.now() - me.usernameChangedAt.getTime() < USERNAME_COOLDOWN_MS
        )
          throw new HttpError(
            429,
            "Username hanya bisa diganti sekali dalam 30 hari",
          );

        if (await tx.reservedUsername.findUnique({ where: { username } }))
          throw new HttpError(409, "Username tidak tersedia");

        const held = await tx.usernameHistory.findFirst({
          where: {
            oldUsername: username,
            reservedUntil: { gt: new Date() },
            userId: { not: userId },
          },
        });
        if (held)
          throw new HttpError(
            409,
            "Username sedang dicadangkan, coba yang lain",
          );

        await tx.user.update({
          where: { id: userId },
          data: {
            username,
            usernameChangedAt: new Date(),
            ...(!isAuto && { usernameChangeCount: { increment: 1 } }),
          },
        });
        if (!isAuto) {
          await tx.usernameHistory.create({
            data: {
              userId,
              oldUsername: me.username,
              newUsername: username,
              reservedUntil: new Date(Date.now() + USERNAME_RESERVE_MS),
            },
          });
        }
      }
    });
  } catch (e) {
    return fail(res, e, "Username sudah dipakai, coba yang lain");
  }
  res.json({ ok: true });
});

meRouter.post("/pin/forgot", async (req, res) => {
  const userId = req.userId!;

  if (bump(`pf:send:${userId}`, PIN_CODE_WINDOW_MS) > PIN_CODE_MAX_SENDS)
    return res
      .status(429)
      .json({ error: "Terlalu banyak permintaan. Coba lagi nanti." });

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true },
  });
  if (!user) return res.status(404).json({ error: "Akun tidak ditemukan" });

  // jeda 60 detik; kalau terlalu cepat, diam-diam dilewati (klien punya hitung mundur sendiri)
  const recent = await prisma.pinResetToken.findFirst({
    where: {
      userId,
      createdAt: { gt: new Date(Date.now() - PIN_CODE_RESEND_MS) },
    },
    select: { id: true },
  });

  if (!recent) {
    const code = crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");
    await prisma.$transaction([
      // kode lama otomatis hangus
      prisma.pinResetToken.updateMany({
        where: { userId, usedAt: null },
        data: { usedAt: new Date() },
      }),
      prisma.pinResetToken.create({
        data: {
          userId,
          tokenHash: hashPinCode(userId, code),
          expiresAt: new Date(Date.now() + PIN_RESET_CODE_TTL_MINUTES * 60_000),
        },
      }),
    ]);
    try {
      await sendPinResetCode(user.email, code);
    } catch (e) {
      console.error("Gagal mengirim email reset PIN", e);
    }
  }

  res.status(204).end();
});

meRouter.post("/pin/verify-code", async (req, res) => {
  const parsed = z
    .object({ code: z.string().regex(/^\d{6}$/) })
    .safeParse(req.body);
  if (!parsed.success)
    return res.status(400).json({ error: "Kode harus 6 digit angka" });

  try {
    await assertValidPinCode(req.userId!, parsed.data.code);
  } catch (e) {
    return fail(res, e);
  }
  res.json({ ok: true });
});

meRouter.post("/pin", async (req, res) => {
  const parsed = z.object({ pin: newPin }).safeParse(req.body);
  if (!parsed.success)
    return res
      .status(400)
      .json({ error: parsed.error.issues[0]?.message ?? "Data tidak valid" });

  const userId = req.userId!;
  if (await prisma.userSecurity.findUnique({ where: { userId } }))
    return res.status(409).json({
      error: "PIN sudah dibuat. Gunakan reset PIN untuk menggantinya.",
    });

  const pinHash = await bcrypt.hash(parsed.data.pin, 12);
  try {
    await prisma.userSecurity.create({ data: { userId, pinHash } });
  } catch (e) {
    return fail(res, e, "PIN sudah dibuat");
  }
  res.status(201).json({ ok: true });
});

meRouter.post("/pin/reset", async (req, res) => {
  const parsed = z
    .object({
      pin: newPin,
      code: z
        .string()
        .regex(/^\d{6}$/)
        .optional(),
      password: z.string().min(1).max(72).optional(),
    })
    .refine((d) => d.code || d.password, "Data tidak valid")
    .safeParse(req.body);
  if (!parsed.success)
    return res
      .status(400)
      .json({ error: parsed.error.issues[0]?.message ?? "Data tidak valid" });

  const userId = req.userId!;
  const { pin, code, password } = parsed.data;

  try {
    if (code) await assertValidPinCode(userId, code);
    else await checkPassword(userId, password!);
  } catch (e) {
    return fail(res, e);
  }

  const pinHash = await bcrypt.hash(pin, 12);
  await prisma.$transaction([
    prisma.userSecurity.upsert({
      where: { userId },
      update: {
        pinHash,
        pinSetAt: new Date(),
        pinFailedCount: 0,
        pinLockedUntil: null,
      },
      create: { userId, pinHash },
    }),
    // semua kode reset PIN yang belum dipakai hangus
    prisma.pinResetToken.updateMany({
      where: { userId, usedAt: null },
      data: { usedAt: new Date() },
    }),
  ]);
  clear(`pr:fail:${userId}`);

  // pemberitahuan supaya pemilik akun tahu kalau PIN-nya diganti
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true },
    });
    if (user) await sendPinChangedNotice(user.email);
  } catch (e) {
    console.error("Gagal mengirim pemberitahuan PIN diganti", e);
  }

  res.json({ ok: true });
});

async function checkPin(userId: string, pin: string) {
  const sec = await prisma.userSecurity.findUnique({ where: { userId } });
  if (!sec) throw new HttpError(404, "PIN belum dibuat");

  if (sec.pinLockedUntil && sec.pinLockedUntil > new Date()) {
    const mins = Math.ceil(
      (sec.pinLockedUntil.getTime() - Date.now()) / 60_000,
    );
    throw new HttpError(
      429,
      `Terlalu banyak percobaan. Coba lagi dalam ${mins} menit`,
    );
  }

  if (await bcrypt.compare(pin, sec.pinHash)) {
    await prisma.userSecurity.update({
      where: { userId },
      data: { pinFailedCount: 0, pinLockedUntil: null },
    });
    return;
  }

  const fails = sec.pinFailedCount + 1;
  if (fails >= MAX_PIN_FAILS) {
    await prisma.userSecurity.update({
      where: { userId },
      data: {
        pinFailedCount: 0,
        pinLockedUntil: new Date(Date.now() + PIN_LOCK_MS),
      },
    });
    throw new HttpError(
      429,
      "Terlalu banyak percobaan. Coba lagi dalam 5 menit",
    );
  }
  await prisma.userSecurity.update({
    where: { userId },
    data: { pinFailedCount: fails },
  });
  // 400, bukan 401: lihat catatan di bawah
  throw new HttpError(
    400,
    `PIN salah. Sisa percobaan: ${MAX_PIN_FAILS - fails}`,
  );
}

const pinBody = z.object({ pin: z.string().regex(/^\d{6}$/) });

meRouter.post("/pin/verify", async (req, res) => {
  const parsed = pinBody.safeParse(req.body);
  if (!parsed.success)
    return res.status(400).json({ error: "PIN harus 6 digit angka" });
  try {
    await checkPin(req.userId!, parsed.data.pin);
  } catch (e) {
    return fail(res, e);
  }
  res.json({ ok: true });
});

meRouter.post("/pin/disable", async (req, res) => {
  const parsed = pinBody.safeParse(req.body);
  if (!parsed.success)
    return res.status(400).json({ error: "PIN harus 6 digit angka" });

  const userId = req.userId!;
  try {
    await checkPin(userId, parsed.data.pin);
  } catch (e) {
    return fail(res, e);
  }

  await prisma.$transaction([
    prisma.userSecurity.delete({ where: { userId } }),
    prisma.pinResetToken.updateMany({
      where: { userId, usedAt: null },
      data: { usedAt: new Date() },
    }),
  ]);
  res.json({ ok: true });
});

async function checkPassword(userId: string, password: string) {
  const u = await prisma.user.findUnique({
    where: { id: userId },
    select: { passwordHash: true },
  });
  if (!u?.passwordHash)
    throw new HttpError(
      400,
      "Akun ini masuk lewat Google/Facebook dan belum punya password",
    );
  if (!(await bcrypt.compare(password, u.passwordHash)))
    throw new HttpError(401, "Password salah");
}

const PIN_CODE_RESEND_MS = 60_000;
const PIN_CODE_WINDOW_MS = 15 * 60_000;
const PIN_CODE_MAX_FAILS = 5;
const PIN_CODE_MAX_SENDS = 5;

const hashPinCode = (userId: string, code: string) =>
  crypto
    .createHmac("sha256", process.env.JWT_SECRET!)
    .update(`pinreset:${userId}:${code}`)
    .digest("hex");

meRouter.post("/verify-password", async (req, res) => {
  const parsed = z
    .object({ password: z.string().min(1).max(72) })
    .safeParse(req.body);
  if (!parsed.success)
    return res.status(400).json({ error: "Data tidak valid" });
  try {
    await checkPassword(req.userId!, parsed.data.password);
  } catch (e) {
    return fail(res, e);
  }
  res.json({ ok: true });
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Masukkan password saat ini").max(72),
  newPassword: z
    .string()
    .min(8, "Password minimal 8 karakter")
    .max(72, "Password maksimal 72 karakter"),
});

meRouter.post("/password", async (req, res) => {
  const parsed = changePasswordSchema.safeParse(req.body);
  if (!parsed.success)
    return res
      .status(400)
      .json({ error: parsed.error.issues[0]?.message ?? "Data tidak valid" });

  const userId = req.userId!;
  const { currentPassword, newPassword } = parsed.data;

  if (currentPassword === newPassword)
    return res
      .status(400)
      .json({ error: "Password baru harus berbeda dari password saat ini" });

  const u = await prisma.user.findUnique({
    where: { id: userId },
    select: { passwordHash: true },
  });
  if (!u?.passwordHash)
    return res.status(400).json({ error: "Akun ini belum punya password" });

  // 400 (bukan 401) supaya klien tidak mengira sesi habis
  if (!(await bcrypt.compare(currentPassword, u.passwordHash)))
    return res.status(400).json({ error: "Password saat ini salah" });

  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: await bcrypt.hash(newPassword, 12) },
  });
  res.json({ ok: true });
});

const deleteAccountSchema = z
  .object({
    password: z.string().min(1).max(72).optional(),
    idToken: z.string().min(1).optional(),
  })
  .refine((d) => d.password || d.idToken, "Data tidak valid");

// Hapus akun: butuh password (atau token Google baru untuk akun tanpa password)
meRouter.post("/delete", async (req, res) => {
  const parsed = deleteAccountSchema.safeParse(req.body);
  if (!parsed.success)
    return res.status(400).json({ error: "Data tidak valid" });

  const userId = req.userId!;
  const failKey = `del:fail:${userId}`;
  if (count(failKey) >= 5)
    return res
      .status(429)
      .json({ error: "Terlalu banyak percobaan. Coba lagi nanti." });

  const u = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
    select: { passwordHash: true, googleId: true },
  });
  if (!u) return res.status(404).json({ error: "Akun tidak ditemukan" });

  let ok = false;
  if (u.passwordHash) {
    ok =
      !!parsed.data.password &&
      (await bcrypt.compare(parsed.data.password, u.passwordHash));
  } else if (u.googleId && parsed.data.idToken) {
    try {
      const ticket = await googleClient.verifyIdToken({
        idToken: parsed.data.idToken,
        audience: process.env.GOOGLE_WEB_CLIENT_ID!,
      });
      ok = ticket.getPayload()?.sub === u.googleId;
    } catch {
      ok = false;
    }
  }
  if (!ok) {
    bump(failKey, 15 * 60_000);
    return res.status(400).json({
      error: u.passwordHash ? "Password salah" : "Verifikasi Google gagal",
    });
  }

  await prisma.$transaction(async (tx) => {
    const now = new Date();

    const owned = await tx.spaceMember.findMany({
      where: { userId, role: "OWNER" },
      select: { spaceId: true },
    });
    for (const { spaceId } of owned) {
      const others = await tx.spaceMember.findMany({
        where: { spaceId, userId: { not: userId }, leftAt: null },
        orderBy: { joinedAt: "asc" },
        select: { id: true, role: true },
      });
      if (others.length === 0) {
        await tx.space.update({
          where: { id: spaceId },
          data: { archivedAt: now },
        });
      } else {
        const heir =
          others.find((m) => m.role === "ADMIN") ??
          others.find((m) => m.role === "MEMBER") ??
          others[0];
        await tx.spaceMember.update({
          where: { id: heir.id },
          data: { role: "OWNER" },
        });
      }
    }

    await tx.streakDay.deleteMany({ where: { userId } });
    await tx.spaceMember.deleteMany({ where: { userId } });
    await tx.invitation.updateMany({
      where: {
        status: "PENDING",
        OR: [{ inviterId: userId }, { inviteeId: userId }],
      },
      data: { status: "CANCELLED", respondedAt: now },
    });
    await tx.settlement.updateMany({
      where: {
        status: "PENDING",
        OR: [{ fromUserId: userId }, { toUserId: userId }],
      },
      data: { status: "REJECTED" },
    });

    await tx.session.deleteMany({ where: { userId } });
    await tx.pushToken.deleteMany({ where: { userId } });
    await tx.passwordResetToken.deleteMany({ where: { userId } });
    await tx.pinResetToken.deleteMany({ where: { userId } });
    await tx.userSecurity.deleteMany({ where: { userId } });
    await tx.notification.deleteMany({ where: { userId } });
    await tx.usernameHistory.deleteMany({ where: { userId } });
    await tx.userBlock.deleteMany({
      where: { OR: [{ blockerId: userId }, { blockedId: userId }] },
    });

    await tx.userProfile.updateMany({
      where: { userId },
      data: {
        fullName: null,
        displayName: null,
        avatarUrl: null,
        avatarKey: null,
        gender: null,
        bio: null,
        phone: null,
        birthDate: null,
        occupation: null,
        monthlyIncome: null,
        searchableByUsername: false,
      },
    });

    await tx.user.update({
      where: { id: userId },
      data: {
        status: "DELETED",
        deletedAt: now,
        email: `deleted_${userId}@deleted.invalid`,
        username: `deleted_${crypto.randomBytes(4).toString("hex")}`,
        passwordHash: null,
        googleId: null,
        emailVerified: null,
      },
    });
  });

  res.status(204).end();
});

meRouter.get("/preferences", async (req, res) => {
  const p = await prisma.userProfile.findUnique({
    where: { userId: req.userId! },
    select: { hideBalances: true },
  });
  res.json({ hideBalances: p?.hideBalances ?? false });
});

meRouter.patch("/preferences", async (req, res) => {
  const parsed = z.object({ hideBalances: z.boolean() }).safeParse(req.body);
  if (!parsed.success)
    return res.status(400).json({ error: "Data tidak valid" });

  const userId = req.userId!;
  const { hideBalances } = parsed.data;
  await prisma.userProfile.upsert({
    where: { userId },
    update: { hideBalances },
    create: { userId, hideBalances },
  });
  res.json({ hideBalances });
});

meRouter.get("/progress", async (req, res) => {
  const lang = normalizeLang(req.headers["accept-language"]);
  res.json(await getProgressSummary(req.userId!, lang));
});

meRouter.get("/quests", async (req, res) => {
  const lang = normalizeLang(req.headers["accept-language"]);
  res.json(await getQuestStatus(req.userId!, new Date(), lang));
});

meRouter.get("/exp-history", async (req, res) => {
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 30));
  res.json(await getExpHistory(req.userId!, limit));
});

meRouter.get("/streak", async (req, res) => {
  const parsed = z
    .object({
      month: z
        .string()
        .regex(/^\d{4}-\d{2}$/)
        .optional(),
    })
    .safeParse(req.query);
  if (!parsed.success)
    return res.status(400).json({ error: "Parameter tidak valid" });
  res.json(await getStreak(req.userId!, parsed.data.month));
});

meRouter.post("/streak/no-spend", async (req, res) => {
  const userId = req.userId!;
  if (await spentToday(userId))
    return res.status(409).json({ error: "Hari ini sudah ada pengeluaran" });
  await recordStreak(userId, "NO_SPEND");
  res.json(await getStreak(userId));
});
