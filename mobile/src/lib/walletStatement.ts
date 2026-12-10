import type { TFunction } from "i18next";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";
import { categoryLabel } from "../components/CategoryGlyph";
import { toCsv } from "./csv";
import { financeApi, Tx } from "./finance";
import { dayKey, dayLabel, formatMoney } from "./format";
import { shareCsv } from "./txTransfer";

export type ExportFormat = "pdf" | "csv";

export function walletDelta(tx: Tx, walletId?: string) {
  if (tx.type === "INCOME") return tx.amount;
  if (tx.type === "EXPENSE") return -tx.amount;
  if (!walletId) return -(tx.fee ?? 0);
  if (tx.toWallet?.id === walletId) return tx.amount;
  return -(tx.amount + (tx.fee ?? 0));
}

export async function fetchAllTx(
  spaceId: string,
  o: { walletId?: string; from?: Date; to?: Date },
): Promise<{ txs: Tx[]; truncated: boolean }> {
  const all: Tx[] = [];
  let cursor: string | null = null;
  for (let i = 0; i < 50; i++) {
    const page: { items: Tx[]; nextCursor: string | null } =
      await financeApi.transactions(spaceId, { ...o, cursor, limit: 100 });
    all.push(...page.items);
    cursor = page.nextCursor;
    if (!cursor) break;
  }
  return { txs: all.reverse(), truncated: cursor !== null };
}

const esc = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

export type StatementLabels = {
  title: string;
  period: string;
  generated: string;
  income: string;
  expense: string;
  net: string;
  description: string;
  noCategory: string;
  empty: string;
};

export type StatementInput = {
  walletName: string;
  walletType: string;
  periodLabel: string;
  generatedAt: string;
  currency: string;
  walletId?: string;
  txs: Tx[];
  labels: StatementLabels;
  accent: string;
};

export function statementLabels(t: TFunction): StatementLabels {
  return {
    title: t("statement.title", { defaultValue: "Mutasi" }),
    period: t("statement.period", { defaultValue: "Periode" }),
    generated: t("statement.generated", { defaultValue: "Dibuat" }),
    income: t("statement.income", { defaultValue: "Masuk" }),
    expense: t("statement.expense", { defaultValue: "Keluar" }),
    net: t("statement.net", { defaultValue: "Selisih" }),
    description: t("statement.description", { defaultValue: "Keterangan" }),
    noCategory: t("statement.noCategory", { defaultValue: "Tanpa kategori" }),
    empty: t("statement.empty", { defaultValue: "Tidak ada transaksi" }),
  };
}

export function buildStatementHtml(o: StatementInput): string {
  const { labels: L, currency } = o;
  const money = (n: number) => esc(formatMoney(n, currency));

  let inflow = 0;
  let outflow = 0;
  for (const tx of o.txs) {
    const d = walletDelta(tx, o.walletId);
    if (d >= 0) inflow += d;
    else outflow += -d;
  }
  const net = inflow - outflow;

  const groups = new Map<string, Tx[]>();
  for (const tx of o.txs) {
    const key = dayKey(new Date(tx.date));
    groups.set(key, [...(groups.get(key) ?? []), tx]);
  }

  const rows = [...groups.entries()]
    .map(([key, list]) => {
      const body = list
        .map((tx) => {
          const d = walletDelta(tx, o.walletId);
          const meta =
            tx.type === "TRANSFER"
              ? `${tx.wallet.name} → ${tx.toWallet?.name ?? "?"}`
              : `${!o.walletId ? tx.wallet.name + " · " : ""}${
                  tx.category ? categoryLabel(tx.category.name) : L.noCategory
                }`;
          const note = tx.note ? ` · ${tx.note}` : "";
          return `<tr>
  <td class="desc"><div class="t">${esc(tx.title)}</div><div class="m">${esc(meta + note)}</div></td>
  <td class="num in">${d > 0 ? money(d) : ""}</td>
  <td class="num out">${d < 0 ? money(-d) : ""}</td>
</tr>`;
        })
        .join("");
      return `<tr class="day"><td colspan="3">${esc(dayLabel(key))}</td></tr>${body}`;
    })
    .join("");

  const table =
    o.txs.length === 0
      ? `<p class="empty">${esc(L.empty)}</p>`
      : `<table>
<thead><tr><th>${esc(L.description)}</th><th class="num">${esc(L.income)}</th><th class="num">${esc(L.expense)}</th></tr></thead>
<tbody>${rows}</tbody>
</table>`;

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8" />
<style>
  @page { margin: 28px 24px; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, Helvetica, Arial, sans-serif; color: #111827; font-size: 11px; }
  .head { border-bottom: 3px solid ${o.accent}; padding-bottom: 10px; margin-bottom: 14px; }
  .kicker { font-size: 10px; letter-spacing: .06em; text-transform: uppercase; color: #6b7280; }
  h1 { font-size: 20px; margin: 2px 0 2px; }
  .sub { color: #6b7280; }
  .meta { display: flex; justify-content: space-between; margin-top: 8px; color: #374151; }
  .summary { display: flex; gap: 8px; margin-bottom: 14px; }
  .box { flex: 1; border: 1px solid #e5e7eb; border-radius: 6px; padding: 8px 10px; }
  .box .l { font-size: 10px; color: #6b7280; }
  .box .v { font-size: 13px; font-weight: 700; margin-top: 2px; }
  .pos { color: #15803d; } .neg { color: #b91c1c; }
  table { width: 100%; border-collapse: collapse; }
  thead { display: table-header-group; }
  th { text-align: left; font-size: 10px; color: #6b7280; padding: 6px 4px; border-bottom: 1px solid #d1d5db; }
  td { padding: 6px 4px; border-bottom: 1px solid #f3f4f6; vertical-align: top; }
  .num { text-align: right; white-space: nowrap; width: 22%; }
  td.in { color: #15803d; } td.out { color: #b91c1c; }
  tr { page-break-inside: avoid; }
  tr.day td { background: #f9fafb; font-weight: 700; font-size: 10px; color: #374151; border-bottom: 1px solid #e5e7eb; }
  .t { font-weight: 600; } .m { color: #6b7280; font-size: 10px; margin-top: 1px; }
  .empty { color: #6b7280; text-align: center; padding: 24px 0; }
</style></head>
<body>
  <div class="head">
    <div class="kicker">${esc(L.title)}</div>
    <h1>${esc(o.walletName)}</h1>
    <div class="sub">${esc(o.walletType)}</div>
    <div class="meta">
      <span>${esc(L.period)}: <b>${esc(o.periodLabel)}</b></span>
      <span>${esc(L.generated)}: ${esc(o.generatedAt)}</span>
    </div>
  </div>
  <div class="summary">
    <div class="box"><div class="l">${esc(L.income)}</div><div class="v pos">${money(inflow)}</div></div>
    <div class="box"><div class="l">${esc(L.expense)}</div><div class="v neg">${money(outflow)}</div></div>
    <div class="box"><div class="l">${esc(L.net)}</div><div class="v ${net >= 0 ? "pos" : "neg"}">${net < 0 ? "-" : ""}${money(Math.abs(net))}</div></div>
  </div>
  ${table}
</body></html>`;
}

function buildTxCsv(txs: Tx[], walletId?: string) {
  const headers = [
    "Tanggal",
    "Judul",
    "Tipe",
    "Dompet",
    "Kategori",
    "Catatan",
    "Masuk",
    "Keluar",
  ];
  const rows = txs.map((tx) => {
    const d = walletDelta(tx, walletId);
    return [
      dayKey(new Date(tx.date)),
      tx.title,
      tx.type,
      tx.type === "TRANSFER"
        ? `${tx.wallet.name} → ${tx.toWallet?.name ?? ""}`
        : tx.wallet.name,
      tx.category ? categoryLabel(tx.category.name) : "",
      tx.note ?? "",
      d > 0 ? String(d) : "",
      d < 0 ? String(-d) : "",
    ];
  });
  return toCsv(headers, rows);
}

/** Di web, expo-print mencetak seluruh halaman, jadi cetak HTML lewat iframe. */
function printHtmlOnWeb(html: string) {
  const iframe = document.createElement("iframe");
  iframe.style.cssText =
    "position:fixed;right:0;bottom:0;width:0;height:0;border:0;";
  document.body.appendChild(iframe);
  iframe.onload = () => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => iframe.remove(), 1000);
  };
  iframe.srcdoc = html;
}

/** Satu pintu export PDF/CSV, per dompet (walletId diisi) atau semua dompet. */
export async function exportTransactions(
  p: Omit<StatementInput, "txs"> & {
    spaceId: string;
    from?: Date;
    to?: Date;
    dialogTitle: string;
    format: ExportFormat;
    fileName: string; // tanpa ekstensi
  },
): Promise<{ count: number; truncated: boolean }> {
  const { txs, truncated } = await fetchAllTx(p.spaceId, {
    walletId: p.walletId,
    from: p.from,
    to: p.to,
  });
  const result = { count: txs.length, truncated };
  if (txs.length === 0) return result;

  if (p.format === "csv") {
    await shareCsv(`${p.fileName}.csv`, buildTxCsv(txs, p.walletId));
    return result;
  }

  const html = buildStatementHtml({ ...p, txs });
  if (Platform.OS === "web") {
    printHtmlOnWeb(html);
    return result;
  }
  const { uri } = await Print.printToFileAsync({
    html,
    width: 595,
    height: 842,
  });
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error("Berbagi file tidak tersedia di perangkat ini");
  }
  await Sharing.shareAsync(uri, {
    mimeType: "application/pdf",
    UTI: "com.adobe.pdf",
    dialogTitle: p.dialogTitle,
  });
  return result;
}
