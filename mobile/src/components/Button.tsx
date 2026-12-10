import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native";
import {
  useColors,
  useThemedStyles,
  withAlpha,
  type Colors,
} from "../lib/theme";

// Sama dengan layar lain
const R = 6;
const BTN_H = 36;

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
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const inactive = !!disabled || !!loading;
  const primary = variant === "primary";

  const spinner = primary
    ? colors.onPrimary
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

/** Di level module supaya useThemedStyles (useMemo) stabil. */
const createStyles = (c: Colors) =>
  StyleSheet.create({
    base: {
      minHeight: BTN_H,
      borderRadius: 4,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 16,
    },
    primary: { backgroundColor: c.primary },
    primaryPressed: { backgroundColor: c.primaryPressed },
    secondary: {
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.line,
    },
    secondaryPressed: { backgroundColor: c.paper },
    danger: { backgroundColor: withAlpha(c.error, 0.08) },
    inactive: { opacity: 0.6 },
    text: { fontSize: 14, fontWeight: "500" },
    textPrimary: { color: c.onPrimary },
    textSecondary: { color: c.ink },
    textDanger: { color: c.error },
  });
