import { Pressable, StyleSheet, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { authColors } from "./authTheme";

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
      style={({ pressed }) => [
        styles.btn,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Ionicons name="logo-google" size={20} color="#4285F4" />
      <Text style={styles.text}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: authColors.border,
    backgroundColor: authColors.surface,
  },
  pressed: { backgroundColor: authColors.track },
  disabled: { opacity: 0.6 },
  text: { fontSize: 15, fontWeight: "600", color: authColors.text },
});
