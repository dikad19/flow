import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useColors, useThemedStyles, type Colors } from "../lib/theme";
import {
  AreaChart,
  BarTrendChart,
  ChartCard,
  DayPoint,
  DonutChart,
  DonutItem,
  TrendPoint,
} from "./Charts";

// Sama dengan /wallets/new
const R = 6;
const TAB_H = 32;

type Tab = "cashflow" | "daily" | "category";

const TABS: {
  key: Tab;
  label: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  {
    key: "cashflow",
    label: "Arus kas",
    subtitle: "Pemasukan dan pengeluaran 6 bulan terakhir",
    icon: "stats-chart-outline",
  },
  {
    key: "daily",
    label: "Harian",
    subtitle: "Pengeluaran per hari",
    icon: "pulse-outline",
  },
  {
    key: "category",
    label: "Kategori",
    subtitle: "Ke mana uang Anda pergi",
    icon: "pie-chart-outline",
  },
];

export function InsightCard({
  monthTitle,
  currency,
  trend,
  days,
  categories,
}: {
  monthTitle: string;
  currency: string;
  trend: TrendPoint[];
  days: DayPoint[];
  categories: DonutItem[];
}) {
  const c = useColors();
  const styles = useThemedStyles(createStyles);
  const [tab, setTab] = useState<Tab>("category");
  const current = TABS.find((t) => t.key === tab)!;

  return (
    <ChartCard title={`Insight · ${monthTitle}`} subtitle={current.subtitle}>
      <View style={styles.segment} accessibilityRole="tablist">
        {TABS.map((t) => {
          const active = t.key === tab;
          return (
            <Pressable
              key={t.key}
              onPress={() => setTab(t.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={({ pressed }) => [
                styles.item,
                active && styles.itemActive,
                pressed && !active && { opacity: 0.7 },
              ]}
            >
              <Ionicons
                name={t.icon}
                size={14}
                color={active ? c.onPrimary : c.muted}
              />
              <Text
                style={[styles.text, active && styles.textActive]}
                numberOfLines={1}
              >
                {t.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {tab === "cashflow" ? (
        <BarTrendChart points={trend} currency={currency} />
      ) : null}
      {tab === "daily" ? (
        <AreaChart
          points={days}
          currency={currency}
          caption="Total pengeluaran bulan ini"
        />
      ) : null}
      {tab === "category" ? (
        <DonutChart
          items={categories}
          currency={currency}
          centerLabel="Pengeluaran"
        />
      ) : null}
    </ChartCard>
  );
}

/** Didefinisikan di level module supaya useThemedStyles (useMemo) stabil. */
const createStyles = (c: Colors) =>
  StyleSheet.create({
    segment: {
      flexDirection: "row",
      gap: 2,
      padding: 4,
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    item: {
      flex: 1,
      minHeight: TAB_H,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 4,
      paddingHorizontal: 4,
      borderRadius: R - 2,
    },
    itemActive: { backgroundColor: c.primary },
    text: { fontSize: 12, fontWeight: "500", color: c.muted },
    textActive: { color: c.onPrimary, fontWeight: "600" },
  });
