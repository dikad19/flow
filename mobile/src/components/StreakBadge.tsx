import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text } from "react-native";
import { useTranslation } from "react-i18next";
import { streakApi } from "../lib/streak";
import { useColors } from "../lib/theme";
import { useLoad } from "../lib/useLoad";

export function StreakBadge() {
  const { t } = useTranslation();
  const colors = useColors();
  const { data } = useLoad(() => streakApi.get());
  if (!data) return null;

  return (
    <Pressable
      onPress={() => router.push("/streak")}
      accessibilityRole="button"
      accessibilityLabel={t("streak.badge", { count: data.current })}
      hitSlop={8}
      style={[styles.badge, { backgroundColor: colors.surface }]}
    >
      <MaterialCommunityIcons
        name="fire"
        size={16}
        color={data.doneToday ? "#F97316" : colors.placeholder}
      />
      <Text style={[styles.count, { color: colors.ink }]}>{data.current}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: "flex-end",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  count: { fontSize: 13, fontWeight: "700" },
});
