import { Router } from "express";
import { z } from "zod";
import { requireMember } from "../lib/access";
import {
  addContribution,
  createGoal,
  deleteContribution,
  deleteGoal,
  listContributions,
  listGoals,
  updateGoal,
} from "../services/goals";

export const goalsRouter = Router({ mergeParams: true });

const money = z.number().int().positive().max(1e13);

const createSchema = z.object({
  name: z.string().trim().min(1).max(60),
  emoji: z.string().trim().max(8).nullable().optional(),
  targetAmount: money,
  targetDate: z.coerce.date().nullable().optional(),
  priority: z.number().int().min(1).max(5).default(3),
  isEmergencyFund: z.boolean().default(false),
  monthsOfExpenses: z.number().int().min(1).max(60).nullable().optional(),
});

const updateSchema = z
  .object({
    name: z.string().trim().min(1).max(60).optional(),
    emoji: z.string().trim().max(8).nullable().optional(),
    targetAmount: money.optional(),
    targetDate: z.coerce.date().nullable().optional(),
    status: z.enum(["ACTIVE", "PAUSED", "CANCELLED"]).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, {
    message: "Tidak ada data yang diubah",
  });

const contributionSchema = z.object({
  amount: money,
  note: z.string().trim().max(200).optional(),
  date: z.coerce.date().optional(),
});

goalsRouter.get("/", requireMember(), async (req, res) => {
  res.json(await listGoals(req.membership!.spaceId));
});

goalsRouter.post("/", requireMember("ADMIN"), async (req, res) => {
  const input = createSchema.parse(req.body);
  res.status(201).json(await createGoal(req.membership!.spaceId, input));
});

goalsRouter.patch("/:goalId", requireMember("ADMIN"), async (req, res) => {
  const input = updateSchema.parse(req.body);
  await updateGoal(req.membership!.spaceId, String(req.params.goalId), input);
  res.status(204).end();
});

goalsRouter.delete("/:goalId", requireMember("ADMIN"), async (req, res) => {
  await deleteGoal(req.membership!.spaceId, String(req.params.goalId));
  res.status(204).end();
});

goalsRouter.get("/:goalId/contributions", requireMember(), async (req, res) => {
  res.json(
    await listContributions(req.membership!.spaceId, String(req.params.goalId)),
  );
});

goalsRouter.post(
  "/:goalId/contributions",
  requireMember("MEMBER"),
  async (req, res) => {
    const input = contributionSchema.parse(req.body);
    const goal = await addContribution(
      req.membership!,
      String(req.params.goalId),
      input,
    );
    res.status(201).json(goal);
  },
);

goalsRouter.delete(
  "/:goalId/contributions/:contributionId",
  requireMember("MEMBER"),
  async (req, res) => {
    await deleteContribution(
      req.membership!,
      String(req.params.goalId),
      String(req.params.contributionId),
    );
    res.status(204).end();
  },
);
