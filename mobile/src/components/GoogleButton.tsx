import { Pressable, StyleSheet, Text } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useThemedStyles, type Colors } from "../lib/theme";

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
  const styles = useThemedStyles(createStyles);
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
      {/* Warna brand Google, sengaja tetap di kedua tema */}
      <MaterialCommunityIcons name="google" size={18} color="#4285F4" />
      <Text style={styles.text}>{label}</Text>
    </Pressable>
  );
}

/** Didefinisikan di level module supaya useThemedStyles (useMemo) stabil. */
const createStyles = (c: Colors) =>
  StyleSheet.create({
    btn: {
      minHeight: 40,
      paddingHorizontal: 16,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      borderRadius: R,
      borderWidth: 1.5,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    pressed: { backgroundColor: c.track },
    disabled: { opacity: 0.6 },
    text: { fontSize: 14, fontWeight: "500", color: c.ink },
  });
