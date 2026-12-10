import { Platform } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import * as Sharing from "expo-sharing";
import { File, Paths } from "expo-file-system";
import { api } from "./api";
import type { CsvRow } from "./csv";

export const MAX_IMPORT_ROWS = 5000;
const MAX_FILE_BYTES = 1.5 * 1024 * 1024;

export type ImportIssue = { line: number; message: string };

export type ImportResult = {
  dryRun: boolean;
  total: number;
  importable: number;
  duplicates: number;
  errorCount: number;
  errors: ImportIssue[];
  warningCount: number;
  warnings: ImportIssue[];
  range: { from: string; to: string } | null;
  totals: { income: number; expense: number; transfer: number };
  imported?: number;
  newWallets: { name: string; type: string }[];
};

export type ImportBody = {
  rows: CsvRow[];
  dryRun: boolean;
  skipDuplicates: boolean;
  defaultWalletId?: string;
  tzOffset: number;
  fileName: string;
  createMissingWallets: boolean;
};

export type ExportRow = {
  date: string;
  type: string;
  amount: number;
  wallet: string;
  category: string;
  title: string;
  note: string;
  merchant: string;
  toWallet: string;
  fee: number;
  visibility: string;
};

export const CSV_HEADERS = [
  "tanggal",
  "tipe",
  "jumlah",
  "dompet",
  "kategori",
  "judul",
  "catatan",
  "merchant",
  "dompet_tujuan",
  "biaya_admin",
  "visibilitas",
];

export const exportRowToCells = (r: ExportRow) => [
  r.date,
  r.type,
  r.amount,
  r.wallet,
  r.category,
  r.title,
  r.note,
  r.merchant,
  r.toWallet,
  r.fee || "",
  r.visibility,
];

function qs(params: Record<string, string | number | undefined>) {
  const parts = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== "")
    .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`);
  return parts.length ? `?${parts.join("&")}` : "";
}

export const txTransferApi = {
  importRows: (spaceId: string, body: ImportBody) =>
    api<ImportResult>(`/spaces/${spaceId}/transactions/import`, {
      method: "POST",
      body,
    }),
  exportRows: (
    spaceId: string,
    p: { from?: Date; to?: Date; walletId?: string },
  ) =>
    api<{ rows: ExportRow[]; truncated: boolean }>(
      `/spaces/${spaceId}/transactions/export${qs({
        from: p.from?.toISOString(),
        to: p.to?.toISOString(),
        walletId: p.walletId,
        tzOffset: new Date().getTimezoneOffset(),
      })}`,
    ),
};

/* ---------- File ---------- */

export async function pickCsvFile(): Promise<{
  name: string;
  text: string;
} | null> {
  const r = await DocumentPicker.getDocumentAsync({
    type: "*/*", // Android sering melabeli .csv sebagai octet-stream
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (r.canceled) return null;
  const a = r.assets[0];
  if (!/\.(csv|txt)$/i.test(a.name)) {
    throw new Error("Pilih file berformat .csv");
  }
  if (a.size && a.size > MAX_FILE_BYTES) {
    throw new Error("Ukuran file maksimal 1,5 MB. Pecah jadi beberapa file.");
  }
  const text =
    Platform.OS === "web" && a.file
      ? await a.file.text()
      : await new File(a.uri).text();
  return { name: a.name, text };
}

/** Simpan lalu buka share sheet (web: unduh langsung). BOM supaya Excel membaca UTF-8. */
export async function shareCsv(filename: string, text: string) {
  const content = "\uFEFF" + text;
  if (Platform.OS === "web") {
    const blob = new Blob([content], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    return;
  }
  const file = new File(Paths.cache, filename);
  if (file.exists) file.delete();
  file.create();
  file.write(content);
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error("Berbagi file tidak tersedia di perangkat ini");
  }
  await Sharing.shareAsync(file.uri, {
    mimeType: "text/csv",
    dialogTitle: filename,
    UTI: "public.comma-separated-values-text",
  });
}
