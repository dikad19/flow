import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect } from "react";
import { Pressable, StyleSheet, Text } from "react-native";
import { useTranslation } from "react-i18next";
import { onStreakChanged, streakApi } from "../lib/streak";
import { useColors, useThemedStyles, type Colors } from "../lib/theme";
import { useLoad } from "../lib/useLoad";

export function StreakBadge() {
  const { t } = useTranslation();
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const { data, reload } = useLoad(() => streakApi.get());

  useEffect(() => onStreakChanged(reload), [reload]);

  return (
    <Pressable
      onPress={() => router.push("/streak")}
      accessibilityRole="button"
      accessibilityLabel={t("streak.badge", { count: data?.current ?? 0 })}
      hitSlop={6}
      style={({ pressed }) => [styles.pill, pressed && { opacity: 0.7 }]}
    >
      <MaterialCommunityIcons
        name="fire"
        size={16}
        color={data?.doneToday ? colors.primary : colors.placeholder}
      />
      <Text style={styles.count}>{data?.current ?? "-"}</Text>
    </Pressable>
  );
}

const createStyles = (c: Colors) =>
  StyleSheet.create({
    pill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 3,
      height: 28,
      paddingHorizontal: 7,
      borderRadius: 4,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.paper,
    },
    count: { fontSize: 12, fontWeight: "600", color: c.ink },
  });
