import { Pressable, StyleSheet, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { authColors } from "./authTheme";

// Sama dengan /wallets/new
const R = 6;

type Props = {
  label?: string;
  onPress: () => void;
  disabled?: boolean;
};

export function GoogleButton({
  label = "Lanjutkan dengan Google",
  onPress,
  disabled,
}: Props) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        styles.btn,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Ionicons name="logo-google" size={18} color="#4285F4" />
      <Text style={styles.text}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    minHeight: 40,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: R,
    borderWidth: 1.5,
    borderColor: authColors.border,
    backgroundColor: authColors.surface,
  },
  pressed: { backgroundColor: authColors.track },
  disabled: { opacity: 0.6 },
  text: { fontSize: 14, fontWeight: "500", color: authColors.text },
});
