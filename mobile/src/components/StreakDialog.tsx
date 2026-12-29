import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { getItem, setItem } from "../lib/storage";
import { onStreakChanged, streakApi, type Streak } from "../lib/streak";
import { useColors, withAlpha } from "../lib/theme";

const SEEN_KEY = "flow.streakSeen";
const R = 6;

export function StreakDialog() {
  const { t, i18n } = useTranslation();
  const colors = useColors();
  const [data, setData] = useState<Streak | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const unsubscribe = onStreakChanged(() => {
      clearTimeout(timer);
      // beri waktu layar tambah transaksi menutup dulu
      timer = setTimeout(async () => {
        try {
          const next = await streakApi.get();
          if (!next.doneToday) return;
          if ((await getItem(SEEN_KEY)) === next.today) return;
          await setItem(SEEN_KEY, next.today);
          setData(next);
          setOpen(true);
        } catch {
          // dialog hanya pemanis, abaikan kalau gagal
        }
      }, 600);
    });
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, []);

  if (!data) return null;

  const close = () => setOpen(false);
  const locale = i18n.language === "id" ? "id-ID" : "en-US";

  // 7 hari terakhir, berakhir hari ini
  const week = Array.from({ length: 7 }, (_, i) => {
    const ago = 6 - i;
    const date = new Date(`${data.today}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() - ago);
    const key = date.toISOString().slice(0, 10);
    const day = data.days.find((d) => d.dayKey === key);
    // data.days hanya bulan berjalan; hari bulan lalu disimpulkan dari current
    const sameMonth = key.slice(0, 7) === data.today.slice(0, 7);
    const on = !!day || (!sameMonth && ago < data.current);
    return {
      key,
      on,
      frozen: !!day?.frozen,
      broken:
        !on && sameMonth && !!data.firstDay && key >= data.firstDay && ago > 0,
      label: date.toLocaleDateString(locale, {
        weekday: "narrow",
        timeZone: "UTC",
      }),
    };
  });

  return (
    <Modal
      visible={open}
      transparent
      animationType="fade"
      onRequestClose={close}
    >
      <View style={[styles.backdrop, { backgroundColor: colors.backdrop }]}>
        {/* ketuk area luar untuk menutup */}
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={close}
          accessible={false}
        />
        <View
          style={[styles.dialog, { backgroundColor: colors.surface }]}
          accessibilityViewIsModal
        >
          <View style={styles.header}>
            <View
              style={[styles.arc, { backgroundColor: colors.primarySoft }]}
            />
            <View style={styles.bigRow}>
              <Text style={[styles.big, { color: colors.primary }]}>
                {data.current}
              </Text>
              <MaterialCommunityIcons
                name="fire"
                size={60}
                color={colors.primary}
              />
              <MaterialCommunityIcons
                name="star-four-points"
                size={14}
                color={colors.coin}
                style={styles.spark}
              />
            </View>
          </View>

          <View style={styles.week}>
            {week.map((d, i) => {
              const prev = d.on && week[i - 1]?.on;
              const next = d.on && week[i + 1]?.on;
              return (
                <View key={d.key} style={styles.cell}>
                  <View style={styles.slot}>
                    {prev || next ? (
                      <View
                        style={[
                          styles.band,
                          {
                            left: prev ? 0 : "50%",
                            right: next ? 0 : "50%",
                            backgroundColor: withAlpha(colors.primary, 0.14),
                          },
                        ]}
                      />
                    ) : null}
                    {d.on || d.broken ? (
                      <View
                        style={[
                          styles.dot,
                          {
                            backgroundColor: d.broken
                              ? colors.errorBg
                              : colors.paper,
                          },
                        ]}
                      >
                        <MaterialCommunityIcons
                          name={
                            d.broken
                              ? "calendar-remove"
                              : d.frozen
                                ? "snowflake"
                                : "fire"
                          }
                          size={18}
                          color={
                            d.broken
                              ? colors.error
                              : d.frozen
                                ? "#2B93C4"
                                : colors.primary
                          }
                        />
                      </View>
                    ) : (
                      <View
                        style={[
                          styles.bullet,
                          { backgroundColor: colors.line },
                        ]}
                      />
                    )}
                  </View>
                  <Text style={[styles.label, { color: colors.muted }]}>
                    {d.label}
                  </Text>
                </View>
              );
            })}
          </View>

          <View style={styles.content}>
            <Text
              style={[styles.title, { color: colors.ink }]}
              accessibilityRole="header"
            >
              {t("streak.dialogTitle", { count: data.current })}
            </Text>
            <Text style={[styles.body, { color: colors.muted }]}>
              {t("streak.dialogBody")}
            </Text>
            <Pressable
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.button,
                styles.primary,
                { backgroundColor: colors.primary },
                pressed && styles.pressed,
              ]}
              onPress={close}
            >
              <Text style={[styles.buttonText, { color: colors.onPrimary }]}>
                {t("streak.ok")}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.button,
                pressed && styles.pressed,
              ]}
              onPress={() => {
                close();
                router.push("/streak");
              }}
            >
              <Text style={[styles.buttonText, { color: colors.primary }]}>
                {t("streak.view")}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: "center", padding: 32 },
  dialog: {
    width: "100%",
    maxWidth: 360,
    alignSelf: "center",
    borderRadius: R,
    overflow: "hidden",
  },
  header: { alignItems: "center", paddingTop: 28, paddingBottom: 20 },
  arc: {
    position: "absolute",
    top: -40,
    left: -40,
    right: -40,
    bottom: 0,
    borderBottomLeftRadius: 200,
    borderBottomRightRadius: 200,
  },
  bigRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  big: { fontSize: 56, lineHeight: 64, fontWeight: "700" },
  spark: { position: "absolute", top: 0, right: -14 },
  week: { flexDirection: "row", paddingHorizontal: 10, paddingTop: 16 },
  cell: { flex: 1, alignItems: "center", gap: 6 },
  slot: {
    alignSelf: "stretch",
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  band: { position: "absolute", top: 0, bottom: 0 },
  dot: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  bullet: { width: 8, height: 8, borderRadius: 4 },
  label: { fontSize: 11 },
  content: { padding: 20, paddingBottom: 12, gap: 8 },
  title: { fontSize: 16, fontWeight: "600", textAlign: "center" },
  body: { fontSize: 13, lineHeight: 19, textAlign: "center" },
  button: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: R,
  },
  primary: { marginTop: 8 },
  pressed: { opacity: 0.6 },
  buttonText: { fontSize: 14, fontWeight: "600" },
});
