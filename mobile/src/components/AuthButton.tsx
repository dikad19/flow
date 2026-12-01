import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native";
import { authColors } from "./authTheme";

// Sama dengan /wallets/new
const R = 6;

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
        <ActivityIndicator
          size="small"
          color={ghost ? authColors.primary : "#FFFFFF"}
        />
      ) : (
        <Text style={[styles.text, ghost && styles.ghostText]}>{title}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 40,
    paddingHorizontal: 16,
    borderRadius: R,
    alignItems: "center",
    justifyContent: "center",
  },
  primary: { backgroundColor: authColors.primary },
  primaryPressed: { backgroundColor: authColors.primaryPressed },
  ghost: {
    borderWidth: 1.5,
    borderColor: authColors.border,
    backgroundColor: authColors.surface,
  },
  ghostPressed: { backgroundColor: authColors.track },
  inactive: { opacity: 0.7 },
  text: { fontSize: 14, fontWeight: "500", color: "#FFFFFF" },
  ghostText: { color: authColors.text },
});
