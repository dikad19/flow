import { api } from "./api";

export type BillFrequency = "MONTHLY" | "YEARLY";

export type Bill = {
  id: string;
  title: string;
  amount: number;
  frequency: BillFrequency;
  interval: number;
  startDate: string;
  endDate: string | null;
  walletId: string;
  /**
   * Jatuh tempo yang sudah dibayar, format "YYYY-MM-DD".
   * Diturunkan server dari transaksi yang terhubung ke tagihan ini.
   */
  paidDates?: string[];
  payments?: { dueDate: string; paidAt: string }[];
};

export type BillInput = {
  title: string;
  amount: number;
  frequency: BillFrequency;
  startDate: string;
  walletId: string;
};

export const paidAtOf = (b: Bill, d: Date): Date | null => {
  const p = b.payments?.find((x) => x.dueDate === dateKey(d));
  return p ? new Date(p.paidAt) : null;
};

export type BillPayInput = {
  dueDate: string; // "YYYY-MM-DD", jatuh tempo yang dibayar
  amount: number; // nominal sebenarnya (boleh beda dari tagihan)
  walletId: string;
};

export const billsApi = {
  list: (spaceId: string) => api<Bill[]>(`/spaces/${spaceId}/bills`),
  create: (spaceId: string, body: BillInput) =>
    api<Bill>(`/spaces/${spaceId}/bills`, { method: "POST", body }),
  update: (spaceId: string, id: string, body: BillInput) =>
    api<Bill>(`/spaces/${spaceId}/bills/${id}`, { method: "PATCH", body }),
  remove: (spaceId: string, id: string) =>
    api(`/spaces/${spaceId}/bills/${id}`, { method: "DELETE" }),
  /** Membayar satu jatuh tempo: server membuat transaksi pengeluaran. */
  pay: (spaceId: string, id: string, body: BillPayInput) =>
    api(`/spaces/${spaceId}/bills/${id}/pay`, { method: "POST", body }),
};

const pad = (n: number) => String(n).padStart(2, "0");

/** "YYYY-MM-DD" dari tanggal lokal. */
export const dateKey = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Apakah jatuh tempo pada tanggal `d` sudah dibayar. */
export const isPaid = (b: Bill, d: Date) => !!b.paidDates?.includes(dateKey(d));

/** Tanggal (1-31) di bulan tertentu di mana tagihan jatuh tempo. */
export function occurrencesInMonth(
  b: Bill,
  year: number,
  month: number,
): number[] {
  const start = new Date(b.startDate);
  const sy = start.getFullYear();
  const sm = start.getMonth();
  const sd = start.getDate();
  const lastDay = new Date(year, month + 1, 0).getDate();
  const step = Math.max(b.interval || 1, 1);

  let day: number | null = null;
  if (b.frequency === "MONTHLY") {
    const diff = (year - sy) * 12 + (month - sm);
    if (diff >= 0 && diff % step === 0) day = Math.min(sd, lastDay);
  } else {
    const diff = year - sy;
    if (month === sm && diff >= 0 && diff % step === 0) {
      day = Math.min(sd, lastDay);
    }
  }
  if (day === null) return [];

  if (b.endDate && new Date(year, month, day) > new Date(b.endDate)) return [];
  return [day];
}

/** Satu jatuh tempo tagihan di bulan tertentu, lengkap dengan status bayarnya. */
export type BillItem = {
  id: string; // unik per jatuh tempo
  billId: string;
  title: string;
  amount: number;
  due: Date;
  paid: boolean;
};

/** Semua jatuh tempo di bulan tertentu, urut tanggal. */
export function billsInMonth(
  bills: Bill[],
  year: number,
  month: number,
): BillItem[] {
  const out: BillItem[] = [];
  for (const b of bills) {
    for (const day of occurrencesInMonth(b, year, month)) {
      const due = new Date(year, month, day);
      out.push({
        id: `${b.id}:${dateKey(due)}`,
        billId: b.id,
        title: b.title,
        amount: b.amount,
        due,
        paid: isPaid(b, due),
      });
    }
  }
  return out.sort((a, b) => a.due.getTime() - b.due.getTime());
}
