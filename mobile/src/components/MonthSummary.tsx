import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { formatMoney } from "../lib/format";
import { colors, withAlpha } from "../lib/theme";
import { Pulse } from "./Pulse";

type Data = { income: number; expense: number; net: number; currency: string };

/** Ringkasan bulan: selisih besar, lalu pemasukan dan pengeluaran berdampingan. */
export function MonthSummary({
  data,
  loading,
}: {
  data?: Data | null;
  loading?: boolean;
}) {
  if (!data) {
    if (!loading) return null;
    return (
      <Pulse>
        <View style={s.card} accessibilityLabel="Memuat ringkasan bulan">
          <View style={[s.bar, { width: 110, height: 12 }]} />
          <View style={[s.bar, { width: 180, height: 28, marginTop: 10 }]} />
          <View style={s.divider} />
          <View style={s.stats}>
            <View style={[s.bar, { flex: 1, height: 32 }]} />
            <View style={s.vline} />
            <View style={[s.bar, { flex: 1, height: 32 }]} />
          </View>
        </View>
      </Pulse>
    );
  }

  const { income, expense, net, currency } = data;
  const sign = net > 0 ? "+" : net < 0 ? "-" : "";
  const netColor =
    net > 0 ? colors.positive : net < 0 ? colors.error : colors.ink;

  return (
    <View style={s.card}>
      <Text style={s.label}>Selisih bulan ini</Text>
      <Text
        style={[s.net, { color: netColor }]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {sign}
        {formatMoney(Math.abs(net), currency)}
      </Text>

      <View style={s.divider} />

      <View style={s.stats}>
        <Stat
          icon="arrow-down"
          tint={colors.positive}
          label="Pemasukan"
          value={formatMoney(income, currency)}
        />
        <View style={s.vline} />
        <Stat
          icon="arrow-up"
          tint={colors.error}
          label="Pengeluaran"
          value={formatMoney(expense, currency)}
        />
      </View>
    </View>
  );
}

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
  return (
    <View style={s.stat}>
      <View style={[s.statIcon, { backgroundColor: withAlpha(tint, 0.1) }]}>
        <Ionicons name={icon} size={16} color={tint} />
      </View>
      <View style={s.statTexts}>
        <Text style={s.statLabel}>{label}</Text>
        <Text style={s.statValue} numberOfLines={1}>
          {value}
        </Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  label: { fontSize: 13, color: colors.muted },
  net: {
    marginTop: 4,
    fontSize: 30,
    lineHeight: 36,
    fontWeight: "800",
    letterSpacing: -0.5,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 14,
    backgroundColor: colors.line,
  },
  stats: { flexDirection: "row", alignItems: "center" },
  vline: {
    width: StyleSheet.hairlineWidth,
    alignSelf: "stretch",
    marginHorizontal: 12,
    backgroundColor: colors.line,
  },
  stat: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10 },
  statIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  statTexts: { flex: 1 },
  statLabel: { fontSize: 12, color: colors.muted },
  statValue: {
    marginTop: 1,
    fontSize: 14,
    fontWeight: "700",
    color: colors.ink,
  },
  bar: { borderRadius: 6, backgroundColor: colors.track },
});
