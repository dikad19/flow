import { Router } from "express";
import { z } from "zod";
import { requireMember } from "../lib/access";
import {
  createBudget,
  deleteBudget,
  listBudgets,
  updateBudget,
} from "../services/budgets";

export const budgetsRouter = Router({ mergeParams: true });

const amount = z.number().int().positive().max(1e13);
const threshold = z.number().int().min(1).max(100);

const createSchema = z
  .object({
    categoryId: z.string().min(1).nullable().optional(),
    name: z.string().trim().min(1).max(60).optional(),
    amount,
    period: z.enum(["WEEKLY", "MONTHLY", "YEARLY"]).default("MONTHLY"),
    alertThreshold: threshold.default(80),
    nonEssentialOnly: z.boolean().default(false),
  })
  .refine((v) => !(v.nonEssentialOnly && v.categoryId), {
    message: "Anggaran non-esensial tidak memakai kategori",
    path: ["categoryId"],
  });

const updateSchema = z
  .object({
    name: z.string().trim().min(1).max(60).optional(),
    amount: amount.optional(),
    alertThreshold: threshold.optional(),
  })
  .refine((v) => Object.keys(v).length > 0, {
    message: "Tidak ada data yang diubah",
  });

budgetsRouter.get("/", requireMember(), async (req, res) => {
  const me = req.membership!;
  res.json(await listBudgets(me.spaceId, me.userId));
});

budgetsRouter.post("/", requireMember("ADMIN"), async (req, res) => {
  const input = createSchema.parse(req.body);
  const created = await createBudget(req.membership!.spaceId, input);
  res.status(201).json(created);
});

budgetsRouter.patch("/:budgetId", requireMember("ADMIN"), async (req, res) => {
  const input = updateSchema.parse(req.body);
  await updateBudget(
    req.membership!.spaceId,
    String(req.params.budgetId),
    input,
  );
  res.status(204).end();
});

budgetsRouter.delete("/:budgetId", requireMember("ADMIN"), async (req, res) => {
  await deleteBudget(req.membership!.spaceId, String(req.params.budgetId));
  res.status(204).end();
});
