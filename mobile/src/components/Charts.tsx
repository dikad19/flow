import { MaterialCommunityIcons } from "@expo/vector-icons";
import { ReactNode, useMemo, useState } from "react";
import {
  GestureResponderEvent,
  LayoutChangeEvent,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { PieChart } from "react-native-gifted-charts";
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Path,
  Stop,
} from "react-native-svg";
import { useTranslation } from "react-i18next";
import { formatCompact } from "../lib/format";
import {
  colors,
  space,
  useColors,
  useThemedStyles,
  withAlpha,
  type Colors,
} from "../lib/theme";
import { useResolvedScheme } from "../lib/themeMode";
import { usePrivacy } from "../lib/privacy";

const R = 6;
const CHART_H = 150;
const AXIS_W = 40;
const PAD = 10; // ruang atas supaya garis & titik tidak terpotong
const PAD_B = 22; // ruang bawah: garis nol diangkat dari label tanggal
const GRID = [1, 0.5, 0];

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
const PALETTE_DARK = [
  "#8FAAE0",
  "#F5B335",
  "#34D399",
  "#F472B6",
  "#A78BFA",
  "#98A2B3",
];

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
      palette: scheme === "dark" ? PALETTE_DARK : CHART.palette,
    }),
    [c, scheme],
  );
}

function niceMax(max: number) {
  const half = max / 2;
  if (half <= 0) return 2;
  const exp = Math.pow(10, Math.floor(Math.log10(half)));
  const f = half / exp;
  const nf = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  return 2 * nf * exp;
}

const yOf = (ratio: number) => PAD + (1 - ratio) * (CHART_H - PAD - PAD_B);

/** Kurva halus monoton: tidak pernah melewati nilai titik datanya. */
function smoothPath(p: { x: number; y: number }[]) {
  if (p.length < 2) return "";
  const d = p.slice(1).map((q, i) => (q.y - p[i].y) / (q.x - p[i].x));
  const m = p.map((_, i) => {
    const a = d[i - 1] ?? d[0];
    const b = d[i] ?? d[d.length - 1];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  return p.slice(1).reduce((path, q, i) => {
    const h = (q.x - p[i].x) / 3;
    return `${path} C${p[i].x + h} ${p[i].y + m[i] * h} ${q.x - h} ${q.y - m[i + 1] * h} ${q.x} ${q.y}`;
  }, `M${p[0].x} ${p[0].y}`);
}

function YAxis({ max }: { max: number }) {
  const styles = useThemedStyles(createStyles);
  const { mask } = usePrivacy(); // sebelumnya: const { hidden } = usePrivacy();
  return (
    <View style={{ width: AXIS_W, height: CHART_H }}>
      {GRID.map((g) => (
        <Text
          key={g}
          style={[
            styles.axis,
            { position: "absolute", left: 0, width: AXIS_W, top: yOf(g) - 7 },
          ]}
        >
          {g === 0 ? "0" : mask(formatCompact(max * g))}
        </Text>
      ))}
    </View>
  );
}

function GridLines({
  width,
  baseline = true,
}: {
  width: number;
  baseline?: boolean;
}) {
  const c = useColors();
  return (
    <Svg width={width} height={CHART_H} style={StyleSheet.absoluteFill}>
      {GRID.filter((g) => baseline || g > 0).map((g) => (
        <Line
          key={g}
          x1={0}
          x2={width}
          y1={yOf(g)}
          y2={yOf(g)}
          stroke={c.line}
          strokeWidth={1}
          strokeDasharray={g ? "3 5" : undefined}
        />
      ))}
    </Svg>
  );
}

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
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  text: string;
}) {
  const c = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.empty}>
      <MaterialCommunityIcons name={icon} size={22} color={c.muted} />
      <Text style={styles.cardSub}>{text}</Text>
    </View>
  );
}

function Stat({
  tint,
  label,
  value,
}: {
  tint: string;
  label: string;
  value: string;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={[styles.stat, { backgroundColor: withAlpha(tint, 0.1) }]}>
      <View style={styles.statHead}>
        <View style={[styles.dot, { backgroundColor: tint }]} />
        <Text style={styles.axis}>{label}</Text>
      </View>
      <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </View>
  );
}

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
  const { t } = useTranslation();
  const chart = useChart();
  const styles = useThemedStyles(createStyles);
  const { money } = usePrivacy();
  const [w, setW] = useState(0);
  const [sel, setSel] = useState<number | null>(null);
  const n = points.length;
  const max = Math.max(0, ...points.flatMap((p) => [p.income, p.expense]));
  if (n === 0 || max === 0)
    return <Empty icon="chart-bar" text={t("charts.emptyData")} />;

  const idx = Math.min(sel ?? n - 1, n - 1);
  const current = points[idx];
  const top = niceMax(max);
  const barH = (v: number) => (v > 0 ? Math.max(3, yOf(0) - yOf(v / top)) : 0);

  return (
    <View style={{ gap: space.md }}>
      <View style={{ gap: 6 }} accessibilityLiveRegion="polite">
        <Text style={styles.periodTitle}>{current.title}</Text>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Stat
            tint={chart.income}
            label={t("charts.income")}
            value={money(current.income, currency)}
          />
          <Stat
            tint={chart.expense}
            label={t("charts.expense")}
            value={money(current.expense, currency)}
          />
        </View>
      </View>

      <View style={{ flexDirection: "row" }}>
        <YAxis max={top} />
        <View
          style={{ flex: 1 }}
          onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}
        >
          {w > 0 ? <GridLines width={w} /> : null}
          <View style={{ flexDirection: "row" }}>
            {points.map((p, i) => {
              const active = i === idx;
              return (
                <Pressable
                  key={p.key}
                  onPress={() => setSel(i)}
                  accessibilityRole="button"
                  accessibilityLabel={p.title}
                  accessibilityState={{ selected: active }}
                  style={{ flex: 1, alignItems: "center" }}
                >
                  <View
                    style={[styles.barGroup, { opacity: active ? 1 : 0.35 }]}
                  >
                    <View
                      style={[
                        styles.bar,
                        {
                          height: barH(p.income),
                          backgroundColor: chart.income,
                        },
                      ]}
                    />
                    <View
                      style={[
                        styles.bar,
                        {
                          height: barH(p.expense),
                          backgroundColor: chart.expense,
                        },
                      ]}
                    />
                  </View>
                  <Text style={[styles.xLabel, active && styles.xLabelOn]}>
                    {p.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </View>
  );
}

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
  color?: string;
}) {
  const { t } = useTranslation();
  const c = useColors();
  const styles = useThemedStyles(createStyles);
  const { money } = usePrivacy();
  const [w, setW] = useState(0);
  const [sel, setSel] = useState<number | null>(null);
  const lineColor = color ?? c.primary;

  const n = points.length;
  const total = points.reduce((s, p) => s + p.value, 0);
  const max = Math.max(0, ...points.map((p) => p.value));
  if (n === 0 || max === 0)
    return <Empty icon="pulse" text={t("charts.emptyExpense")} />;

  const top = niceMax(max);
  const inset = 6;
  const step = n > 1 ? (w - inset * 2) / (n - 1) : 0;
  const pts = points.map((p, i) => ({
    x: inset + i * step,
    y: yOf(Math.max(0, p.value) / top),
  }));
  const line = w > 0 ? smoothPath(pts) : "";
  const active = sel !== null && sel < n ? sel : null;
  const marker = pts[active ?? points.findIndex((p) => p.value === max)];
  const ticks = Array.from(
    new Set([0, Math.floor((n - 1) / 3), Math.floor(((n - 1) * 2) / 3), n - 1]),
  );
  const pick = (e: GestureResponderEvent) => {
    if (step > 0)
      setSel(
        Math.max(
          0,
          Math.min(n - 1, Math.round((e.nativeEvent.locationX - inset) / step)),
        ),
      );
  };

  return (
    <View style={{ gap: space.md }}>
      <View style={styles.summaryRow} accessibilityLiveRegion="polite">
        <View style={{ flex: 1 }}>
          <Text style={styles.summaryValue}>
            {money(active === null ? total : points[active].value, currency)}
          </Text>
          <Text style={styles.cardSub}>
            {active === null ? caption : points[active].title}
          </Text>
        </View>
        <Text style={styles.hint}>{t("charts.dragHint")}</Text>
      </View>

      <View style={{ flexDirection: "row" }}>
        <YAxis max={top} />
        <View style={{ flex: 1 }}>
          <View
            style={{ height: CHART_H }}
            onLayout={(e: LayoutChangeEvent) =>
              setW(e.nativeEvent.layout.width)
            }
            onStartShouldSetResponder={() => true}
            onResponderGrant={pick}
            onResponderMove={pick}
          >
            {w > 0 ? (
              <View pointerEvents="none">
                <GridLines width={w} baseline={false} />
                <Svg width={w} height={CHART_H}>
                  <Defs>
                    <LinearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
                      <Stop
                        offset="0"
                        stopColor={lineColor}
                        stopOpacity={0.28}
                      />
                      <Stop offset="1" stopColor={lineColor} stopOpacity={0} />
                    </LinearGradient>
                  </Defs>
                  {line ? (
                    <Path
                      d={`${line} L${pts[n - 1].x} ${yOf(0)} L${pts[0].x} ${yOf(0)} Z`}
                      fill="url(#areaFill)"
                    />
                  ) : null}
                  {line ? (
                    <Path
                      d={line}
                      fill="none"
                      stroke={lineColor}
                      strokeWidth={2.5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  ) : null}
                  {active !== null ? (
                    <Line
                      x1={marker.x}
                      x2={marker.x}
                      y1={PAD}
                      y2={yOf(0)}
                      stroke={withAlpha(lineColor, 0.35)}
                      strokeWidth={1}
                    />
                  ) : null}
                  <Circle
                    cx={marker.x}
                    cy={marker.y}
                    r={4.5}
                    fill={lineColor}
                    stroke={c.surface}
                    strokeWidth={2}
                  />
                </Svg>
              </View>
            ) : null}
          </View>

          <View style={{ height: 18 }}>
            {w > 0
              ? ticks.map((i) => (
                  <Text
                    key={points[i].key}
                    numberOfLines={1}
                    style={[
                      styles.axis,
                      {
                        position: "absolute",
                        top: 2,
                        width: 48,
                        left:
                          i === 0 ? 0 : i === n - 1 ? w - 48 : pts[i].x - 24,
                        textAlign:
                          i === 0 ? "left" : i === n - 1 ? "right" : "center",
                      },
                    ]}
                  >
                    {points[i].label}
                  </Text>
                ))
              : null}
          </View>
        </View>
      </View>
    </View>
  );
}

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
  centerLabel?: string;
}) {
  const { t } = useTranslation();
  const c = useColors();
  const styles = useThemedStyles(createStyles);
  const { money, mask } = usePrivacy();
  const [sel, setSel] = useState<string | null>(null);
  const total = items.reduce((s, i) => s + i.value, 0);
  if (total <= 0)
    return <Empty icon="chart-pie-outline" text={t("charts.emptyExpense")} />;

  const RADIUS = 82;
  const selected = items.find((i) => i.key === sel) ?? null;
  const toggle = (key: string) => setSel((cur) => (cur === key ? null : key));
  const data = items.map((item) => ({
    value: item.value,
    color:
      selected && selected.key !== item.key
        ? withAlpha(item.color, 0.3)
        : item.color,
    onPress: () => toggle(item.key),
  }));

  return (
    <View style={{ gap: space.md }}>
      <View style={{ alignItems: "center", paddingVertical: 6 }}>
        <PieChart
          data={data}
          donut
          radius={RADIUS}
          innerRadius={RADIUS - 16}
          innerCircleColor={c.surface}
          strokeWidth={3}
          strokeColor={c.surface}
          isAnimated
          centerLabelComponent={() => (
            <View style={styles.donutCenter}>
              <Text style={styles.axis} numberOfLines={1}>
                {selected ? selected.label : (centerLabel ?? t("charts.total"))}
              </Text>
              <Text
                style={styles.summaryValue}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {mask(formatCompact(selected ? selected.value : total))}
              </Text>
              {selected ? (
                <Text style={styles.axis}>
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
          const pct = (item.value / total) * 100;
          return (
            <Pressable
              key={item.key}
              onPress={() => toggle(item.key)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={[styles.legendRow, active && { backgroundColor: c.paper }]}
            >
              <View style={styles.legendHead}>
                <View style={[styles.dot, { backgroundColor: item.color }]} />
                <Text style={styles.legendName} numberOfLines={1}>
                  {item.label}
                </Text>
                <Text style={styles.axis}>{Math.round(pct)}%</Text>
                <Text style={styles.legendAmount} numberOfLines={1}>
                  {money(item.value, currency)}
                </Text>
              </View>
              <View style={styles.track}>
                <View
                  style={{
                    width: `${pct}%`,
                    height: "100%",
                    borderRadius: 2,
                    backgroundColor: item.color,
                  }}
                />
              </View>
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
      minHeight: CHART_H + 40,
      borderRadius: R,
      borderWidth: 1,
      borderStyle: "dashed",
      borderColor: c.line,
    },
    axis: { fontSize: 11, color: c.muted },
    periodTitle: { fontSize: 13, fontWeight: "600", color: c.ink },
    stat: { flex: 1, padding: 10, borderRadius: R, gap: 2 },
    statHead: { flexDirection: "row", alignItems: "center", gap: 6 },
    statValue: { fontSize: 15, fontWeight: "700", color: c.ink },
    dot: { width: 8, height: 8, borderRadius: 4 },
    barGroup: {
      height: CHART_H,
      flexDirection: "row",
      alignItems: "flex-end",
      gap: 3,
      paddingBottom: PAD_B,
    },
    bar: { width: 12, borderTopLeftRadius: 6, borderTopRightRadius: 6 },
    xLabel: { fontSize: 11, color: c.muted, height: 18 },
    xLabelOn: { color: c.ink, fontWeight: "600" },
    summaryRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: space.md,
    },
    summaryValue: {
      fontSize: 18,
      fontWeight: "700",
      color: c.ink,
      letterSpacing: -0.3,
    },
    hint: { fontSize: 11, color: c.placeholder, marginTop: 4 },
    donutCenter: {
      alignItems: "center",
      justifyContent: "center",
      maxWidth: 100,
    },
    legendRow: {
      gap: 6,
      paddingVertical: 8,
      paddingHorizontal: space.sm,
      borderRadius: R - 2,
    },
    legendHead: { flexDirection: "row", alignItems: "center", gap: space.sm },
    legendName: { flex: 1, fontSize: 13, fontWeight: "500", color: c.ink },
    legendAmount: {
      fontSize: 13,
      fontWeight: "600",
      color: c.ink,
      minWidth: 88,
      textAlign: "right",
    },
    track: {
      height: 4,
      borderRadius: 2,
      backgroundColor: c.track,
      marginLeft: 16,
    },
  });
