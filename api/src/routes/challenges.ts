import { Router } from "express";
import { z } from "zod";
import { requireMember } from "../lib/access";
import {
  cancelChallenge,
  listChallenges,
  startChallenge,
} from "../services/challenges";

export const challengesRouter = Router({ mergeParams: true });

const startSchema = z.object({
  durationDays: z.union([z.literal(7), z.literal(14), z.literal(30)]),
});

challengesRouter.get("/", requireMember(), async (req, res) => {
  const me = req.membership!;
  res.json(await listChallenges(me.userId, me.spaceId));
});

challengesRouter.post("/", requireMember("MEMBER"), async (req, res) => {
  const me = req.membership!;
  const { durationDays } = startSchema.parse(req.body);
  res
    .status(201)
    .json(await startChallenge(me.userId, me.spaceId, durationDays));
});

challengesRouter.post(
  "/:id/cancel",
  requireMember("MEMBER"),
  async (req, res) => {
    const me = req.membership!;
    await cancelChallenge(me.userId, me.spaceId, String(req.params.id));
    res.status(204).end();
  },
);
