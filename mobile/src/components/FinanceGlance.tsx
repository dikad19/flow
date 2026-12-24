import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { Budget, DebtList, Goal } from "../lib/finance";
import { formatMoney } from "../lib/format";
import { useColors, useThemedStyles, type Colors } from "../lib/theme";
import { categoryLabel } from "./CategoryGlyph";

const R = 6;
const WARN = "#F79009";

type RowProps = {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  title: string;
  sub: string;
  subColor?: string;
  ratio?: number;
  barColor?: string;
  onPress: () => void;
};

function Row({
  icon,
  title,
  sub,
  subColor,
  ratio,
  barColor,
  onPress,
}: RowProps) {
  const c = useColors();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${sub}`}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.8 }]}
    >
      <View style={styles.icon}>
        <MaterialCommunityIcons name={icon} size={16} color={c.primary} />
      </View>
      <View style={styles.texts}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        <Text
          style={[styles.sub, subColor ? { color: subColor } : null]}
          numberOfLines={1}
        >
          {sub}
        </Text>
        {ratio !== undefined ? (
          <View style={styles.track}>
            <View
              style={[
                styles.fill,
                {
                  width: `${Math.min(1, ratio) * 100}%`,
                  backgroundColor: barColor ?? c.primary,
                },
              ]}
            />
          </View>
        ) : null}
      </View>
      <MaterialCommunityIcons
        name="chevron-right"
        size={16}
        color={c.placeholder}
      />
    </Pressable>
  );
}

export function FinanceGlance({
  budgets,
  goals,
  debts,
  onBudgets,
  onGoals,
  onDebts,
}: {
  budgets?: Budget[] | null;
  goals?: Goal[] | null;
  debts?: DebtList | null;
  onBudgets: () => void;
  onGoals: () => void;
  onDebts: () => void;
}) {
  const c = useColors();
  const styles = useThemedStyles(makeStyles);

  // Anggaran: yang paling kritis
  const worst = (budgets ?? []).reduce<Budget | null>(
    (m, b) => (!m || b.ratio > m.ratio ? b : m),
    null,
  );
  const alerts = (budgets ?? []).filter((b) => b.status !== "OK").length;

  // Target: aktif teratas (backend sudah urut prioritas)
  const goal = (goals ?? []).find((g) => g.status === "ACTIVE") ?? null;

  // Utang
  const activeDebts = (debts?.items ?? []).filter(
    (d) => d.status === "ACTIVE" || d.status === "OVERDUE",
  );
  const overdue = activeDebts.filter((d) => d.status === "OVERDUE").length;
  const hasDebt = activeDebts.some((d) => d.type === "DEBT");
  const nextDue = activeDebts
    .filter((d) => d.type === "DEBT" && d.status === "ACTIVE" && d.dueDate)
    .sort((a, b) => +new Date(a.dueDate!) - +new Date(b.dueDate!))[0];

  if (!worst && !goal && activeDebts.length === 0) return null;

  const budgetColor =
    worst?.status === "OVER"
      ? c.error
      : worst?.status === "WARNING"
        ? WARN
        : c.primary;

  return (
    <View style={styles.card}>
      {worst ? (
        <Row
          icon="chart-pie-outline"
          title={`Anggaran ${worst.category ? categoryLabel(worst.category.name) : "total"}`}
          sub={
            worst.status === "OVER"
              ? `Melebihi ${formatMoney(-worst.remaining)}`
              : `${Math.round(worst.ratio * 100)}% terpakai${
                  alerts > 1 ? ` - ${alerts} perlu dicek` : ""
                }`
          }
          subColor={worst.status === "OK" ? undefined : budgetColor}
          ratio={worst.ratio}
          barColor={budgetColor}
          onPress={onBudgets}
        />
      ) : null}

      {worst && (goal || activeDebts.length > 0) ? (
        <View style={styles.line} />
      ) : null}

      {activeDebts.length > 0 ? (
        <Row
          icon="swap-horizontal"
          title={
            hasDebt
              ? `Sisa utang ${formatMoney(debts?.summary.totalDebt ?? 0)}`
              : `Piutang ${formatMoney(debts?.summary.totalReceivable ?? 0)}`
          }
          sub={
            overdue > 0
              ? `${overdue} lewat jatuh tempo`
              : nextDue?.dueDate
                ? `${nextDue.counterpartyName} - jatuh tempo ${new Date(
                    nextDue.dueDate,
                  ).toLocaleDateString("id-ID", {
                    day: "numeric",
                    month: "short",
                  })}`
                : `${activeDebts.length} catatan aktif`
          }
          subColor={overdue > 0 ? c.error : undefined}
          onPress={onDebts}
        />
      ) : null}

      {activeDebts.length > 0 && goal ? <View style={styles.line} /> : null}

      {goal ? (
        <Row
          icon="flag-outline"
          title={`${goal.emoji ?? "🎯"} ${goal.name}`}
          sub={`${Math.round(goal.ratio * 100)}% - kurang ${formatMoney(goal.remaining)}`}
          ratio={goal.ratio}
          onPress={onGoals}
        />
      ) : null}
    </View>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    card: {
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
      overflow: "hidden",
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 14,
      paddingVertical: 12,
    },
    icon: {
      width: 32,
      height: 32,
      borderRadius: R - 2,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.primarySoft,
    },
    texts: { flex: 1, gap: 2, minWidth: 0 },
    title: { fontSize: 13, fontWeight: "600", color: c.ink },
    sub: { fontSize: 12, color: c.muted },
    track: {
      marginTop: 4,
      height: 4,
      borderRadius: 2,
      backgroundColor: c.track,
      overflow: "hidden",
    },
    fill: { height: 4, borderRadius: 2 },
    line: { height: StyleSheet.hairlineWidth, backgroundColor: c.line },
  });
