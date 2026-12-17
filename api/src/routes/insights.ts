import { Router } from "express";
import { z } from "zod";
import { requireMember } from "../lib/access";
import { generateInsight, getCurrentInsight } from "../services/aiInsights";

export const insightsRouter = Router({ mergeParams: true });

const bodySchema = z.object({ lang: z.enum(["id", "en"]).default("id") });
const langSchema = z.enum(["id", "en"]).default("id");

insightsRouter.get("/", requireMember(), async (req, res) => {
  const me = req.membership!;
  const lang = langSchema.parse(req.query.lang);
  res.json(await getCurrentInsight(me.userId, me.spaceId, lang));
});

insightsRouter.post("/generate", requireMember(), async (req, res) => {
  const me = req.membership!;
  const { lang } = bodySchema.parse(req.body ?? {});
  res.json(
    await generateInsight(me.userId, me.spaceId, me.space.currency, lang),
  );
});
