import crypto from "node:crypto";
import { Router, Request } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { requireAuth } from "../middleware/auth";
import { DEFAULT_CATEGORIES } from "../lib/defaultCategories";
import { OAuth2Client } from "google-auth-library";
import { passwordResetRouter } from "./passwordReset";
import {
  ipLimited,
  isValidCode,
  sendVerification,
  verifyBlocked,
  verifyCleared,
  verifyFailed,
} from "../lib/emailVerification";
import { generateUsername } from "../lib/username";

export const authRouter = Router();
authRouter.use(passwordResetRouter);
const REFRESH_TTL_DAYS = 30;
const DUMMY_HASH = bcrypt.hashSync("password-palsu-untuk-timing", 12);
const googleClient = new OAuth2Client();
const googleSchema = z.object({ idToken: z.string().min(1) });

const genderSchema = z.enum(["MALE", "FEMALE"]);

const registerSchema = z.object({
  email: z.email().transform((s) => s.trim().toLowerCase()),
  name: z.string().trim().min(1).max(100),
  password: z.string().min(8).max(72),
});

const loginSchema = z.object({
  email: z.email().transform((s) => s.trim().toLowerCase()),
  password: z.string().min(1),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(1),
});

const verifySchema = z.object({
  email: z.email().transform((s) => s.trim().toLowerCase()),
  code: z.string().regex(/^\d{6}$/),
});

const resendSchema = z.object({
  email: z.email().transform((s) => s.trim().toLowerCase()),
});

const sha256 = (value: string) =>
  crypto.createHash("sha256").update(value).digest("hex");

const isUniqueViolation = (e: unknown) =>
  (e as { code?: string })?.code === "P2002";

function signAccessToken(userId: string) {
  return jwt.sign({ sub: userId }, process.env.JWT_SECRET!, {
    algorithm: "HS256",
    expiresIn: "15m",
  });
}

async function createUserWithDefaults(data: {
  email: string;
  name: string;
  gender?: "MALE" | "FEMALE";
  passwordHash?: string;
  googleId?: string;
  emailVerified?: Date;
}) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await prisma.$transaction(async (tx) => {
        const username = await generateUsername(tx, data.email);

        const u = await tx.user.create({
          data: {
            email: data.email,
            passwordHash: data.passwordHash,
            googleId: data.googleId,
            emailVerified: data.emailVerified,
            username,
            profile: {
              create: {
                fullName: data.name,
                displayName: data.name,
                ...(data.gender && { gender: data.gender }),
              },
            },
          },
        });

        const space = await tx.space.create({
          data: {
            name: "Pribadi",
            type: "PERSONAL",
            createdById: u.id,
            members: { create: { userId: u.id, role: "OWNER" } },
          },
        });

        await tx.category.createMany({
          data: DEFAULT_CATEGORIES.map((c, i) => ({
            spaceId: space.id,
            name: c.name,
            type: c.type,
            icon: c.icon,
            isEssential: c.isEssential,
            sortOrder: i,
          })),
        });

        return u;
      });
    } catch (e) {
      const emailTaken = await prisma.user.findUnique({
        where: { email: data.email },
        select: { id: true },
      });
      if (isUniqueViolation(e) && !emailTaken && attempt < 4) continue;
      throw e;
    }
  }
}

async function issueTokens(userId: string, req: Request) {
  const refreshToken = crypto.randomBytes(32).toString("base64url");
  await prisma.session.create({
    data: {
      userId,
      tokenHash: sha256(refreshToken),
      expiresAt: new Date(Date.now() + REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000),
      ipAddress: req.ip,
      userAgent: req.get("user-agent") ?? null,
    },
  });
  return { token: signAccessToken(userId), refreshToken };
}

authRouter.post("/register", async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res
      .status(400)
      .json({ error: "Data tidak valid", details: parsed.error.issues });
  }
  const { email, name, password } = parsed.data;

  // Setiap register mengirim email, jadi dibatasi per IP
  if (ipLimited("register", req.ip, 10)) {
    return res
      .status(429)
      .json({ error: "Terlalu banyak percobaan. Coba lagi nanti." });
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (
    existing &&
    (existing.emailVerified ||
      existing.deletedAt ||
      existing.status !== "ACTIVE")
  ) {
    return res.status(409).json({ error: "Email sudah terdaftar" });
  }

  const passwordHash = await bcrypt.hash(password, 12);

  let user;
  if (existing) {
    // Akun lama belum terverifikasi (pendaftaran yang tidak diselesaikan):
    // perbarui data dan kirim ulang kode, supaya email tidak "terkunci".
    user = await prisma.user.update({
      where: { id: existing.id },
      data: { passwordHash },
    });
    await prisma.userProfile.updateMany({
      where: { userId: existing.id },
      data: { fullName: name, displayName: name },
    });
  } else {
    try {
      user = await createUserWithDefaults({ email, name, passwordHash });
    } catch (e) {
      if (isUniqueViolation(e))
        return res.status(409).json({ error: "Email sudah terdaftar" });
      throw e;
    }
  }

  await sendVerification(user.id, user.email);

  // Belum ada token: user harus verifikasi email dulu
  res.status(201).json({ email: user.email, verificationRequired: true });
});

authRouter.post("/verify-email", async (req, res) => {
  const parsed = verifySchema.safeParse(req.body);
  if (!parsed.success)
    return res.status(400).json({ error: "Data tidak valid" });
  const { email, code } = parsed.data;

  if (verifyBlocked(email) || ipLimited("verify", req.ip, 30)) {
    return res
      .status(429)
      .json({ error: "Terlalu banyak percobaan. Coba lagi nanti." });
  }

  const user = await prisma.user.findFirst({
    where: { email, deletedAt: null, status: "ACTIVE" },
    include: { profile: true },
  });

  // Akun yang sudah terverifikasi tidak boleh login lewat kode (anti brute force)
  if (!user || user.emailVerified || !isValidCode(user.id, code)) {
    verifyFailed(email);
    return res.status(400).json({ error: "Kode salah atau sudah kedaluwarsa" });
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { emailVerified: new Date(), lastLoginAt: new Date() },
  });
  verifyCleared(email);

  const tokens = await issueTokens(user.id, req);
  res.json({
    ...tokens,
    user: {
      id: user.id,
      email: user.email,
      username: user.username,
      name: user.profile?.displayName ?? null,
    },
  });
});

authRouter.post("/resend-verification", async (req, res) => {
  const parsed = resendSchema.safeParse(req.body);
  if (!parsed.success)
    return res.status(400).json({ error: "Email tidak valid" });

  if (ipLimited("resend", req.ip, 20)) {
    return res
      .status(429)
      .json({ error: "Terlalu banyak permintaan. Coba lagi nanti." });
  }

  const user = await prisma.user.findFirst({
    where: {
      email: parsed.data.email,
      deletedAt: null,
      status: "ACTIVE",
      emailVerified: null,
    },
    select: { id: true, email: true },
  });

  // Respons selalu sama supaya email tidak bisa ditebak
  if (user) await sendVerification(user.id, user.email);
  res.status(204).end();
});

authRouter.post("/google", async (req, res) => {
  const parsed = googleSchema.safeParse(req.body);
  if (!parsed.success)
    return res.status(400).json({ error: "Data tidak valid" });

  let payload;
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: parsed.data.idToken,
      audience: process.env.GOOGLE_WEB_CLIENT_ID!,
    });
    payload = ticket.getPayload();
  } catch {
    return res.status(401).json({ error: "Token Google tidak valid" });
  }

  if (!payload?.sub || !payload.email || !payload.email_verified) {
    return res.status(401).json({ error: "Akun Google tidak valid" });
  }

  const googleId = payload.sub;
  const email = payload.email.trim().toLowerCase();
  const name = (payload.name ?? email.split("@")[0]).trim().slice(0, 100);

  let user = await prisma.user.findUnique({ where: { googleId } });

  if (!user) {
    const byEmail = await prisma.user.findUnique({ where: { email } });
    if (byEmail) {
      // email sudah terdaftar -> hubungkan akun (email Google sudah terverifikasi)
      user = await prisma.user.update({
        where: { id: byEmail.id },
        data: { googleId, emailVerified: byEmail.emailVerified ?? new Date() },
      });
    } else {
      try {
        user = await createUserWithDefaults({
          email,
          name,
          googleId,
          emailVerified: new Date(),
        });
      } catch (e) {
        if (isUniqueViolation(e))
          return res.status(409).json({ error: "Email sudah terdaftar" });
        throw e;
      }
    }
  }

  if (user.status !== "ACTIVE" || user.deletedAt) {
    return res.status(401).json({ error: "Akun tidak aktif" });
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  const profile = await prisma.userProfile.findUnique({
    where: { userId: user.id },
    select: { displayName: true },
  });

  const tokens = await issueTokens(user.id, req);
  res.json({
    ...tokens,
    user: {
      id: user.id,
      email: user.email,
      username: user.username,
      name: profile?.displayName ?? null,
    },
  });
});

authRouter.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success)
    return res.status(400).json({ error: "Data tidak valid" });
  const { email, password } = parsed.data;

  const user = await prisma.user.findFirst({
    where: { email, deletedAt: null },
    include: { profile: true },
  });

  const match = await bcrypt.compare(
    password,
    user?.passwordHash ?? DUMMY_HASH,
  );
  if (!user || !user.passwordHash || user.status !== "ACTIVE" || !match) {
    return res.status(401).json({ error: "Email atau password salah" });
  }

  // Password benar tapi email belum diverifikasi: kirim kode baru, app
  // mengarahkan user ke layar verifikasi (status 403).
  if (!user.emailVerified) {
    await sendVerification(user.id, user.email);
    return res.status(403).json({
      error: "Email belum diverifikasi",
      code: "EMAIL_NOT_VERIFIED",
    });
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  const tokens = await issueTokens(user.id, req);
  res.json({
    ...tokens,
    user: {
      id: user.id,
      email: user.email,
      username: user.username,
      name: user.profile?.displayName ?? null,
    },
  });
});

authRouter.post("/refresh", async (req, res) => {
  const parsed = refreshSchema.safeParse(req.body);
  if (!parsed.success)
    return res.status(400).json({ error: "Data tidak valid" });

  const session = await prisma.session.findUnique({
    where: { tokenHash: sha256(parsed.data.refreshToken) },
    include: { user: true },
  });

  const valid =
    session &&
    !session.revokedAt &&
    session.expiresAt > new Date() &&
    session.user.status === "ACTIVE" &&
    !session.user.deletedAt;
  if (!valid)
    return res.status(401).json({ error: "Refresh token tidak valid" });

  await prisma.session.update({
    where: { id: session.id },
    data: { revokedAt: new Date() },
  });

  const tokens = await issueTokens(session.userId, req);
  res.json(tokens);
});

authRouter.post("/logout", async (req, res) => {
  const parsed = refreshSchema.safeParse(req.body);
  if (parsed.success) {
    await prisma.session.updateMany({
      where: { tokenHash: sha256(parsed.data.refreshToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
  res.status(204).end();
});

authRouter.get("/me", requireAuth, async (req, res) => {
  const user = await prisma.user.findFirst({
    where: { id: req.userId, deletedAt: null },
    select: {
      id: true,
      email: true,
      username: true,
      passwordHash: true,
      profile: {
        select: {
          displayName: true,
          avatarUrl: true,
          avatarKey: true,
          gender: true,
          onboardingDone: true,
        },
      },
      security: { select: { userId: true } },
    },
  });
  if (!user) return res.status(404).json({ error: "User tidak ditemukan" });
  res.json({
    id: user.id,
    email: user.email,
    username: user.username,
    gender: user.profile?.gender ?? null,
    name: user.profile?.displayName ?? null,
    avatarUrl: user.profile?.avatarUrl ?? null,
    hasPassword: !!user.passwordHash,
    avatarKey: user.profile?.avatarKey ?? null,
    onboardingDone: user.profile?.onboardingDone ?? false,
    hasPin: !!user.security,
  });
});
