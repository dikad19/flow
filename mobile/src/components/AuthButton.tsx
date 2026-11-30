import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native";
import { authColors } from "./authTheme";

type Props = {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: "primary" | "ghost";
};

export function AuthButton({
  title,
  onPress,
  loading,
  disabled,
  variant = "primary",
}: Props) {
  const inactive = !!(disabled || loading);
  const ghost = variant === "ghost";

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: !!loading }}
      style={({ pressed }) => [
        styles.base,
        ghost ? styles.ghost : styles.primary,
        pressed && (ghost ? styles.ghostPressed : styles.primaryPressed),
        inactive && styles.inactive,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={ghost ? authColors.primary : "#FFFFFF"} />
      ) : (
        <Text style={[styles.text, ghost && styles.ghostText]}>{title}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    height: 52,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  primary: {
    backgroundColor: authColors.primary,
    shadowColor: authColors.primary,
    shadowOpacity: 0.3,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  primaryPressed: { backgroundColor: authColors.primaryPressed },
  ghost: {
    borderWidth: 1,
    borderColor: authColors.border,
    backgroundColor: authColors.surface,
  },
  ghostPressed: { backgroundColor: authColors.track },
  inactive: { opacity: 0.7 },
  text: { fontSize: 16, fontWeight: "600", color: "#FFFFFF" },
  ghostText: { color: authColors.text },
});
