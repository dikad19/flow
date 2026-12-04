import { Router } from "express";
import { z } from "zod";
import { requireMember } from "../lib/access";
import {
  addPayment,
  createDebt,
  deleteDebt,
  deletePayment,
  listDebts,
  listPayments,
  updateDebt,
} from "../services/debts";

export const debtsRouter = Router({ mergeParams: true });

const money = z.number().int().positive().max(1e13);

const createSchema = z.object({
  type: z.enum(["DEBT", "RECEIVABLE"]),
  counterpartyName: z.string().trim().min(1).max(80),
  principal: money,
  remaining: z.number().int().min(0).max(1e13).optional(),
  interestRatePct: z.number().min(0).max(100).nullable().optional(),
  installmentAmount: money.nullable().optional(),
  installmentCount: z.number().int().min(1).max(600).nullable().optional(),
  startDate: z.coerce.date().optional(),
  dueDate: z.coerce.date().nullable().optional(),
  priority: z.number().int().min(1).max(5).default(3),
  note: z.string().trim().max(300).optional(),
});

const updateSchema = z
  .object({
    counterpartyName: z.string().trim().min(1).max(80).optional(),
    interestRatePct: z.number().min(0).max(100).nullable().optional(),
    installmentAmount: money.nullable().optional(),
    installmentCount: z.number().int().min(1).max(600).nullable().optional(),
    dueDate: z.coerce.date().nullable().optional(),
    priority: z.number().int().min(1).max(5).optional(),
    note: z.string().trim().max(300).nullable().optional(),
    status: z.enum(["ACTIVE", "FORGIVEN"]).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, {
    message: "Tidak ada data yang diubah",
  });

const paymentSchema = z.object({
  walletId: z.string().min(1),
  amount: money,
  interestPart: z.number().int().min(0).max(1e13).default(0),
  date: z.coerce.date().optional(),
  note: z.string().trim().max(200).optional(),
});

debtsRouter.get("/", requireMember(), async (req, res) => {
  res.json(await listDebts(req.membership!.spaceId));
});

debtsRouter.post("/", requireMember("MEMBER"), async (req, res) => {
  const input = createSchema.parse(req.body);
  res.status(201).json(await createDebt(req.membership!, input));
});

debtsRouter.patch("/:debtId", requireMember("MEMBER"), async (req, res) => {
  const input = updateSchema.parse(req.body);
  await updateDebt(req.membership!, String(req.params.debtId), input);
  res.status(204).end();
});

debtsRouter.delete("/:debtId", requireMember("MEMBER"), async (req, res) => {
  await deleteDebt(req.membership!, String(req.params.debtId));
  res.status(204).end();
});

debtsRouter.get("/:debtId/payments", requireMember(), async (req, res) => {
  res.json(
    await listPayments(req.membership!.spaceId, String(req.params.debtId)),
  );
});

debtsRouter.post(
  "/:debtId/payments",
  requireMember("MEMBER"),
  async (req, res) => {
    const input = paymentSchema.parse(req.body);
    const debt = await addPayment(
      req.membership!,
      String(req.params.debtId),
      input,
    );
    res.status(201).json(debt);
  },
);

debtsRouter.delete(
  "/:debtId/payments/:paymentId",
  requireMember("MEMBER"),
  async (req, res) => {
    await deletePayment(
      req.membership!,
      String(req.params.debtId),
      String(req.params.paymentId),
    );
    res.status(204).end();
  },
);
