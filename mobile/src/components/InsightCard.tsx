import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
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

// Teks label & subtitle diambil dari i18n: insight.tabs.<key>.label / .subtitle
const TABS: { key: Tab; icon: keyof typeof MaterialCommunityIcons.glyphMap }[] =
  [
    { key: "cashflow", icon: "chart-bar" },
    { key: "daily", icon: "pulse" },
    { key: "category", icon: "chart-pie" },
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
  const { t } = useTranslation();
  const c = useColors();
  const styles = useThemedStyles(createStyles);
  const [tab, setTab] = useState<Tab>("category");

  return (
    <ChartCard
      title={t("insight.title", { month: monthTitle })}
      subtitle={t(`insight.tabs.${tab}.subtitle`)}
    >
      <View style={styles.segment} accessibilityRole="tablist">
        {TABS.map((tb) => {
          const active = tb.key === tab;
          return (
            <Pressable
              key={tb.key}
              onPress={() => setTab(tb.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={({ pressed }) => [
                styles.item,
                active && styles.itemActive,
                pressed && !active && { opacity: 0.7 },
              ]}
            >
              <MaterialCommunityIcons
                name={tb.icon}
                size={14}
                color={active ? c.onPrimary : c.muted}
              />
              <Text
                style={[styles.text, active && styles.textActive]}
                numberOfLines={1}
              >
                {t(`insight.tabs.${tb.key}.label`)}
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
          caption={t("insight.dailyCaption")}
        />
      ) : null}
      {tab === "category" ? (
        <DonutChart
          items={categories}
          currency={currency}
          centerLabel={t("insight.centerLabel")}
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
