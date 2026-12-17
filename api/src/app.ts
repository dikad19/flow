import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { ZodError } from "zod";
import { ApiError } from "./lib/errors";
import { requireAuth } from "./middleware/auth";
import { authRouter } from "./routes/auth";
import { spacesRouter } from "./routes/spaces";
import {
  myInvitationsRouter,
  spaceInvitationsRouter,
} from "./routes/invitations";
import { walletsRouter, categoriesRouter } from "./routes/wallets";
import { transactionsRouter } from "./routes/transactions";
import { dashboardRouter } from "./routes/dashboard";
import { billsRouter } from "./routes/bills";
import { meRouter } from "./routes/me";
import { budgetsRouter } from "./routes/budgets";
import { goalsRouter } from "./routes/goals";
import { debtsRouter } from "./routes/debts";
import { notificationsRouter } from "./routes/notifications";
import { internalRouter } from "./routes/internal";
import { settlementsRouter } from "./routes/settlements";
import { leaderboardRouter } from "./routes/leaderboard";
import { usersRouter } from "./routes/users";
import { transactionsIORouter } from "./routes/transactionsIO";
import receiptsRouter from "./routes/receipts";
import { wishlistRouter } from "./routes/wishlist";
import { challengesRouter } from "./routes/challenges";
import { insightsRouter } from "./routes/insights";

export const app = express();
app.set("trust proxy", 1);

app.use(helmet());

const allowed = process.env.CORS_ORIGINS?.split(",")
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: allowed?.length ? allowed : true, // kosong = izinkan semua
  }),
);

const importLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Terlalu banyak impor. Coba lagi nanti." },
});
app.use(
  "/spaces/:spaceId/transactions/import",
  requireAuth,
  importLimiter,
  express.json({ limit: "4mb" }),
);

// Scan struk: body berisi gambar base64, jadi limit lebih besar.
// Harus SEBELUM parser global agar tidak kena limit 100kb.
app.use("/receipts", requireAuth, express.json({ limit: "8mb" }));

app.use(express.json({ limit: "100kb" }));
app.get("/health", (_req, res) => res.json({ status: "ok" }));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Terlalu banyak percobaan. Coba lagi nanti." },
});

app.use("/auth", authLimiter, authRouter);
app.use("/spaces/:spaceId/budgets", requireAuth, budgetsRouter);
app.use("/spaces/:spaceId/goals", requireAuth, goalsRouter);
app.use("/spaces/:spaceId/debts", requireAuth, debtsRouter);
app.use("/spaces/:spaceId/invitations", requireAuth, spaceInvitationsRouter);
app.use("/spaces/:spaceId/wallets", requireAuth, walletsRouter);
app.use("/spaces/:spaceId/categories", requireAuth, categoriesRouter);
app.use("/spaces/:spaceId/transactions", requireAuth, transactionsIORouter);
app.use("/spaces/:spaceId/transactions", requireAuth, transactionsRouter);
app.use("/spaces/:spaceId/dashboard", requireAuth, dashboardRouter);
app.use("/spaces/:spaceId/bills", requireAuth, billsRouter);
app.use("/spaces/:spaceId/settlements", requireAuth, settlementsRouter);
app.use("/spaces/:spaceId/leaderboard", requireAuth, leaderboardRouter);
app.use("/spaces/:spaceId/wishlist", requireAuth, wishlistRouter);
app.use("/spaces", requireAuth, spacesRouter);
app.use("/users", requireAuth, usersRouter);
app.use("/invitations", requireAuth, myInvitationsRouter);
app.use("/me", requireAuth, meRouter);
app.use("/internal", internalRouter);
app.use("/notifications", requireAuth, notificationsRouter);
app.use("/receipts", receiptsRouter);
app.use("/spaces/:spaceId/insights", requireAuth, insightsRouter);
app.use("/spaces/:spaceId/challenges", requireAuth, challengesRouter);
app.use((_req, res) => {
  res.status(404).json({ error: "Rute tidak ditemukan" });
});

// error handler tetap di paling bawah
app.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    next: express.NextFunction,
  ) => {
    if (res.headersSent) return next(err);

    if (err instanceof ApiError) {
      return res
        .status(err.status)
        .json({ error: err.message, details: err.details });
    }
    if (err instanceof ZodError) {
      return res
        .status(400)
        .json({ error: "Data tidak valid", details: err.issues });
    }
    // JSON rusak dari client (dilempar express.json)
    if ((err as { type?: string })?.type === "entity.parse.failed") {
      return res.status(400).json({ error: "Format JSON tidak valid" });
    }
    // Body melebihi limit parser
    if ((err as { type?: string })?.type === "entity.too.large") {
      return res.status(413).json({ error: "Data terlalu besar." });
    }

    console.error(err);
    res.status(500).json({ error: "Terjadi kesalahan server" });
  },
);
