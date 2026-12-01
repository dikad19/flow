import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { formatCompact, formatMoney } from "../lib/format";
import type { BillItem } from "../lib/bills";
import { colors, space, withAlpha } from "../lib/theme";
import { SHEET_OVERLAP } from "./SpaceUI";
import { Skeleton } from "./Skeleton";

// Sama dengan /wallets/new
const R = 6;

// Background is now light (colors.paper), so text/accents switched to dark tones
const GOOD = "#027A48"; // darker green, readable on light
const BAD = "#B54708"; // darker orange, readable on light
const SOFT = colors.muted;

const BILLS_VISIBLE = 5;

export function HeroHeader({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.shell}>
      <View style={[styles.inner, { paddingTop: insets.top + space.md }]}>
        {children}
      </View>
    </View>
  );
}

function splitTail(text: string): [string, string] {
  const i = text.lastIndexOf(".");
  if (i <= 0 || text.length - i !== 4) return [text, ""];
  return [text.slice(0, i), text.slice(i)];
}

/* ---------- Daftar tagihan bulan ini (lunas / belum) ---------- */
function BillsCard({
  items,
  currency,
  heading,
}: {
  items: BillItem[];
  currency: string;
  heading: string;
}) {
  const [expanded, setExpanded] = useState(false);

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const paidCount = items.filter((i) => i.paid).length;
  const unpaidTotal = items
    .filter((i) => !i.paid)
    .reduce((sum, i) => sum + i.amount, 0);
  const pct = items.length ? (paidCount / items.length) * 100 : 0;

  const visible = expanded ? items : items.slice(0, BILLS_VISIBLE);
  const hidden = items.length - BILLS_VISIBLE;

  return (
    <View style={styles.card}>
      <View style={styles.billsHead}>
        <View style={{ flex: 1 }}>
          <Text style={styles.billsTitle}>{heading}</Text>
          <Text style={styles.billsSub}>
            {paidCount} dari {items.length} lunas
          </Text>
        </View>
        <View style={{ alignItems: "flex-end", flexShrink: 1 }}>
          <Text style={styles.billsSub}>
            {unpaidTotal > 0 ? "Belum dibayar" : "Semua lunas"}
          </Text>
          {unpaidTotal > 0 ? (
            <Text style={styles.billsUnpaid} numberOfLines={1}>
              {formatMoney(unpaidTotal, currency)}
            </Text>
          ) : null}
        </View>
      </View>

      <View style={styles.track}>
        <View style={[styles.trackFill, { width: `${pct}%` }]} />
      </View>

      <View style={styles.rule} />

      {visible.map((it, idx) => {
        const late = !it.paid && it.due < todayStart;
        const iconName = it.paid
          ? "check-circle"
          : late
            ? "alert-circle-outline"
            : "circle-outline";
        const iconColor = it.paid ? GOOD : late ? colors.error : SOFT;
        const status = it.paid ? "Lunas" : late ? "Terlambat" : "Jatuh tempo";
        const dateLabel = it.due.toLocaleDateString("id-ID", {
          day: "numeric",
          month: "short",
        });

        return (
          <View
            key={it.id}
            style={[styles.billItem, idx > 0 && styles.billItemBorder]}
          >
            <MaterialCommunityIcons
              name={iconName}
              size={18}
              color={iconColor}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.billItemTitle} numberOfLines={1}>
                {it.title}
              </Text>
              <Text
                style={[
                  styles.billItemMeta,
                  late && { color: colors.error },
                  it.paid && { color: GOOD },
                ]}
                numberOfLines={1}
              >
                {status} · {dateLabel}
              </Text>
            </View>
            <Text
              style={[styles.billItemAmount, it.paid && { color: SOFT }]}
              numberOfLines={1}
            >
              {formatMoney(it.amount, currency)}
            </Text>
          </View>
        );
      })}

      {hidden > 0 ? (
        <Pressable
          onPress={() => setExpanded((v) => !v)}
          accessibilityRole="button"
          style={({ pressed }) => [styles.moreRow, pressed && { opacity: 0.6 }]}
        >
          <Text style={styles.moreText}>
            {expanded ? "Ringkas" : `Lihat ${hidden} lainnya`}
          </Text>
          <MaterialCommunityIcons
            name={expanded ? "chevron-up" : "chevron-down"}
            size={16}
            color={colors.primary}
          />
        </Pressable>
      ) : null}
    </View>
  );
}

export function HeroSummary({
  currency,
  totalBalance,
  income,
  expense,
  count,
  largestExpense,
  avgDaily,
  prevAvgDaily,
  daysLeft,
  isCurrentMonth = true,
  periodLabel = "bulan ini",
  bills = [],
}: {
  currency: string;
  totalBalance: number;
  income: number;
  expense: number;
  count: number;
  largestExpense: { amount: number; title: string } | null;
  avgDaily: number;
  prevAvgDaily: number | null;
  daysLeft: number | null;
  isCurrentMonth?: boolean;
  periodLabel?: string;
  /** Jatuh tempo tagihan di bulan yang sedang dilihat (lihat billsInMonth). */
  bills?: BillItem[];
}) {
  const vs = isCurrentMonth ? "bln lalu" : "bln sebelumnya";
  const CURRENCY_PREFIX: Record<string, string> = {
    IDR: "Rp",
    USD: "$",
    EUR: "€",
  };
  const prefix = (c: string) => CURRENCY_PREFIX[c] ?? c;
  const [head, tail] = splitTail(formatMoney(expense, currency));
  const when = isCurrentMonth ? "bulan ini" : periodLabel;
  // Satu baris pelengkap, hanya muncul kalau ada pemasukan
  const subtitle =
    income > 0
      ? `${Math.round((expense / income) * 100)}% dari pemasukan ${formatMoney(income, currency)}`
      : null;
  const monthNote =
    daysLeft === null
      ? null
      : daysLeft === 0
        ? "Hari terakhir"
        : `Sisa ${daysLeft} hari`;

  let delta: { text: string; color: string } | null = null;
  if (prevAvgDaily && prevAvgDaily > 0) {
    const pct = Math.round(((avgDaily - prevAvgDaily) / prevAvgDaily) * 100);
    delta =
      pct === 0
        ? { text: `Sama seperti ${vs}`, color: SOFT }
        : {
            text: `${pct > 0 ? "+" : ""}${pct}% vs ${vs}`,
            color: pct < 0 ? GOOD : BAD,
          };
  }

  return (
    <View style={styles.summary} accessible={false}>
      <View
        style={styles.summaryTop}
        accessible
        accessibilityLabel={`Pengeluaran ${when} ${formatMoney(expense, currency)}. Total saldo ${formatMoney(totalBalance, currency)}.`}
      >
        <Text style={styles.label}>Pengeluaran {when}</Text>
        <Text style={styles.amount} adjustsFontSizeToFit numberOfLines={1}>
          {head}
          {tail ? <Text style={styles.amountTail}>{tail}</Text> : null}
        </Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}

        <View style={styles.balanceLine}>
          <Text style={styles.balanceLabel}>Total saldo</Text>
          <Text style={styles.balanceValue} numberOfLines={1}>
            {formatMoney(totalBalance, currency)}
          </Text>
        </View>
      </View>

      {/* Statistik */}
      <View style={styles.card}>
        <View style={styles.stats}>
          <Stat
            label="Rata-rata harian"
            value={`${prefix(currency)} ${formatCompact(avgDaily)}`}
          >
            {delta ? (
              <Text style={[styles.statNote, { color: delta.color }]}>
                {delta.text}
              </Text>
            ) : null}
          </Stat>
          <View style={styles.divider} />
          <Stat label="Transaksi" value={String(count)}>
            {monthNote ? (
              <Text style={styles.statNote}>{monthNote}</Text>
            ) : null}
          </Stat>
          <View style={styles.divider} />
          <Stat
            label="Terbesar"
            value={
              largestExpense
                ? `${prefix(currency)} ${formatCompact(largestExpense.amount)}`
                : "–"
            }
          >
            <Text style={styles.statNote} numberOfLines={1}>
              {largestExpense?.title ?? "belum ada"}
            </Text>
          </Stat>
        </View>
      </View>

      {bills.length > 0 ? (
        <BillsCard
          items={bills}
          currency={currency}
          heading={`Tagihan ${when}`}
        />
      ) : null}
    </View>
  );
}

export function HeroSummarySkeleton() {
  return (
    <View
      style={styles.summary}
      accessible
      accessibilityLabel="Memuat ringkasan"
    >
      <View style={styles.summaryTop}>
        <Skeleton width={110} height={12} />
        <Skeleton
          width={180}
          height={28}
          radius={R}
          style={{ marginVertical: 6 }}
        />
        <Skeleton width={150} height={12} style={{ marginTop: 4 }} />
      </View>

      <View style={styles.card}>
        <View style={styles.stats}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={{ flexDirection: "row", flex: 1 }}>
              {i > 0 ? <View style={styles.divider} /> : null}
              <View style={{ flex: 1, alignItems: "center", gap: 6 }}>
                <Skeleton width={56} height={10} />
                <Skeleton width={46} height={14} />
                <Skeleton width={40} height={10} />
              </View>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

function Stat({
  label,
  value,
  children,
}: {
  label: string;
  value: string;
  children?: ReactNode;
}) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue} adjustsFontSizeToFit numberOfLines={1}>
        {value}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    width: "100%",
    overflow: "hidden",
    backgroundColor: colors.paper,
  },
  inner: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    paddingHorizontal: 15,
    paddingBottom: space.xl + SHEET_OVERLAP,
    gap: space.sm,
  },

  summary: {
    alignSelf: "stretch",
    gap: 2,
    marginTop: space.sm,
  },
  summaryTop: { alignItems: "center", gap: 2 },
  label: { fontSize: 13, color: SOFT, marginTop: space.md },
  amount: {
    fontSize: 30,
    lineHeight: 38,
    fontWeight: "700",
    marginBottom: 8,
    marginTop: 8,
    color: colors.ink,
    letterSpacing: -0.5,
    maxWidth: "100%",
  },
  amountTail: { color: colors.muted },
  subtitle: {
    fontSize: 12,
    color: SOFT,
    textAlign: "center",
  },

  card: {
    alignSelf: "stretch",
    marginTop: space.md,
    borderRadius: R,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  balanceLine: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    marginTop: 6,
    maxWidth: "100%",
  },
  balanceLabel: { fontSize: 12, color: SOFT },
  balanceValue: {
    flexShrink: 1,
    fontSize: 12,
    fontWeight: "600",
    color: colors.ink,
  },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: colors.line },
  stats: {
    flexDirection: "row",
    alignItems: "stretch",
    paddingVertical: 10,
    paddingHorizontal: 4,
  },
  stat: { flex: 1, alignItems: "center", gap: 2, paddingHorizontal: 6 },
  divider: {
    width: StyleSheet.hairlineWidth,
    backgroundColor: colors.line,
    marginVertical: 2,
  },
  statLabel: { fontSize: 11, color: SOFT },
  statValue: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.ink,
    maxWidth: "100%",
  },
  statNote: {
    fontSize: 11,
    color: SOFT,
    textAlign: "center",
    maxWidth: "100%",
  },

  /* daftar tagihan */
  billsHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingTop: 10,
    paddingHorizontal: 12,
  },
  billsTitle: { fontSize: 13, fontWeight: "600", color: colors.ink },
  billsSub: { fontSize: 11, color: SOFT },
  billsUnpaid: { fontSize: 13, fontWeight: "600", color: BAD },
  track: {
    height: 4,
    borderRadius: 2,
    marginHorizontal: 12,
    marginTop: 8,
    marginBottom: 10,
    backgroundColor: withAlpha(colors.primary, 0.12),
    overflow: "hidden",
  },
  trackFill: {
    height: "100%",
    borderRadius: 2,
    backgroundColor: GOOD,
  },
  billItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 9,
    paddingHorizontal: 12,
  },
  billItemBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  billItemTitle: { fontSize: 13, fontWeight: "500", color: colors.ink },
  billItemMeta: { fontSize: 11, color: SOFT },
  billItemAmount: {
    flexShrink: 1,
    fontSize: 13,
    fontWeight: "600",
    color: colors.ink,
  },
  moreRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  moreText: { fontSize: 12, fontWeight: "600", color: colors.primary },
});
