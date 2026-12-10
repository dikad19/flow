export type CsvRow = { line: number; data: Record<string, string> };

function detectDelimiter(text: string) {
  const first = text.split(/\r?\n/, 1)[0] ?? "";
  let best = ",";
  let bestCount = 0;
  for (const d of [",", ";", "\t"]) {
    const n = first.split(d).length - 1;
    if (n > bestCount) {
      best = d;
      bestCount = n;
    }
  }
  return best;
}

/** Parser CSV (RFC 4180): kutip ganda, koma/baris baru di dalam kutip, BOM. */
export function parseCsv(raw: string): { headers: string[]; rows: CsvRow[] } {
  const text = raw.replace(/^\uFEFF/, "");
  const delim = detectDelimiter(text);
  const records: { line: number; cells: string[] }[] = [];

  let cells: string[] = [];
  let cell = "";
  let inQuotes = false;
  let line = 1;
  let startLine = 1;

  const endCell = () => {
    cells.push(cell);
    cell = "";
  };
  const endRecord = () => {
    endCell();
    if (cells.some((c) => c.trim() !== "")) {
      records.push({ line: startLine, cells });
    }
    cells = [];
  };

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        if (ch === "\n") line++;
        cell += ch;
      }
    } else if (ch === '"' && cell === "") {
      inQuotes = true;
    } else if (ch === delim) {
      endCell();
    } else if (ch === "\r") {
      // abaikan
    } else if (ch === "\n") {
      endRecord();
      line++;
      startLine = line;
    } else {
      cell += ch;
    }
  }
  if (cell !== "" || cells.length > 0) endRecord();

  if (records.length === 0) return { headers: [], rows: [] };

  const headers = records[0].cells.map((h) => h.trim());
  const rows: CsvRow[] = records.slice(1).map((r) => {
    const data: Record<string, string> = {};
    headers.forEach((h, i) => {
      if (h) data[h] = r.cells[i] ?? "";
    });
    return { line: r.line, data };
  });
  return { headers, rows };
}

type Cell = string | number | null | undefined;

export function toCsv(headers: string[], rows: Cell[][], delimiter = ",") {
  const esc = (v: Cell) => {
    let s = v == null ? "" : String(v);
    // cegah formula injection saat dibuka di Excel/Sheets
    if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
    if (/["\n\r\t]/.test(s) || s.includes(delimiter)) {
      s = `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  return (
    [headers, ...rows].map((r) => r.map(esc).join(delimiter)).join("\r\n") +
    "\r\n"
  );
}
