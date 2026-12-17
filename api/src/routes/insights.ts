import { Router } from "express";
import { z } from "zod";
import { requireMember } from "../lib/access";
import { generateInsight, getCurrentInsight } from "../services/aiInsights";

export const insightsRouter = Router({ mergeParams: true });

insightsRouter.get("/", requireMember(), async (req, res) => {
  const me = req.membership!;
  res.json(await getCurrentInsight(me.userId, me.spaceId));
});

insightsRouter.post("/generate", requireMember(), async (req, res) => {
  const me = req.membership!;
  res.json(await generateInsight(me.userId, me.spaceId, me.space.currency));
});
