import { Pressable, StyleSheet, Text, View } from "react-native";
import { useThemedStyles, type Colors } from "../lib/theme";
import type { Gender } from "../lib/avatars";

const OPTIONS: { key: Gender; label: string }[] = [
  { key: "MALE", label: "Laki-laki" },
  { key: "FEMALE", label: "Perempuan" },
];

type Props = {
  value: Gender | null;
  onChange: (g: Gender) => void;
};

export function GenderPicker({ value, onChange }: Props) {
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>Jenis kelamin</Text>
      <View style={styles.row} accessibilityRole="radiogroup">
        {OPTIONS.map((o) => {
          const active = value === o.key;
          return (
            <Pressable
              key={o.key}
              style={[styles.chip, active && styles.chipOn]}
              onPress={() => onChange(o.key)}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
            >
              <Text style={[styles.text, active && styles.textOn]}>
                {o.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const createStyles = (c: Colors) =>
  StyleSheet.create({
    wrap: { marginBottom: 20 },
    label: {
      fontSize: 13,
      fontWeight: "500",
      color: c.ink,
      marginBottom: 8,
    },
    row: { flexDirection: "row", gap: 10 },
    chip: {
      flex: 1,
      alignItems: "center",
      paddingVertical: 12,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: c.line,
    },
    chipOn: { backgroundColor: c.primary, borderColor: c.primary },
    text: { fontSize: 13, color: c.muted },
    textOn: { color: c.onPrimary, fontWeight: "600" },
  });
