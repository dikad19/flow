import { StyleSheet, Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { formatMoney } from "../lib/format";
import {
  useColors,
  useThemedStyles,
  withAlpha,
  type Colors,
} from "../lib/theme";
import { Pulse } from "./Pulse";
import { usePrivacy } from "../lib/privacy";
// Sama dengan /wallets/new
const R = 6;

type Data = { income: number; expense: number; net: number; currency: string };

/** Ringkasan bulan: selisih, lalu pemasukan dan pengeluaran berdampingan. */
export function MonthSummary({
  data,
  loading,
}: {
  data?: Data | null;
  loading?: boolean;
}) {
  const { t } = useTranslation();
  const c = useColors();
  const s = useThemedStyles(createStyles);
  const { money, hidden } = usePrivacy();

  if (!data) {
    if (!loading) return null;
    return (
      <Pulse>
        <View style={s.card} accessibilityLabel={t("monthSummary.loading")}>
          <View style={[s.bar, { width: 100, height: 10 }]} />
          <View style={[s.bar, { width: 150, height: 22, marginTop: 8 }]} />
          <View style={s.divider} />
          <View style={s.stats}>
            <View style={[s.bar, { flex: 1, height: 28 }]} />
            <View style={s.vline} />
            <View style={[s.bar, { flex: 1, height: 28 }]} />
          </View>
        </View>
      </Pulse>
    );
  }

  const { income, expense, net, currency } = data;
  const sign = net > 0 ? "+" : net < 0 ? "-" : "";
  const netColor = net > 0 ? c.positive : net < 0 ? c.error : c.ink;

  return (
    <View style={s.card}>
      <Text style={s.label}>{t("monthSummary.net")}</Text>
      <Text
        style={[s.net, { color: netColor }]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {hidden ? "" : sign}
        {money(Math.abs(net), currency)}
      </Text>

      <View style={s.divider} />

      <View style={s.stats}>
        <Stat
          icon="arrow-down"
          tint={c.positive}
          label={t("monthSummary.income")}
          value={money(income, currency)}
        />
        <View style={s.vline} />
        <Stat
          icon="arrow-up"
          tint={c.error}
          label={t("monthSummary.expense")}
          value={money(expense, currency)}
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
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  tint: string;
  label: string;
  value: string;
}) {
  const s = useThemedStyles(createStyles);
  return (
    <View style={s.stat}>
      <View style={[s.statIcon, { backgroundColor: withAlpha(tint, 0.1) }]}>
        <MaterialCommunityIcons name={icon} size={14} color={tint} />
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

/** Didefinisikan di level module supaya useThemedStyles (useMemo) stabil. */
const createStyles = (c: Colors) =>
  StyleSheet.create({
    card: {
      padding: 14,
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    label: { fontSize: 12, color: c.muted },
    net: {
      marginTop: 2,
      fontSize: 22,
      lineHeight: 28,
      fontWeight: "700",
      letterSpacing: -0.3,
    },
    divider: {
      height: StyleSheet.hairlineWidth,
      marginVertical: 12,
      backgroundColor: c.line,
    },
    stats: { flexDirection: "row", alignItems: "center" },
    vline: {
      width: StyleSheet.hairlineWidth,
      alignSelf: "stretch",
      marginHorizontal: 12,
      backgroundColor: c.line,
    },
    stat: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8 },
    statIcon: {
      width: 28,
      height: 28,
      borderRadius: R - 2,
      alignItems: "center",
      justifyContent: "center",
    },
    statTexts: { flex: 1 },
    statLabel: { fontSize: 11, color: c.muted },
    statValue: {
      marginTop: 1,
      fontSize: 13,
      fontWeight: "600",
      color: c.ink,
    },
    bar: { borderRadius: R - 2, backgroundColor: c.track },
  });
