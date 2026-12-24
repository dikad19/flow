import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useState, type ReactNode } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { formatCompact, formatMoney } from "../lib/format";
import type { BillItem } from "../lib/bills";
import {
  space,
  useColors,
  useThemedStyles,
  withAlpha,
  type Colors,
} from "../lib/theme";
import { SHEET_OVERLAP } from "./SpaceUI";
import { Skeleton } from "./Skeleton";
import { useLayout } from "../lib/layout";
import { usePrivacy } from "../lib/privacy";

import {
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useResolvedScheme } from "../lib/themeMode";

const R = 6;
const BILLS_VISIBLE = 5;
const DOODLE =
  Platform.OS === "web"
    ? {
        light: require("../../assets/images/auth-doodle/auth-doodle-light-web.png"),
        dark: require("../../assets/images/auth-doodle/auth-doodle-dark-web.png"),
      }
    : {
        light: require("../../assets/images/auth-doodle/auth-doodle-light.png"),
        dark: require("../../assets/images/auth-doodle/auth-doodle-dark.png"),
      };

export function HeroHeader({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const { contentMax, padH } = useLayout();
  const styles = useThemedStyles(createStyles);
  const scheme = useResolvedScheme();

  return (
    <View style={styles.shell}>
      <Image
        source={scheme === "dark" ? DOODLE.dark : DOODLE.light}
        resizeMode="repeat"
        style={styles.doodle}
        accessible={false}
      />
      <View
        style={[
          styles.inner,
          {
            paddingTop: insets.top + space.md,
            maxWidth: contentMax,
            paddingHorizontal: padH,
          },
        ]}
      >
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

function BillsCard({
  items,
  currency,
  heading,
}: {
  items: BillItem[];
  currency: string;
  heading: string;
}) {
  const { t, i18n } = useTranslation();
  const c = useColors();
  const styles = useThemedStyles(createStyles);
  const [expanded, setExpanded] = useState(false);
  const locale = i18n.language === "id" ? "id-ID" : "en-US";
  const { money } = usePrivacy();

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
            {t("hero.bills.paidOf", { paid: paidCount, total: items.length })}
          </Text>
        </View>
        <View style={{ alignItems: "flex-end", flexShrink: 1 }}>
          <Text style={styles.billsSub}>
            {unpaidTotal > 0 ? t("hero.bills.unpaid") : t("hero.bills.allPaid")}
          </Text>
          {unpaidTotal > 0 ? (
            <Text style={styles.billsUnpaid} numberOfLines={1}>
              {money(unpaidTotal, currency)}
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
        const iconColor = it.paid ? c.positive : late ? c.error : c.muted;
        const status = it.paid
          ? t("hero.bills.paid")
          : late
            ? t("hero.bills.late")
            : t("hero.bills.due");
        const dateLabel = it.due.toLocaleDateString(locale, {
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
                  late && { color: c.error },
                  it.paid && { color: c.positive },
                ]}
                numberOfLines={1}
              >
                {status} - {dateLabel}
              </Text>
            </View>
            <Text
              style={[styles.billItemAmount, it.paid && { color: c.muted }]}
              numberOfLines={1}
            >
              {money(it.amount, currency)}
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
            {expanded
              ? t("hero.bills.collapse")
              : t("hero.bills.more", { count: hidden })}
          </Text>
          <MaterialCommunityIcons
            name={expanded ? "chevron-up" : "chevron-down"}
            size={16}
            color={c.primary}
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
  periodLabel,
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
  /** Label periode yang sudah diterjemahkan oleh pemanggil (mis. "Mei 2026"). */
  periodLabel?: string;
  /** Jatuh tempo tagihan di bulan yang sedang dilihat (lihat billsInMonth). */
  bills?: BillItem[];
}) {
  const { t } = useTranslation();
  const c = useColors();
  const styles = useThemedStyles(createStyles);
  const { hidden, toggle, money, mask } = usePrivacy();

  const vs = t(isCurrentMonth ? "hero.vsLastMonth" : "hero.vsPrevMonth");
  const CURRENCY_PREFIX: Record<string, string> = {
    IDR: "Rp",
    USD: "$",
    EUR: "€",
  };
  const prefix = (cur: string) => CURRENCY_PREFIX[cur] ?? cur;
  // Saat tersembunyi, angka asli tidak pernah ikut diformat/dirender.
  const [head, tail] = hidden
    ? [money(expense, currency), ""]
    : splitTail(formatMoney(expense, currency));
  const when =
    isCurrentMonth || !periodLabel ? t("hero.thisMonth") : periodLabel;
  const monthNote =
    daysLeft === null
      ? null
      : daysLeft === 0
        ? t("hero.lastDay")
        : t("hero.daysLeft", { days: daysLeft });
  const ratio = income > 0 ? expense / income : null;
  const over = ratio !== null && ratio > 1;
  let delta: { text: string; color: string } | null = null;
  if (prevAvgDaily && prevAvgDaily > 0) {
    const pct = Math.round(((avgDaily - prevAvgDaily) / prevAvgDaily) * 100);
    delta =
      pct === 0
        ? { text: t("hero.sameAs", { vs }), color: c.muted }
        : {
            text: t("hero.deltaVs", {
              pct: `${pct > 0 ? "+" : ""}${pct}`,
              vs,
            }),
            color: pct < 0 ? c.positive : c.warning,
          };
  }

  return (
    <View style={styles.summary} accessible={false}>
      <View
        style={styles.summaryTop}
        accessible
        accessibilityLabel={t("hero.a11ySummary", {
          when,
          expense: money(expense, currency),
          balance: money(totalBalance, currency),
        })}
      >
        <View style={styles.labelRow}>
          <View style={styles.labelIcon}>
            <MaterialCommunityIcons
              name="arrow-top-right"
              size={12}
              color={c.primary}
            />
          </View>
          <Text style={styles.label}>{t("hero.expenseLabel", { when })}</Text>
        </View>

        <View style={styles.amountRow}>
          <Text style={styles.amount} adjustsFontSizeToFit numberOfLines={1}>
            {head}
            {tail ? <Text style={styles.amountTail}>{tail}</Text> : null}
          </Text>
          <Pressable
            onPress={toggle}
            hitSlop={12}
            accessibilityRole="switch"
            accessibilityState={{ checked: hidden }}
            accessibilityLabel={t("hero.togglePrivacy")}
            style={({ pressed }) => [
              styles.lockBtn,
              pressed && { opacity: 0.6 },
            ]}
          >
            <MaterialCommunityIcons
              name={hidden ? "lock-outline" : "lock-open-variant-outline"}
              size={18}
              color={c.muted}
            />
          </Pressable>
        </View>
        <View style={styles.balanceChip}>
          <Text style={styles.balanceLabel}>{t("hero.totalBalance")}</Text>
          <Text style={styles.balanceValue} numberOfLines={1}>
            {money(totalBalance, currency)}
          </Text>
        </View>
        {ratio !== null ? (
          <View style={styles.ratioWrap}>
            <View style={styles.ratioTrack}>
              <View
                style={[
                  styles.ratioFill,
                  {
                    width: `${Math.min(100, ratio * 100)}%`,
                    backgroundColor: over ? c.warning : c.primary,
                  },
                ]}
              />
            </View>
            <View style={styles.ratioLabels}>
              <Text style={[styles.ratioPct, over && { color: c.warning }]}>
                {t("hero.ofIncome", { pct: Math.round(ratio * 100) })}
              </Text>
              <Text style={styles.ratioIncome} numberOfLines={1}>
                {money(income, currency)}
              </Text>
            </View>
          </View>
        ) : null}
      </View>

      <View style={styles.card}>
        <View style={styles.stats}>
          <Stat
            label={t("hero.avgDaily")}
            value={mask(`${prefix(currency)} ${formatCompact(avgDaily)}`)}
          >
            {delta ? (
              <Text style={[styles.statNote, { color: delta.color }]}>
                {delta.text}
              </Text>
            ) : null}
          </Stat>
          <View style={styles.divider} />
          <Stat label={t("hero.transactions")} value={String(count)}>
            {monthNote ? (
              <Text style={styles.statNote}>{monthNote}</Text>
            ) : null}
          </Stat>
          <View style={styles.divider} />
          <Stat
            label={t("hero.largest")}
            value={
              largestExpense
                ? mask(
                    `${prefix(currency)} ${formatCompact(largestExpense.amount)}`,
                  )
                : "–"
            }
          >
            <Text style={styles.statNote} numberOfLines={1}>
              {largestExpense?.title ?? t("hero.none")}
            </Text>
          </Stat>
        </View>
      </View>

      {bills.length > 0 ? (
        <BillsCard
          items={bills}
          currency={currency}
          heading={t("hero.bills.heading", { when })}
        />
      ) : null}
    </View>
  );
}

// box = tinggi baris asli, bar = tebal balok abu-abunya
function Bone({
  box,
  bar,
  width,
}: {
  box: number;
  bar: number;
  width: number;
}) {
  return (
    <View style={{ height: box, justifyContent: "center" }}>
      <Skeleton tone="dark" width={width} height={bar} radius={4} />
    </View>
  );
}

export function HeroSummarySkeleton() {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);

  return (
    <View
      style={styles.summary}
      accessible
      accessibilityLabel={t("hero.loading")}
    >
      <View style={styles.summaryTop}>
        <View style={styles.labelRow}>
          <Skeleton tone="dark" width={20} height={20} radius={R - 2} />
          <Bone box={20} bar={12} width={120} />
        </View>
        <Bone box={42} bar={30} width={180} />
        <View style={styles.balanceChip}>
          <Bone box={16} bar={11} width={70} />
          <Bone box={16} bar={11} width={60} />
        </View>
        <View style={styles.ratioWrap}>
          <Skeleton tone="dark" width="100%" height={6} radius={3} />
          <View style={styles.ratioLabels}>
            <Bone box={14} bar={10} width={80} />
            <Bone box={14} bar={10} width={60} />
          </View>
        </View>
      </View>

      <View style={styles.card}>
        <View style={styles.stats}>
          {[0, 1, 2].flatMap((i) => [
            i > 0 ? <View key={`d${i}`} style={styles.divider} /> : null,
            <View key={i} style={styles.stat}>
              <Bone box={15} bar={10} width={64} />
              <Bone box={19} bar={13} width={48} />
              <Bone box={15} bar={10} width={56} />
            </View>,
          ])}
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
  const styles = useThemedStyles(createStyles);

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

/** Didefinisikan di level module supaya useThemedStyles (useMemo) stabil. */
const createStyles = (c: Colors) =>
  StyleSheet.create({
    summaryTop: { alignItems: "center", gap: 10 },
    labelRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginTop: space.sm,
    },
    labelIcon: {
      width: 20,
      height: 20,
      borderRadius: R - 2,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.primarySoft,
    },
    label: { fontSize: 13, fontWeight: "500", color: c.muted },
    amountRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      maxWidth: "100%",
    },
    amount: {
      flexShrink: 1,
      fontSize: 34,
      lineHeight: 42,
      fontWeight: "700",
      color: c.ink,
      letterSpacing: -0.8,
    },
    amountTail: { color: c.muted, fontWeight: "500" },
    lockBtn: {
      width: 28,
      height: 28,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
    },

    ratioWrap: { alignSelf: "stretch", gap: 6, paddingHorizontal: 4 },
    ratioTrack: {
      height: 6,
      borderRadius: 3,
      backgroundColor: withAlpha(c.primary, 0.12),
      overflow: "hidden",
    },
    ratioFill: { height: "100%", borderRadius: 3 },
    ratioLabels: {
      flexDirection: "row",
      justifyContent: "space-between",
      gap: 8,
    },
    ratioPct: {
      fontSize: 11,
      fontWeight: "600",
      color: c.primary,
      lineHeight: 14,
    },
    ratioIncome: {
      flexShrink: 1,
      fontSize: 11,
      color: c.muted,
      lineHeight: 14,
    },

    balanceChip: {
      marginTop: 8,
      marginBottom: 10,
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      maxWidth: "100%",
    },
    balanceLabel: { fontSize: 12, color: c.muted, lineHeight: 16 },
    shell: {
      width: "100%",
      overflow: "hidden",
      backgroundColor: c.paper,
    },
    inner: {
      width: "100%",
      alignSelf: "center",
      paddingBottom: space.xl + SHEET_OVERLAP,
      gap: space.sm,
    },

    summary: {
      alignSelf: "stretch",
      gap: 2,
      marginTop: space.sm,
    },

    subtitle: {
      fontSize: 12,
      color: c.muted,
      textAlign: "center",
    },

    card: {
      alignSelf: "stretch",
      marginTop: space.md,
      borderRadius: R,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.line,
    },
    balanceLine: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 5,
      marginTop: 6,
      maxWidth: "100%",
    },

    balanceValue: {
      flexShrink: 1,
      fontSize: 12,
      fontWeight: "600",
      lineHeight: 16,
      color: c.ink,
    },
    rule: { height: StyleSheet.hairlineWidth, backgroundColor: c.line },
    stats: {
      flexDirection: "row",
      alignItems: "stretch",
      paddingVertical: 10,
      paddingHorizontal: 4,
    },
    stat: { flex: 1, alignItems: "center", gap: 2, paddingHorizontal: 6 },
    divider: {
      width: StyleSheet.hairlineWidth,
      backgroundColor: c.line,
      marginVertical: 2,
    },
    statLabel: { fontSize: 11, color: c.muted, lineHeight: 15 },
    statValue: {
      fontSize: 14,
      fontWeight: "600",
      lineHeight: 16,
      color: c.ink,
      maxWidth: "100%",
    },
    statNote: {
      fontSize: 11,
      color: c.muted,
      textAlign: "center",
      maxWidth: "100%",
      lineHeight: 15,
    },

    /* daftar tagihan */
    billsHead: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingTop: 10,
      paddingHorizontal: 12,
    },
    billsTitle: { fontSize: 13, fontWeight: "600", color: c.ink },
    billsSub: { fontSize: 11, color: c.muted },
    billsUnpaid: { fontSize: 13, fontWeight: "600", color: c.warning },
    track: {
      height: 4,
      borderRadius: 2,
      marginHorizontal: 12,
      marginTop: 8,
      marginBottom: 10,
      backgroundColor: withAlpha(c.primary, 0.12),
      overflow: "hidden",
    },
    trackFill: {
      height: "100%",
      borderRadius: 2,
      backgroundColor: c.positive,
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
      borderTopColor: c.line,
    },
    billItemTitle: { fontSize: 13, fontWeight: "500", color: c.ink },
    billItemMeta: { fontSize: 11, color: c.muted },
    billItemAmount: {
      flexShrink: 1,
      fontSize: 13,
      fontWeight: "600",
      color: c.ink,
    },
    doodle: {
      ...StyleSheet.absoluteFillObject,
      width: "100%",
      height: "100%",
    },
    moreRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 2,
      paddingVertical: 10,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: c.line,
    },
    moreText: { fontSize: 12, fontWeight: "600", color: c.primary },
  });
