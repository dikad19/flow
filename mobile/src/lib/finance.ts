import { api } from "./api";

export type TxType = "INCOME" | "EXPENSE" | "TRANSFER";
export type WalletType =
  | "CASH"
  | "BANK"
  | "EWALLET"
  | "CREDIT_CARD"
  | "PAYLATER"
  | "SAVINGS"
  | "INVESTMENT"
  | "OTHER";

export const WALLET_TYPE_LABEL: Record<WalletType, string> = {
  CASH: "Tunai",
  BANK: "Bank",
  EWALLET: "E-wallet",
  CREDIT_CARD: "Kartu kredit",
  PAYLATER: "PayLater",
  SAVINGS: "Tabungan",
  INVESTMENT: "Investasi",
  OTHER: "Lainnya",
};

export const TX_TYPE_LABEL: Record<TxType, string> = {
  EXPENSE: "Pengeluaran",
  INCOME: "Pemasukan",
  TRANSFER: "Transfer",
};

export type Wallet = {
  id: string;
  name: string;
  type: WalletType;
  institution: string | null;
  ownerId: string | null;
  includeInTotal: boolean;
  initialBalance: number;
  balance: number;
  // Opsional: tampil di detail dompet kalau API mengirimnya
  creditLimit?: number | null;
  billingDay?: number | null;
  dueDay?: number | null;
  accountLast4?: string | null;
};

export type Category = {
  id: string;
  name: string;
  type: "INCOME" | "EXPENSE";
  icon: string | null;
  color: string | null;
  isEssential: boolean;
};

export type BudgetPeriod = "WEEKLY" | "MONTHLY" | "YEARLY";
export type BudgetStatus = "OK" | "WARNING" | "OVER";

export const BUDGET_PERIOD_LABEL: Record<BudgetPeriod, string> = {
  WEEKLY: "Mingguan",
  MONTHLY: "Bulanan",
  YEARLY: "Tahunan",
};

export type CreateCategoryInput = {
  name: string;
  type: "INCOME" | "EXPENSE";
  icon?: string;
  color?: string;
  isEssential?: boolean;
};

export type UpdateCategoryInput = {
  name?: string;
  icon?: string | null;
  color?: string | null;
  isEssential?: boolean;
};

export type Budget = {
  id: string;
  name: string;
  period: BudgetPeriod;
  /** null = anggaran total (semua pengeluaran) */
  category: { id: string; name: string; icon: string | null } | null;
  amount: number;
  alertThreshold: number;
  spent: number;
  remaining: number;
  /** spent / amount; bisa lebih dari 1 kalau melebihi anggaran */
  ratio: number;
  status: BudgetStatus;
  periodStart: string;
  periodEnd: string;
};

export type CreateBudgetInput = {
  categoryId?: string | null;
  name?: string;
  amount: number;
  period: BudgetPeriod;
  alertThreshold: number;
};

export type UpdateBudgetInput = {
  name?: string;
  amount?: number;
  alertThreshold?: number;
};

export type GoalStatus = "ACTIVE" | "ACHIEVED" | "PAUSED" | "CANCELLED";

export type Goal = {
  id: string;
  name: string;
  emoji: string | null;
  targetAmount: number;
  currentAmount: number;
  remaining: number;
  /** currentAmount / targetAmount, maksimal 1 */
  ratio: number;
  targetDate: string | null;
  priority: number;
  status: GoalStatus;
  isEmergencyFund: boolean;
  achievedAt: string | null;
};

export type CreateGoalInput = {
  name: string;
  emoji?: string;
  targetAmount: number;
  priority?: number;
  isEmergencyFund?: boolean;
};

export type DebtType = "DEBT" | "RECEIVABLE";

export type DebtStatus = "ACTIVE" | "PAID" | "OVERDUE" | "FORGIVEN";

export const DEBT_TYPE_LABEL: Record<DebtType, string> = {
  DEBT: "Utang",
  RECEIVABLE: "Piutang",
};

export type Debt = {
  id: string;
  type: DebtType;
  createdById: string;
  counterpartyName: string;
  principal: number;
  remaining: number;
  paid: number;
  /** paid / principal, maksimal 1 */
  ratio: number;
  interestRatePct: number | null;
  installmentAmount: number | null;
  installmentCount: number | null;
  startDate: string;
  dueDate: string | null;
  status: DebtStatus;
  priority: number;
  note: string | null;
};

export type DebtList = {
  summary: { totalDebt: number; totalReceivable: number };
  items: Debt[];
};

export type CreateDebtInput = {
  type: DebtType;
  counterpartyName: string;
  principal: number;
  remaining?: number;
  dueDate?: string;
  note?: string;
};

export type PayDebtInput = {
  walletId: string;
  amount: number;
  interestPart?: number;
  note?: string;
};

export type Tx = {
  id: string;
  type: TxType;
  amount: number;
  fee: number;
  title: string;
  note: string | null;
  merchant: string | null;
  date: string;
  visibility: "SHARED" | "PRIVATE";
  isImpulse: boolean;
  mood: string | null;
  createdAt: string;
  wallet: { id: string; name: string };
  toWallet: { id: string; name: string } | null;
  category: {
    id: string;
    name: string;
    icon: string | null;
    type: string;
  } | null;
  createdBy: { id: string; username: string; name: string | null };
};

export type Dashboard = {
  range: { from: string; to: string };
  currency: string;
  totalBalance: number;
  income: number;
  expense: number;
  net: number;
  count: number;
  largestExpense: { amount: number; title: string } | null;
  byCategory: {
    categoryId: string | null;
    name: string;
    icon: string | null;
    amount: number;
    percent: number;
  }[];
  wallets: Wallet[];
  recent: Tx[];
};

export type SeriesPoint = { key: string; income: number; expense: number };

export type Series = { bucket: "day" | "month"; points: SeriesPoint[] };

export type TxPage = { items: Tx[]; nextCursor: string | null };

export type SplitInput = {
  mode: "EQUAL" | "CUSTOM";
  participants: { userId: string; amount?: number }[];
};

export type CreateTxInput = {
  type: TxType;
  amount: number;
  walletId: string;
  toWalletId?: string;
  categoryId?: string;
  fee?: number;
  title?: string;
  date?: string;
  visibility?: "SHARED" | "PRIVATE";
  split?: SplitInput;
};

export type CreateWalletInput = {
  name: string;
  type: WalletType;
  initialBalance: number;
  institution?: string;
};

export type Person = {
  id: string;
  username: string;
  name: string;
  avatarKey: string | null;
};

export type SettlementOverview = {
  youOwe: { user: Person; amount: number }[];
  owedToYou: { user: Person; amount: number }[];
  pending: {
    id: string;
    amount: number;
    direction: "IN" | "OUT";
    user: Person;
  }[];
};

function qs(params: Record<string, string | number | undefined | null>) {
  const parts = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`);
  return parts.length ? `?${parts.join("&")}` : "";
}

export const financeApi = {
  dashboard: (spaceId: string, from: Date, to: Date) =>
    api<Dashboard>(
      `/spaces/${spaceId}/dashboard${qs({ from: from.toISOString(), to: to.toISOString() })}`,
    ),

  series: (spaceId: string, from: Date, to: Date, bucket: "day" | "month") =>
    api<Series>(
      `/spaces/${spaceId}/dashboard/series${qs({
        from: from.toISOString(),
        to: to.toISOString(),
        bucket,
        tzOffset: new Date().getTimezoneOffset(),
      })}`,
    ),

  transactions: (
    spaceId: string,
    p: {
      from: Date;
      to: Date;
      type?: TxType;
      /** hanya transaksi yang menyentuh dompet ini (asal atau tujuan transfer) */
      walletId?: string;
      categoryId?: string;
      /** cari di judul, catatan, merchant, dan nama kategori */
      q?: string;
      cursor?: string | null;
      limit?: number;
    },
  ) =>
    api<TxPage>(
      `/spaces/${spaceId}/transactions${qs({
        from: p.from.toISOString(),
        to: p.to.toISOString(),
        type: p.type,
        walletId: p.walletId,
        categoryId: p.categoryId,
        q: p.q,
        cursor: p.cursor,
        limit: p.limit ?? 30,
      })}`,
    ),
  transaction: (spaceId: string, id: string) =>
    api<Tx>(`/spaces/${spaceId}/transactions/${id}`),
  createTransaction: (spaceId: string, body: CreateTxInput) =>
    api<Tx>(`/spaces/${spaceId}/transactions`, { method: "POST", body }),
  deleteTransaction: (spaceId: string, id: string) =>
    api(`/spaces/${spaceId}/transactions/${id}`, { method: "DELETE" }),

  wallets: (spaceId: string) => api<Wallet[]>(`/spaces/${spaceId}/wallets`),
  createWallet: (spaceId: string, body: CreateWalletInput) =>
    api<Wallet>(`/spaces/${spaceId}/wallets`, { method: "POST", body }),
  archiveWallet: (spaceId: string, id: string) =>
    api(`/spaces/${spaceId}/wallets/${id}`, { method: "DELETE" }),

  categories: (spaceId: string, type?: "INCOME" | "EXPENSE") =>
    api<Category[]>(`/spaces/${spaceId}/categories${qs({ type })}`),
  createCategory: (spaceId: string, body: CreateCategoryInput) =>
    api<Category>(`/spaces/${spaceId}/categories`, { method: "POST", body }),
  updateCategory: (spaceId: string, id: string, body: UpdateCategoryInput) =>
    api<Category>(`/spaces/${spaceId}/categories/${id}`, {
      method: "PATCH",
      body,
    }),
  archiveCategory: (spaceId: string, id: string) =>
    api(`/spaces/${spaceId}/categories/${id}`, { method: "DELETE" }),

  budgets: (spaceId: string) => api<Budget[]>(`/spaces/${spaceId}/budgets`),
  createBudget: (spaceId: string, body: CreateBudgetInput) =>
    api<{ id: string }>(`/spaces/${spaceId}/budgets`, {
      method: "POST",
      body,
    }),
  updateBudget: (spaceId: string, id: string, body: UpdateBudgetInput) =>
    api(`/spaces/${spaceId}/budgets/${id}`, { method: "PATCH", body }),
  deleteBudget: (spaceId: string, id: string) =>
    api(`/spaces/${spaceId}/budgets/${id}`, { method: "DELETE" }),

  goals: (spaceId: string) => api<Goal[]>(`/spaces/${spaceId}/goals`),
  createGoal: (spaceId: string, body: CreateGoalInput) =>
    api<{ id: string }>(`/spaces/${spaceId}/goals`, { method: "POST", body }),
  deleteGoal: (spaceId: string, id: string) =>
    api(`/spaces/${spaceId}/goals/${id}`, { method: "DELETE" }),
  contribute: (
    spaceId: string,
    id: string,
    body: { amount: number; note?: string },
  ) =>
    api<Goal>(`/spaces/${spaceId}/goals/${id}/contributions`, {
      method: "POST",
      body,
    }),

  debts: (spaceId: string) => api<DebtList>(`/spaces/${spaceId}/debts`),
  createDebt: (spaceId: string, body: CreateDebtInput) =>
    api<{ id: string }>(`/spaces/${spaceId}/debts`, { method: "POST", body }),
  deleteDebt: (spaceId: string, id: string) =>
    api(`/spaces/${spaceId}/debts/${id}`, { method: "DELETE" }),
  payDebt: (spaceId: string, id: string, body: PayDebtInput) =>
    api<Debt>(`/spaces/${spaceId}/debts/${id}/payments`, {
      method: "POST",
      body,
    }),
};

export const settlementsApi = {
  overview: (spaceId: string) =>
    api<SettlementOverview>(`/spaces/${spaceId}/settlements`),
  request: (spaceId: string, toUserId: string) =>
    api(`/spaces/${spaceId}/settlements`, {
      method: "POST",
      body: { toUserId },
    }),
  confirm: (spaceId: string, id: string) =>
    api(`/spaces/${spaceId}/settlements/${id}/confirm`, { method: "POST" }),
  reject: (spaceId: string, id: string) =>
    api(`/spaces/${spaceId}/settlements/${id}/reject`, { method: "POST" }),
};
