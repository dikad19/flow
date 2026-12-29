import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import {
  ErrorState,
  Loading,
  Screen,
  ScreenHeader,
} from "../../components/SpaceUI";
import { streakApi } from "../../lib/streak";
import { useColors, useThemedStyles, type Colors } from "../../lib/theme";
import { useLoad } from "../../lib/useLoad";
import { formErrorMessage } from "../../lib/validation";

const FLAME = "#F97316";
const ICE = "#38BDF8";
const pad = (n: number) => String(n).padStart(2, "0");

const shiftMonth = (month: string, n: number) => {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
};

export default function StreakScreen() {
  const { t } = useTranslation();
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  const [month, setMonth] = useState<string>();
  const [saving, setSaving] = useState(false);
  const { data, error, refreshing, refresh, reload } = useLoad(
    () => streakApi.get(month),
    [month],
  );

  async function markNoSpend() {
    setSaving(true);
    try {
      await streakApi.noSpend();
      await reload();
    } catch (e) {
      Alert.alert(t("streak.title"), formErrorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  if (!data) {
    return (
      <Screen padH={15}>
        <ScreenHeader title={t("streak.title")} />
        {error ? <ErrorState message={error.message} /> : <Loading />}
      </Screen>
    );
  }

  const shown = month ?? data.today.slice(0, 7);
  const [y, m] = shown.split("-").map(Number);
  const offset = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const length = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const byKey = new Map(data.days.map((d) => [d.dayKey, d]));
  const months = t("month.long", { returnObjects: true }) as string[];
  const weekdays = t("streak.weekdays", { returnObjects: true }) as string[];
  const isCurrent = shown >= data.today.slice(0, 7);

  return (
    <Screen padH={15} refreshing={refreshing} onRefresh={refresh}>
      <ScreenHeader title={t("streak.title")} />

      <View style={styles.hero}>
        <MaterialCommunityIcons
          name="fire"
          size={72}
          color={data.doneToday ? FLAME : colors.placeholder}
        />
        <Text style={styles.big}>{data.current}</Text>
        <Text style={styles.sub}>{t("streak.inARow")}</Text>
        <Text style={styles.sub}>
          {t("streak.stats", {
            longest: data.longest,
            freeze: data.freezeCount,
          })}
        </Text>
      </View>

      <View style={styles.card}>
        <View style={styles.nav}>
          <Pressable
            onPress={() => setMonth(shiftMonth(shown, -1))}
            accessibilityLabel={t("streak.prev")}
            hitSlop={10}
          >
            <MaterialCommunityIcons
              name="chevron-left"
              size={24}
              color={colors.ink}
            />
          </Pressable>
          <Text style={styles.month}>
            {months[m - 1]} {y}
          </Text>
          <Pressable
            onPress={() => setMonth(shiftMonth(shown, 1))}
            disabled={isCurrent}
            accessibilityLabel={t("streak.next")}
            hitSlop={10}
          >
            <MaterialCommunityIcons
              name="chevron-right"
              size={24}
              color={isCurrent ? colors.line : colors.ink}
            />
          </Pressable>
        </View>

        <View style={styles.grid}>
          {weekdays.map((w) => (
            <Text key={w} style={[styles.cell, styles.weekday]}>
              {w}
            </Text>
          ))}
          {Array.from({ length: offset }, (_, i) => (
            <View key={`x${i}`} style={styles.cell} />
          ))}
          {Array.from({ length }, (_, i) => {
            const key = `${shown}-${pad(i + 1)}`;
            const day = byKey.get(key);
            return (
              <View key={key} style={styles.cell}>
                <View style={[styles.dot, key === data.today && styles.today]}>
                  {day ? (
                    <MaterialCommunityIcons
                      name={day.frozen ? "snowflake" : "fire"}
                      size={20}
                      color={day.frozen ? ICE : FLAME}
                    />
                  ) : (
                    <Text style={styles.num}>{i + 1}</Text>
                  )}
                </View>
              </View>
            );
          })}
        </View>
      </View>

      <Pressable style={styles.primary} onPress={() => router.push("/add")}>
        <Text style={styles.primaryText}>{t("streak.log")}</Text>
      </Pressable>
      <Pressable
        style={[
          styles.secondary,
          (data.doneToday || saving) && { opacity: 0.5 },
        ]}
        disabled={data.doneToday || saving}
        onPress={markNoSpend}
      >
        <Text style={styles.secondaryText}>
          {t(data.doneToday ? "streak.done" : "streak.noSpend")}
        </Text>
      </Pressable>
    </Screen>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    hero: { alignItems: "center", gap: 2, paddingVertical: 8 },
    big: { fontSize: 48, fontWeight: "800", color: c.ink },
    sub: { fontSize: 13, color: c.muted },
    card: { padding: 12, gap: 8, borderRadius: 6, backgroundColor: c.paper },
    nav: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    month: { fontSize: 14, fontWeight: "700", color: c.ink },
    grid: { flexDirection: "row", flexWrap: "wrap" },
    cell: { width: "14.28%", alignItems: "center", paddingVertical: 2 },
    weekday: { fontSize: 11, color: c.muted, textAlign: "center" },
    dot: {
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: "transparent",
    },
    today: { borderColor: c.primary },
    num: { fontSize: 12, color: c.muted },
    primary: {
      padding: 13,
      borderRadius: 14,
      alignItems: "center",
      backgroundColor: c.primary,
    },
    primaryText: { fontWeight: "700", color: c.onPrimary },
    secondary: {
      padding: 13,
      borderRadius: 14,
      alignItems: "center",
      borderWidth: 1,
      borderColor: c.line,
    },
    secondaryText: { fontWeight: "600", color: c.primary },
  });
