import { MaterialCommunityIcons } from "@expo/vector-icons";
import type { ComponentProps } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { space, useColors, useThemedStyles, type Colors } from "../lib/theme";

// Sama dengan /wallets/new
const R = 6;
const BTN_H = 32;

type IconName = ComponentProps<typeof MaterialCommunityIcons>["name"];

/** State kosong / error yang kompak. Props sama dengan StateMessage. */
export function InlineState({
  icon,
  title,
  body,
  action,
}: {
  icon: IconName;
  title: string;
  body?: string;
  action?: { label: string; onPress: () => void; variant?: "ghost" };
}) {
  const c = useColors();
  const styles = useThemedStyles(createStyles);
  const ghost = action?.variant === "ghost";
  return (
    <View style={styles.state}>
      <View style={styles.icon}>
        <MaterialCommunityIcons name={icon} size={20} color={c.muted} />
      </View>
      <Text style={styles.title}>{title}</Text>
      {body ? <Text style={styles.body}>{body}</Text> : null}
      {action ? (
        <Pressable
          onPress={action.onPress}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.btn,
            ghost && styles.btnGhost,
            pressed && { opacity: 0.7 },
          ]}
        >
          <Text style={[styles.btnText, ghost && { color: c.ink }]}>
            {action.label}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Di level module supaya useThemedStyles (useMemo) stabil. */
const createStyles = (c: Colors) =>
  StyleSheet.create({
    state: {
      alignItems: "center",
      gap: 6,
      paddingVertical: 24,
      paddingHorizontal: space.md,
      borderRadius: R,
      borderWidth: 1,
      borderStyle: "dashed",
      borderColor: c.line,
    },
    icon: {
      width: 36,
      height: 36,
      borderRadius: R,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.paper,
      marginBottom: 2,
    },
    title: {
      fontSize: 14,
      fontWeight: "600",
      color: c.ink,
      textAlign: "center",
    },
    body: {
      fontSize: 12,
      lineHeight: 17,
      color: c.muted,
      textAlign: "center",
    },
    btn: {
      marginTop: space.sm,
      height: BTN_H,
      paddingHorizontal: space.md,
      borderRadius: 4,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.primary,
    },
    btnGhost: {
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    btnText: { fontSize: 13, fontWeight: "500", color: "#FFFFFF" },
  });
