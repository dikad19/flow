import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { getItem, setItem } from "../lib/storage";
import { onStreakChanged, streakApi, type Streak } from "../lib/streak";
import { useColors } from "../lib/theme";

const SEEN_KEY = "flow.streakSeen";

export function StreakDialog() {
  const { t } = useTranslation();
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

  return (
    <Modal
      visible={open}
      transparent
      animationType="fade"
      onRequestClose={() => setOpen(false)}
    >
      <View style={[styles.backdrop, { backgroundColor: colors.backdrop }]}>
        <View style={[styles.dialog, { backgroundColor: colors.surface }]}>
          <MaterialCommunityIcons name="fire" size={80} color="#F97316" />
          <Text style={[styles.big, { color: colors.ink }]}>
            {data.current}
          </Text>
          <Text style={[styles.title, { color: colors.ink }]}>
            {t("streak.dialogTitle", { count: data.current })}
          </Text>
          <Text style={[styles.body, { color: colors.muted }]}>
            {t("streak.dialogBody")}
          </Text>
          <Pressable
            style={[styles.button, { backgroundColor: colors.primary }]}
            onPress={() => setOpen(false)}
          >
            <Text style={[styles.buttonText, { color: colors.onPrimary }]}>
              {t("streak.ok")}
            </Text>
          </Pressable>
          <Pressable
            hitSlop={8}
            onPress={() => {
              setOpen(false);
              router.push("/streak");
            }}
          >
            <Text style={[styles.buttonText, { color: colors.primary }]}>
              {t("streak.view")}
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: "center", padding: 32 },
  dialog: { alignItems: "center", gap: 8, padding: 24, borderRadius: 16 },
  big: { fontSize: 44, fontWeight: "800" },
  title: { fontSize: 16, fontWeight: "700", textAlign: "center" },
  body: { fontSize: 13, textAlign: "center" },
  button: {
    alignSelf: "stretch",
    alignItems: "center",
    padding: 13,
    marginTop: 8,
    marginBottom: 4,
    borderRadius: 14,
  },
  buttonText: { fontSize: 14, fontWeight: "700" },
});
