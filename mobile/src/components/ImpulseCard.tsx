import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { categoryLabel } from "./CategoryGlyph";
import { ChartCard } from "./Charts";
import type { Dashboard } from "../lib/finance";
import { usePrivacy } from "../lib/privacy";
import {
  space,
  useColors,
  useThemedStyles,
  withAlpha,
  type Colors,
} from "../lib/theme";

const R = 6;

export function ImpulseCard({
  impulse,
  saved,
  currency,
  onPress,
}: {
  impulse: Dashboard["impulse"];
  saved: Dashboard["saved"];
  currency: string;
  onPress?: () => void;
}) {
  const { t } = useTranslation();
  const c = useColors();
  const styles = useThemedStyles(createStyles);
  const { money } = usePrivacy();

  const pct = Math.min(100, Math.max(0, impulse.percent));
  const warn = pct >= 30; // ambang awal: sepertiga pengeluaran spontan dianggap tinggi
  const tone = warn ? c.warning : c.primary;

  return (
    <ChartCard title={t("impulse.title")} subtitle={t("impulse.subtitle")}>
      {impulse.count === 0 ? (
        <Text style={styles.empty}>{t("impulse.empty")}</Text>
      ) : (
        <>
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.big} numberOfLines={1} adjustsFontSizeToFit>
                {money(impulse.amount, currency)}
              </Text>
              <Text style={styles.sub}>
                {t("impulse.summary", {
                  count: impulse.count,
                  pct: impulse.percent,
                })}
              </Text>
            </View>
          </View>

          <View style={styles.track}>
            <View
              style={[styles.fill, { width: `${pct}%`, backgroundColor: tone }]}
            />
          </View>

          {impulse.top.length > 0 ? (
            <View style={{ gap: 2 }}>
              <Text style={styles.label}>{t("impulse.top")}</Text>
              {impulse.top.map((r) => (
                <View key={r.categoryId ?? "none"} style={styles.topRow}>
                  <Text style={styles.topName} numberOfLines={1}>
                    {categoryLabel(r.name)}
                  </Text>
                  <Text style={styles.topAmount} numberOfLines={1}>
                    {money(r.amount, currency)}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
        </>
      )}

      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        style={({ pressed }) => [styles.saved, pressed && { opacity: 0.8 }]}
      >
        <View style={styles.savedIcon}>
          <MaterialCommunityIcons
            name="piggy-bank-outline"
            size={16}
            color={c.positive}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.label}>{t("impulse.saved")}</Text>
          <Text style={styles.savedValue} numberOfLines={1}>
            {money(saved.month, currency)}
          </Text>
          <Text style={styles.sub}>
            {t("impulse.savedTotal", { count: saved.totalCount })}
            {" - "}
            {money(saved.total, currency)}
          </Text>
        </View>
        <MaterialCommunityIcons
          name="chevron-right"
          size={16}
          color={c.placeholder}
        />
      </Pressable>
    </ChartCard>
  );
}

const createStyles = (c: Colors) =>
  StyleSheet.create({
    row: { flexDirection: "row", alignItems: "center", gap: space.md },
    big: { fontSize: 18, fontWeight: "700", letterSpacing: -0.3, color: c.ink },
    sub: { fontSize: 12, color: c.muted },
    label: { fontSize: 11, color: c.muted },
    empty: { fontSize: 13, color: c.muted },
    track: {
      height: 6,
      borderRadius: 3,
      backgroundColor: c.track,
      overflow: "hidden",
    },
    fill: { height: 6, borderRadius: 3 },
    topRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      gap: space.sm,
      paddingVertical: 3,
    },
    topName: { flex: 1, fontSize: 13, fontWeight: "500", color: c.ink },
    topAmount: { fontSize: 13, fontWeight: "600", color: c.ink },
    saved: {
      flexDirection: "row",
      alignItems: "center",
      gap: space.sm + 2,
      padding: space.sm + 2,
      borderRadius: R,
      backgroundColor: c.paper,
    },
    savedIcon: {
      width: 28,
      height: 28,
      borderRadius: R - 2,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: withAlpha(c.positive, 0.12),
    },
    savedValue: { fontSize: 15, fontWeight: "700", color: c.ink },
  });
