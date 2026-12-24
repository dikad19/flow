import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { Budget } from "../lib/finance";
import { formatMoney } from "../lib/format";
import { useColors, useThemedStyles, type Colors } from "../lib/theme";
import { categoryLabel } from "./CategoryGlyph";

const R = 6;
const WARN = "#F79009";

export function BudgetGlance({
  budgets,
  onPress,
}: {
  budgets?: Budget[] | null;
  onPress: () => void;
}) {
  const c = useColors();
  const styles = useThemedStyles(makeStyles);

  const list = budgets ?? [];
  const worst = list.reduce<Budget | null>(
    (m, b) => (!m || b.ratio > m.ratio ? b : m),
    null,
  );
  if (!worst) return null;

  const alerts = list.filter((b) => b.status !== "OK").length;
  const color =
    worst.status === "OVER"
      ? c.error
      : worst.status === "WARNING"
        ? WARN
        : c.primary;
  const title = `Anggaran ${
    worst.category ? categoryLabel(worst.category.name) : "total"
  }`;
  const sub =
    worst.status === "OVER"
      ? `Melebihi ${formatMoney(-worst.remaining)}`
      : `${Math.round(worst.ratio * 100)}% terpakai - sisa ${formatMoney(worst.remaining)}`;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${sub}`}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
    >
      <View style={styles.icon}>
        <MaterialCommunityIcons
          name="chart-pie-outline"
          size={16}
          color={c.primary}
        />
      </View>
      <View style={styles.texts}>
        <View style={styles.titleRow}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          {alerts > 1 ? (
            <Text style={[styles.alert, { color }]}>{alerts} perlu dicek</Text>
          ) : null}
        </View>
        <Text
          style={[styles.sub, worst.status !== "OK" && { color }]}
          numberOfLines={1}
        >
          {sub}
        </Text>
        <View style={styles.track}>
          <View
            style={[
              styles.fill,
              {
                width: `${Math.min(1, worst.ratio) * 100}%`,
                backgroundColor: color,
              },
            ]}
          />
        </View>
      </View>
      <MaterialCommunityIcons
        name="chevron-right"
        size={16}
        color={c.placeholder}
      />
    </Pressable>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    card: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 14,
      paddingVertical: 12,
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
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
    titleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    title: { flexShrink: 1, fontSize: 13, fontWeight: "600", color: c.ink },
    alert: { fontSize: 11, fontWeight: "600" },
    sub: { fontSize: 12, color: c.muted },
    track: {
      marginTop: 4,
      height: 4,
      borderRadius: 2,
      backgroundColor: c.track,
      overflow: "hidden",
    },
    fill: { height: 4, borderRadius: 2 },
  });
