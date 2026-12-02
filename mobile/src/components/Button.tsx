import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native";
import { colors, withAlpha } from "../lib/theme";

// Sama dengan layar lain
const R = 6;
const BTN_H = 40;

type Props = {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: "primary" | "secondary" | "danger";
};

export function Button({
  title,
  onPress,
  loading,
  disabled,
  variant = "primary",
}: Props) {
  const inactive = !!disabled || !!loading;
  const primary = variant === "primary";

  const spinner = primary
    ? "#FFFFFF"
    : variant === "danger"
      ? colors.error
      : colors.ink;
  const textColor = primary
    ? styles.textPrimary
    : variant === "danger"
      ? styles.textDanger
      : styles.textSecondary;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: !!loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        variant === "primary" && styles.primary,
        variant === "secondary" && styles.secondary,
        variant === "danger" && styles.danger,
        pressed && variant === "primary" && styles.primaryPressed,
        pressed && variant === "secondary" && styles.secondaryPressed,
        pressed && variant === "danger" && { opacity: 0.7 },
        inactive && styles.inactive,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={spinner} />
      ) : (
        <Text style={[styles.text, textColor]}>{title}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: BTN_H,
    borderRadius: R,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  primary: { backgroundColor: colors.primary },
  primaryPressed: { backgroundColor: colors.primaryPressed },
  secondary: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  secondaryPressed: { backgroundColor: colors.paper },
  danger: { backgroundColor: withAlpha(colors.error, 0.08) },
  inactive: { opacity: 0.6 },
  text: { fontSize: 14, fontWeight: "500" },
  textPrimary: { color: "#FFFFFF" },
  textSecondary: { color: colors.ink },
  textDanger: { color: colors.error },
});
