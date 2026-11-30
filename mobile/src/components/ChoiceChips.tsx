import { Pressable, StyleSheet, Text, View } from "react-native";
import { authColors } from "./authTheme";

type Option<T extends string> = { value: T; label: string; hint?: string };

type Props<T extends string> = {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: Option<T>[];
  error?: string;
};

/** Pilih satu dari beberapa opsi. Hint opsi yang dipilih tampil di bawahnya. */
export function ChoiceChips<T extends string>({
  label,
  value,
  onChange,
  options,
  error,
}: Props<T>) {
  const active = options.find((o) => o.value === value);

  return (
    <View style={s.wrap}>
      <Text style={s.label}>{label}</Text>
      <View style={s.row} accessibilityRole="radiogroup">
        {options.map((o) => {
          const selected = o.value === value;
          return (
            <Pressable
              key={o.value}
              onPress={() => onChange(o.value)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              style={[s.chip, selected && s.chipOn]}
            >
              <Text
                style={[s.chipText, selected && s.chipTextOn]}
                numberOfLines={1}
              >
                {o.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {active?.hint ? <Text style={s.hint}>{active.hint}</Text> : null}
      {error ? <Text style={s.error}>{error}</Text> : null}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { gap: 8 },
  label: { fontSize: 14, fontWeight: "500", color: authColors.text },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    height: 40,
    maxWidth: 220,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: authColors.border,
    backgroundColor: authColors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  chipOn: {
    backgroundColor: authColors.primary,
    borderColor: authColors.primary,
  },
  chipText: { fontSize: 14, fontWeight: "500", color: authColors.text },
  chipTextOn: { color: "#FFFFFF", fontWeight: "600" },
  hint: { fontSize: 12, color: authColors.muted },
  error: { fontSize: 12, color: authColors.error },
});
