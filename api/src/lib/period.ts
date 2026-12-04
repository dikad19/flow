export type BudgetPeriod = "WEEKLY" | "MONTHLY" | "YEARLY";

const pad = (n: number) => String(n).padStart(2, "0");

export const dayKey = (d: Date, tz: string) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);

const addDays = (key: string, n: number) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};

// Selisih (ms) antara jam dinding di zona tz dan UTC pada saat ts
function tzOffsetMs(ts: number, tz: string) {
  const t = Math.floor(ts / 1000) * 1000;
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
      .formatToParts(new Date(t))
      .map((x) => [x.type, x.value]),
  );
  const asUtc = Date.UTC(
    +p.year,
    +p.month - 1,
    +p.day,
    +p.hour,
    +p.minute,
    +p.second,
  );
  return asUtc - t;
}

// Awal hari "YYYY-MM-DD" di zona tz, sebagai instan UTC
function startOfLocalDay(key: string, tz: string) {
  const [y, m, d] = key.split("-").map(Number);
  const guess = Date.UTC(y, m - 1, d);
  return new Date(guess - tzOffsetMs(guess, tz));
}

/** Rentang periode yang sedang berjalan: from inklusif, to eksklusif. */
export function periodRange(period: BudgetPeriod, now: Date, tz: string) {
  const today = dayKey(now, tz);
  const [y, m] = today.split("-").map(Number);

  let startKey: string;
  let endKey: string;
  if (period === "WEEKLY") {
    const dow = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7; // Senin = 0
    startKey = addDays(today, -dow);
    endKey = addDays(startKey, 7);
  } else if (period === "MONTHLY") {
    startKey = `${y}-${pad(m)}-01`;
    endKey = m === 12 ? `${y + 1}-01-01` : `${y}-${pad(m + 1)}-01`;
  } else {
    startKey = `${y}-01-01`;
    endKey = `${y + 1}-01-01`;
  }

  return {
    from: startOfLocalDay(startKey, tz),
    to: startOfLocalDay(endKey, tz),
    startKey,
    endKey,
  };
}
