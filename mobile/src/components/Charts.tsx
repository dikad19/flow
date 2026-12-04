import { Ionicons } from "@expo/vector-icons";
import { ReactNode, useMemo, useState } from "react";
import {
  LayoutChangeEvent,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { BarChart, LineChart, PieChart } from "react-native-gifted-charts";
import { useTranslation } from "react-i18next";
import { formatCompact, formatMoney } from "../lib/format";
import {
  colors,
  space,
  useColors,
  useThemedStyles,
  withAlpha,
  type Colors,
} from "../lib/theme";
import { useResolvedScheme } from "../lib/themeMode";

// Sama dengan /wallets/new
const R = 6;
// Satu tinggi untuk semua grafik supaya pindah tab tidak melompat
const CHART_H = 140;
const LABEL_H = 18;
const CHART_BOX = CHART_H + 40;
// Lebar kolom label sumbu Y
const AXIS_W = 40;

/** @deprecated Statis (selalu light). Di komponen pakai `useChart()`. */
export const CHART = {
  income: "#12B76A",
  incomeTop: "#6CE9A6",
  expense: colors.primary,
  expenseTop: "#5C84BA",
  track: "#F2F4F7",
  highlight: "#F7F8FA",
  palette: ["#1F3A5F", "#F5B335", "#12B76A", "#E5509A", "#7A5AF8", "#98A2B3"],
};

const PALETTE_LIGHT = CHART.palette;
// Warna pertama dulu navy gelap (#1F3A5F): hilang di atas surface gelap
const PALETTE_DARK = [
  "#8FAAE0",
  "#F5B335",
  "#34D399",
  "#F472B6",
  "#A78BFA",
  "#98A2B3",
];

/** Warna grafik yang ikut tema. Pakai ini juga untuk `DonutItem.color` di pemanggil. */
export function useChart() {
  const c = useColors();
  const scheme = useResolvedScheme();
  return useMemo(
    () => ({
      income: "#12B76A",
      incomeTop: "#6CE9A6",
      expense: c.primary,
      expenseTop: "#5C84BA",
      track: c.track,
      highlight: c.paper,
      palette: scheme === "dark" ? PALETTE_DARK : PALETTE_LIGHT,
    }),
    [c, scheme],
  );
}

/** Bulatkan batas atas ke angka "bulat" agar label sumbu Y rapi. */
function niceCeil(x: number) {
  if (x <= 0) return 1;
  const exp = Math.pow(10, Math.floor(Math.log10(x)));
  const f = x / exp;
  const nf = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  return nf * exp;
}

const SECTIONS = 2;
const niceMax = (max: number) => SECTIONS * niceCeil(max / SECTIONS);

/* Properti sumbu & garis bantu yang dipakai semua grafik */
const makeAxisProps = (c: Colors) => ({
  noOfSections: SECTIONS,
  yAxisThickness: 0,
  yAxisLabelWidth: AXIS_W,
  yAxisTextStyle: { fontSize: 10, color: c.muted },
  formatYLabel: (label: string) => {
    const n = Number(label);
    return n > 0 ? formatCompact(n) : "0";
  },
  xAxisThickness: 1,
  xAxisColor: c.line,
  rulesType: "dashed" as const,
  rulesColor: c.line,
  dashWidth: 3,
  dashGap: 5,
  disableScroll: true,
});

/* ---------- Pembungkus kartu ---------- */

export function ChartCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.card}>
      <View style={{ gap: 2 }}>
        <Text style={styles.cardTitle}>{title}</Text>
        {subtitle ? <Text style={styles.cardSub}>{subtitle}</Text> : null}
      </View>
      {children}
    </View>
  );
}

function Empty({
  icon,
  text,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  text: string;
}) {
  const c = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.empty}>
      <Ionicons name={icon} size={20} color={c.muted} />
      <Text style={styles.emptyText}>{text}</Text>
    </View>
  );
}

/* ---------- Ringkasan dua angka (legenda sekaligus) ---------- */

function Stat({
  icon,
  tint,
  label,
  value,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  tint: string;
  label: string;
  value: string;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.stat}>
      <View
        style={[styles.statIcon, { backgroundColor: withAlpha(tint, 0.12) }]}
      >
        <Ionicons name={icon} size={14} color={tint} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.statLabel}>{label}</Text>
        <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </Text>
      </View>
    </View>
  );
}

/* ---------- 1. Bar: pemasukan vs pengeluaran per bulan ---------- */

export type TrendPoint = {
  key: string;
  label: string; // "Nov"
  title: string; // "November 2026"
  income: number;
  expense: number;
};

export function BarTrendChart({
  points,
  currency,
}: {
  points: TrendPoint[];
  currency: string;
}) {
  // Semua hook di atas, sebelum early return
  const { t } = useTranslation();
  const c = useColors();
  const chart = useChart();
  const styles = useThemedStyles(createStyles);
  const [w, setW] = useState(0);
  const [sel, setSel] = useState<number | null>(null);

  const n = points.length;
  const idx = Math.min(sel ?? n - 1, n - 1);
  const current = points[idx];
  const max = Math.max(0, ...points.flatMap((p) => [p.income, p.expense]));

  if (n === 0 || max === 0)
    return <Empty icon="bar-chart-outline" text={t("charts.emptyData")} />;

  const plotW = Math.max(0, w - AXIS_W - 0);
  const gw = plotW / n;
  const bw = Math.max(8, Math.min(14, gw * 0.5));
  const inner = 3;
  const groupW = bw * 2 + inner;
  const between = Math.max(4, gw - groupW);

  const data = points.flatMap((p, i) => {
    const active = i === idx;
    const pick = () => setSel(i);
    return [
      {
        value: p.income,
        label: p.label,
        labelWidth: groupW,
        labelTextStyle: {
          fontSize: 11,
          color: active ? c.ink : c.muted,
          fontWeight: active ? ("500" as const) : ("400" as const),
        },
        spacing: inner,
        frontColor: active ? chart.income : withAlpha(chart.income, 0.4),
        onPress: pick,
      },
      {
        value: p.expense,
        spacing: between,
        frontColor: active ? chart.expense : withAlpha(chart.expense, 0.4),
        onPress: pick,
      },
    ];
  });

  return (
    <View style={{ gap: space.md }}>
      <View style={{ gap: 0 }} accessibilityLiveRegion="polite">
        <Text style={styles.periodTitle}>{current.title}</Text>
        <View style={styles.statBox}>
          <Stat
            icon="arrow-down"
            tint={chart.income}
            label={t("charts.income")}
            value={formatMoney(current.income, currency)}
          />
          <View style={styles.statLine} />
          <Stat
            icon="arrow-up"
            tint={chart.expense}
            label={t("charts.expense")}
            value={formatMoney(current.expense, currency)}
          />
        </View>
      </View>

      <View
        style={{ minHeight: CHART_BOX }}
        onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}
      >
        {w > 0 ? (
          <BarChart
            {...makeAxisProps(c)}
            data={data}
            width={plotW}
            height={CHART_H}
            maxValue={niceMax(max)}
            barWidth={bw}
            initialSpacing={Math.max(0, (gw - groupW) / 5)}
            endSpacing={0}
            barBorderTopLeftRadius={3}
            barBorderTopRightRadius={3}
            isAnimated={true}
          />
        ) : null}
      </View>
    </View>
  );
}

/* ---------- 2. Area: tren harian ---------- */

export type DayPoint = {
  key: string;
  label: string;
  title: string;
  value: number;
};

export function AreaChart({
  points,
  currency,
  caption,
  color,
}: {
  points: DayPoint[];
  currency: string;
  caption: string;
  /** Default: `primary` tema aktif */
  color?: string;
}) {
  const { t } = useTranslation();
  const c = useColors();
  const styles = useThemedStyles(createStyles);
  const [w, setW] = useState(0);
  const lineColor = color ?? c.primary;

  const n = points.length;
  const total = points.reduce((s, p) => s + p.value, 0);
  const max = Math.max(0, ...points.map((p) => p.value));

  if (n === 0 || max === 0)
    return <Empty icon="pulse-outline" text={t("charts.emptyExpense")} />;

  const plotW = Math.max(0, w - AXIS_W - 8);
  const spacing = n > 1 ? plotW / (n - 1) : 0;

  // Geser halus jika label masih meleset (positif = ke kanan)
  const X_SHIFT = 0;
  const LW = 48;

  const ticks = Array.from(
    new Set([0, Math.floor((n - 1) / 3), Math.floor(((n - 1) * 2) / 3), n - 1]),
  );

  // Tanpa label di data: label digambar sendiri di bawah
  const data = points.map((p) => ({ value: p.value, title: p.title }));

  return (
    <View style={{ gap: space.md }}>
      <View style={styles.summaryRow} accessibilityLiveRegion="polite">
        <View style={{ flex: 1 }}>
          <Text style={styles.summaryValue}>
            {formatMoney(total, currency)}
          </Text>
          <Text style={styles.summaryTitle}>{caption}</Text>
        </View>
        <Text style={styles.hint}>{t("charts.dragHint")}</Text>
      </View>

      <View
        style={{ minHeight: CHART_BOX }}
        onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}
      >
        {w > 0 ? (
          <>
            <LineChart
              {...makeAxisProps(c)}
              data={data}
              areaChart
              curved
              width={plotW}
              height={CHART_H}
              xAxisLabelsHeight={0}
              maxValue={niceMax(max)}
              spacing={spacing}
              initialSpacing={0}
              endSpacing={0}
              color={lineColor}
              thickness={2}
              hideDataPoints
              startFillColor={lineColor}
              endFillColor={lineColor}
              startOpacity={0.22}
              endOpacity={0}
              isAnimated={true}
              pointerConfig={{
                pointerStripColor: withAlpha(lineColor, 0.3),
                pointerStripWidth: 1,
                pointerColor: lineColor,
                radius: 4,
                pointerLabelWidth: 132,
                pointerLabelHeight: 48,
                autoAdjustPointerLabelPosition: true,
                pointerLabelComponent: (items: any[]) => (
                  <View style={styles.tooltip}>
                    <Text style={styles.tooltipTitle} numberOfLines={1}>
                      {items[0]?.title}
                    </Text>
                    <Text style={styles.tooltipValue} numberOfLines={1}>
                      {formatMoney(items[0]?.value ?? 0, currency)}
                    </Text>
                  </View>
                ),
              }}
            />

            {/* Label sumbu X, tepat di bawah titik datanya */}
            <View
              style={{
                height: LABEL_H,
                marginLeft: AXIS_W + X_SHIFT,
                width: plotW,
              }}
            >
              {ticks.map((i) => {
                const first = i === 0;
                const last = i === n - 1;
                const x = i * spacing;
                return (
                  <Text
                    key={points[i].key}
                    numberOfLines={1}
                    style={{
                      position: "absolute",
                      top: 4,
                      width: LW,
                      left: first ? 0 : last ? plotW - LW : x - LW / 2,
                      textAlign: first ? "left" : last ? "right" : "center",
                      fontSize: 11,
                      color: c.muted,
                    }}
                  >
                    {points[i].label}
                  </Text>
                );
              })}
            </View>
          </>
        ) : null}
      </View>
    </View>
  );
}

/* ---------- 3. Donut: komposisi kategori ---------- */

export type DonutItem = {
  key: string;
  label: string;
  value: number;
  color: string;
};

export function DonutChart({
  items,
  currency,
  centerLabel,
}: {
  items: DonutItem[];
  currency: string;
  /** Default: `t("charts.total")` */
  centerLabel?: string;
}) {
  const { t } = useTranslation();
  const c = useColors();
  const styles = useThemedStyles(createStyles);
  const [sel, setSel] = useState<string | null>(null);
  const total = items.reduce((s, i) => s + i.value, 0);
  if (total <= 0)
    return <Empty icon="pie-chart-outline" text={t("charts.emptyExpense")} />;

  const RADIUS = 78;
  const THICK = 18;
  const selected = items.find((i) => i.key === sel) ?? null;
  const toggle = (key: string) => setSel((cur) => (cur === key ? null : key));
  const defaultCenter = centerLabel ?? t("charts.total");

  const data = items.map((item) => ({
    value: item.value,
    color:
      selected && selected.key !== item.key
        ? withAlpha(item.color, 0.3)
        : item.color,
    focused: selected?.key === item.key,
    onPress: () => toggle(item.key),
  }));

  return (
    <View style={{ gap: space.md }}>
      <View style={{ alignItems: "center", paddingVertical: 6 }}>
        <PieChart
          data={data}
          donut
          radius={RADIUS}
          innerRadius={RADIUS - THICK}
          innerCircleColor={c.surface}
          strokeWidth={2}
          strokeColor={c.surface}
          extraRadius={4}
          isAnimated={true}
          centerLabelComponent={() => (
            <View style={styles.donutCenter}>
              <Text style={styles.donutLabel} numberOfLines={1}>
                {selected ? selected.label : defaultCenter}
              </Text>
              <Text
                style={styles.donutValue}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {formatCompact(selected ? selected.value : total)}
              </Text>
              {selected ? (
                <Text style={styles.donutLabel}>
                  {Math.round((selected.value / total) * 100)}%
                </Text>
              ) : null}
            </View>
          )}
        />
      </View>

      <View style={{ gap: 2 }}>
        {items.map((item) => {
          const active = selected?.key === item.key;
          return (
            <Pressable
              key={item.key}
              onPress={() => toggle(item.key)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={[styles.legendRow, active && { backgroundColor: c.paper }]}
            >
              <View style={[styles.swatch, { backgroundColor: item.color }]} />
              <Text style={styles.legendName} numberOfLines={1}>
                {item.label}
              </Text>
              <Text style={styles.legendPct}>
                {Math.round((item.value / total) * 100)}%
              </Text>
              <Text style={styles.legendAmount} numberOfLines={1}>
                {formatMoney(item.value, currency)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Didefinisikan di level module supaya useThemedStyles (useMemo) stabil. */
const createStyles = (c: Colors) =>
  StyleSheet.create({
    card: {
      backgroundColor: c.surface,
      borderColor: c.line,
      borderWidth: 1,
      borderRadius: R,
      padding: 14,
      gap: space.md,
    },
    cardTitle: { fontSize: 14, fontWeight: "600", color: c.ink },
    cardSub: { fontSize: 12, color: c.muted },

    empty: {
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      minHeight: CHART_BOX,
      borderRadius: R,
      borderWidth: 1,
      borderStyle: "dashed",
      borderColor: c.line,
    },
    emptyText: { fontSize: 12, color: c.muted },

    /* ringkasan */
    periodTitle: { fontSize: 13, fontWeight: "600", color: c.ink },
    statBox: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 8,
      paddingHorizontal: 10,
      borderRadius: R,
      backgroundColor: c.paper,
    },
    stat: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8 },
    statIcon: {
      width: 24,
      height: 24,
      borderRadius: R - 2,
      alignItems: "center",
      justifyContent: "center",
    },
    statLabel: { fontSize: 11, color: c.muted },
    statValue: { fontSize: 13, fontWeight: "600", color: c.ink },
    statLine: {
      width: StyleSheet.hairlineWidth,
      alignSelf: "stretch",
      marginHorizontal: 10,
      backgroundColor: c.line,
    },

    summaryRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: space.md,
    },
    summaryTitle: { fontSize: 12, color: c.muted, marginTop: 1 },
    summaryValue: {
      fontSize: 18,
      fontWeight: "700",
      color: c.ink,
      letterSpacing: -0.3,
    },
    hint: { fontSize: 11, color: c.placeholder, marginTop: 4 },

    /* tooltip grafik harian: latar = ink, teks = paper, jadi selalu kontras */
    tooltip: {
      paddingVertical: 6,
      paddingHorizontal: 10,
      borderRadius: R,
      backgroundColor: c.ink,
      gap: 1,
    },
    tooltipTitle: { fontSize: 11, color: withAlpha("#FFFFFF", 0) && c.muted },
    tooltipValue: { fontSize: 13, fontWeight: "600", color: c.paper },

    /* donut */
    donutCenter: {
      alignItems: "center",
      justifyContent: "center",
      maxWidth: 90,
    },
    donutLabel: { fontSize: 11, color: c.muted },
    donutValue: {
      fontSize: 18,
      fontWeight: "700",
      color: c.ink,
      letterSpacing: -0.3,
    },

    legendRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: space.sm,
      paddingVertical: 7,
      paddingHorizontal: space.sm,
      borderRadius: R - 2,
    },
    swatch: { width: 8, height: 8, borderRadius: 2 },
    legendName: { flex: 1, fontSize: 13, fontWeight: "500", color: c.ink },
    legendPct: {
      fontSize: 12,
      color: c.muted,
      width: 36,
      textAlign: "right",
    },
    legendAmount: {
      fontSize: 13,
      fontWeight: "600",
      color: c.ink,
      minWidth: 88,
      textAlign: "right",
    },
  });
