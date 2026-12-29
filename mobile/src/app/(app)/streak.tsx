import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import {
  ErrorState,
  Loading,
  Screen,
  ScreenHeader,
} from "../../components/SpaceUI";
import { ShareStreakSheet } from "../../components/ShareStreakSheet";
import { useResolvedScheme } from "../../lib/themeMode";
import { streakApi } from "../../lib/streak";
import {
  useColors,
  useThemedStyles,
  withAlpha,
  type Colors,
} from "../../lib/theme";
import { useLoad } from "../../lib/useLoad";

const PER_ROW = 7;
const ICE = "#2B93C4"; // ikon & angka hari freeze
const ICE_SOFT = { light: "#DDF1FA", dark: "#17394A" };
const R = 6;
const pad = (n: number) => String(n).padStart(2, "0");

const shiftMonth = (month: string, n: number) => {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
};

export default function StreakScreen() {
  const { t, i18n } = useTranslation();
  const colors = useColors();
  const scheme = useResolvedScheme();
  const styles = useThemedStyles(makeStyles);
  const [month, setMonth] = useState<string>();
  const [shareOpen, setShareOpen] = useState(false);
  const { data, error, refreshing, refresh } = useLoad(
    () => streakApi.get(month),
    [month],
  );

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
  const length = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const byKey = new Map(data.days.map((d) => [d.dayKey, d]));
  const months = t("month.long", { returnObjects: true }) as string[];
  const isCurrent = shown >= data.today.slice(0, 7);

  const days = Array.from({ length }, (_, i) => {
    const key = `${shown}-${pad(i + 1)}`;
    const day = byKey.get(key);
    const started = !!data.firstDay && key >= data.firstDay;
    const status = day
      ? day.frozen
        ? "frozen"
        : "done"
      : key === data.today
        ? "today"
        : key < data.today && started
          ? "break"
          : "none";
    return { n: i + 1, key, status };
  });
  // Kalender mulai hari Senin; 1 Jan 2024 adalah Senin
  const locale = i18n.language === "id" ? "id-ID" : "en-US";
  const weekdays = Array.from({ length: PER_ROW }, (_, i) =>
    new Date(Date.UTC(2024, 0, i + 1)).toLocaleDateString(locale, {
      weekday: "short",
      timeZone: "UTC",
    }),
  );
  const offset = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % PER_ROW;
  const cells = [...Array<null>(offset).fill(null), ...days];
  const rows = Array.from(
    { length: Math.ceil(cells.length / PER_ROW) },
    (_, r) =>
      Array.from({ length: PER_ROW }, (_, c) => cells[r * PER_ROW + c] ?? null),
  );
  const lit = (d?: { status: string } | null) =>
    d?.status === "done" || d?.status === "frozen";
  const perfect =
    days.filter((d) => d.status === "done").length >= 7 &&
    !days.some((d) => d.status === "break" || d.status === "frozen");

  const navButton = (dir: -1 | 1, disabled = false) => (
    <Pressable
      onPress={() => setMonth(shiftMonth(shown, dir))}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={t(dir < 0 ? "streak.prev" : "streak.next")}
      hitSlop={6}
      style={({ pressed }) => [
        styles.navBtn,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <MaterialCommunityIcons
        name={dir < 0 ? "chevron-left" : "chevron-right"}
        size={22}
        color={colors.primary}
      />
    </Pressable>
  );

  return (
    <Screen padH={15} refreshing={refreshing} onRefresh={refresh}>
      <ScreenHeader title={t("streak.title")} />

      <View style={styles.page}>
        <View style={styles.summary}>
          <View style={styles.summaryTop}>
            <View style={styles.flex}>
              <Text style={styles.onSub}>{t("streak.total")}</Text>
              <Text style={styles.big}>{data.current}</Text>
            </View>
          </View>

          <View style={styles.track}>
            <View
              style={[
                styles.trackFill,
                {
                  width: `${data.longest ? Math.min(100, (data.current / data.longest) * 100) : 0}%`,
                },
              ]}
            />
          </View>
          <View style={styles.recordRow}>
            <Text style={[styles.onSub, styles.flex]}>
              {t("streak.longest")}: {data.longest}
            </Text>
            <Text style={styles.onStrong}>
              {data.current >= data.longest
                ? t("streak.atRecord")
                : t("streak.toRecord", { days: data.longest - data.current })}
            </Text>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.nav}>
            {navButton(-1)}
            <Text style={styles.month} accessibilityRole="header">
              {months[m - 1]} {y}
            </Text>
            {navButton(1, isCurrent)}
          </View>

          <View style={styles.week}>
            {weekdays.map((w) => (
              <Text key={w} style={styles.weekday}>
                {w}
              </Text>
            ))}
          </View>

          {rows.map((row, r) => (
            <View key={r} style={styles.week}>
              {row.map((d, c) => {
                if (!d) return <View key={c} style={styles.cell} />;
                const on = lit(d);
                const frozen = d.status === "frozen";
                const broken = d.status === "break";
                const prev = on && lit(days[d.n - 2]);
                const next = on && lit(days[d.n]);
                return (
                  <View
                    key={d.key}
                    style={styles.cell}
                    accessible
                    accessibilityLabel={`${d.n}, ${t(`streak.status.${d.status}`)}`}
                  >
                    <View style={styles.slot}>
                      {/* satu pita per cell, di ujung baris tembus ke tepi card */}
                      {prev || next ? (
                        <View
                          style={[
                            styles.band,
                            {
                              left: prev ? 0 : "50%",
                              right: next ? 0 : "50%",
                            },
                          ]}
                        />
                      ) : null}
                      {d.status === "none" ? (
                        <View style={styles.bullet} />
                      ) : (
                        <View
                          style={[
                            styles.dot,
                            frozen && {
                              backgroundColor:
                                ICE_SOFT[scheme === "dark" ? "dark" : "light"],
                            },
                            broken && styles.broken,
                            d.status === "today" && styles.pending,
                          ]}
                        >
                          <MaterialCommunityIcons
                            name={
                              broken
                                ? "calendar-remove"
                                : frozen
                                  ? "snowflake"
                                  : "fire"
                            }
                            size={20}
                            color={
                              broken
                                ? colors.error
                                : frozen
                                  ? ICE
                                  : d.status === "today"
                                    ? colors.placeholder
                                    : colors.primary
                            }
                          />
                        </View>
                      )}
                    </View>
                    <View style={styles.labelRow}>
                      {d.key === data.firstDay ? (
                        <MaterialCommunityIcons
                          name="flag-variant-outline"
                          size={12}
                          color={colors.primary}
                        />
                      ) : null}
                      <Text
                        style={[
                          styles.num,
                          d.key === data.today && styles.numToday,
                        ]}
                      >
                        {d.n}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          ))}
        </View>

        {perfect ? (
          <View style={styles.banner}>
            <MaterialCommunityIcons
              name="trophy-outline"
              size={20}
              color={colors.onPrimary}
            />
            <Text style={styles.bannerText}>
              {t("streak.perfect", { month: months[m - 1] })}
            </Text>
            <Pressable
              hitSlop={14}
              accessibilityRole="button"
              onPress={() => setShareOpen(true)}
            >
              <Text style={styles.bannerAction}>{t("streak.share")}</Text>
            </Pressable>
          </View>
        ) : null}

        <Pressable
          accessibilityRole="button"
          onPress={() => setShareOpen(true)}
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        >
          <MaterialCommunityIcons
            name="share-variant-outline"
            size={18}
            color={colors.onPrimary}
          />
          <Text style={styles.buttonText}>{t("streak.share")}</Text>
        </Pressable>
      </View>

      <ShareStreakSheet
        visible={shareOpen}
        onClose={() => setShareOpen(false)}
        current={data.current}
        monthLabel={`${months[m - 1]} ${y}`}
        weekdays={weekdays}
        today={data.today}
        firstDay={data.firstDay}
        cells={cells}
      />
    </Screen>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    pressed: { opacity: 0.6 },
    disabled: { opacity: 0.4 },
    page: { gap: 12 },
    flex: { flex: 1 },
    summary: {
      padding: 16,
      gap: 10,
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    summaryTop: { flexDirection: "row", alignItems: "center", gap: 12 },
    medallion: {
      width: 52,
      height: 52,
      borderRadius: 26,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.primarySoft,
    },
    big: { fontSize: 36, lineHeight: 42, fontWeight: "700", color: c.ink },
    onSub: { fontSize: 12, color: c.muted },
    onStrong: { fontSize: 12, fontWeight: "600", color: c.primary },
    track: {
      height: 4,
      borderRadius: 2,
      overflow: "hidden",
      backgroundColor: c.primarySoft,
    },
    trackFill: { height: "100%", borderRadius: 2, backgroundColor: c.primary },
    recordRow: { flexDirection: "row", alignItems: "center", gap: 6 },
    card: {
      paddingVertical: 14,
      gap: 16,
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
      overflow: "hidden",
    },
    nav: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 12,
    },
    navBtn: {
      width: 32,
      height: 32,
      alignItems: "center",
      justifyContent: "center",
    },
    month: { fontSize: 14, fontWeight: "600", color: c.ink },
    week: { flexDirection: "row" },
    weekday: { flex: 1, textAlign: "center", fontSize: 11, color: c.muted },
    cell: { flex: 1, alignItems: "center", gap: 6 },
    slot: {
      alignSelf: "stretch",
      height: 34,
      alignItems: "center",
      justifyContent: "center",
    },
    band: {
      position: "absolute",
      top: 0,
      bottom: 0,
      backgroundColor: withAlpha(c.primary, 0.14),
    },
    dot: {
      width: 34,
      height: 34,
      borderRadius: 17,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.paper,
    },
    broken: { backgroundColor: c.errorBg },
    pending: {
      borderWidth: 1.5,
      borderStyle: "dashed",
      borderColor: c.primary,
    },
    bullet: { width: 8, height: 8, borderRadius: 4, backgroundColor: c.line },
    labelRow: { flexDirection: "row", alignItems: "center", gap: 2 },
    num: { fontSize: 12, color: c.ink },
    numToday: { fontWeight: "700", color: c.primary },
    banner: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      padding: 12,
      borderRadius: R,
      backgroundColor: c.primary,
    },
    bannerText: { flex: 1, fontSize: 12, color: c.onPrimary },
    bannerAction: { fontSize: 12, fontWeight: "700", color: c.onPrimary },
    button: {
      flexDirection: "row",
      gap: 6,
      minHeight: 44,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: R,
      backgroundColor: c.primary,
    },
    buttonText: { fontSize: 14, fontWeight: "600", color: c.onPrimary },
  });
