import { useState } from "react";
import {
  Keyboard,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  ViewStyle,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { BottomSheet } from "./BottomSheet";
import { authColors } from "./authTheme";

// Sama dengan /wallets/new
const R = 6;

type Option<T extends string> = { value: T; label: string; hint?: string };

type Props<T extends string> = {
  label: string;
  value: T;
  options: Option<T>[];
  onChange: (value: T) => void;
  /** judul bottom sheet; default sama dengan label */
  sheetTitle?: string;
  error?: string;
  style?: StyleProp<ViewStyle>;
};

/** Satu baris ringkas yang menampilkan pilihan saat ini. Ketuk untuk memilih lewat bottom sheet. */
export function SelectField<T extends string>({
  label,
  value,
  options,
  onChange,
  sheetTitle,
  error,
  style,
}: Props<T>) {
  const [open, setOpen] = useState(false);
  const { height } = useWindowDimensions();
  const active = options.find((o) => o.value === value);

  return (
    <View style={[s.wrap, style]}>
      <Text style={s.label}>{label}</Text>
      <Pressable
        onPress={() => {
          Keyboard.dismiss();
          setOpen(true);
        }}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${active?.label ?? "belum dipilih"}. Ketuk untuk mengubah`}
        style={({ pressed }) => [
          s.box,
          !!error && s.boxError,
          pressed && { opacity: 0.8 },
        ]}
      >
        <Text style={[s.value, !active && s.placeholder]} numberOfLines={1}>
          {active?.label ?? "Pilih"}
        </Text>
        <MaterialCommunityIcons
          name="chevron-down"
          size={18}
          color={authColors.placeholder}
        />
      </Pressable>
      {error ? <Text style={s.error}>{error}</Text> : null}

      <BottomSheet
        visible={open}
        onClose={() => setOpen(false)}
        title={sheetTitle ?? label}
      >
        <ScrollView
          style={{ maxHeight: height * 0.45 }}
          contentContainerStyle={s.list}
          showsVerticalScrollIndicator={false}
          accessibilityRole="radiogroup"
        >
          {options.map((o) => {
            const selected = o.value === value;
            return (
              <Pressable
                key={o.value}
                onPress={() => {
                  onChange(o.value);
                  setOpen(false);
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                style={({ pressed }) => [
                  s.option,
                  selected && s.optionOn,
                  pressed && { opacity: 0.8 },
                ]}
              >
                <View style={s.optionTexts}>
                  <Text
                    style={[s.optionLabel, selected && s.optionLabelOn]}
                    numberOfLines={1}
                  >
                    {o.label}
                  </Text>
                  {o.hint ? <Text style={s.optionHint}>{o.hint}</Text> : null}
                </View>
                <MaterialCommunityIcons
                  name={selected ? "check-circle" : "circle-outline"}
                  size={22}
                  color={selected ? authColors.primary : authColors.border}
                />
              </Pressable>
            );
          })}
        </ScrollView>
      </BottomSheet>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { gap: 6, minWidth: 0 },
  label: { fontSize: 14, fontWeight: "600", color: authColors.text },
  box: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: R,
    borderWidth: 1.5,
    borderColor: authColors.border,
    backgroundColor: authColors.surface,
  },
  boxError: { borderColor: authColors.error },
  value: { flex: 1, fontSize: 14, color: authColors.text },
  placeholder: { color: authColors.placeholder },
  error: { fontSize: 12, color: authColors.error },

  list: { gap: 8 },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: R,
    borderWidth: 1,
    borderColor: authColors.border,
    backgroundColor: authColors.surface,
  },
  optionOn: {
    borderColor: authColors.primary,
    backgroundColor: authColors.primaryFaint,
  },
  optionTexts: { flex: 1 },
  optionLabel: { fontSize: 15, fontWeight: "600", color: authColors.text },
  optionLabelOn: { color: authColors.primary },
  optionHint: { marginTop: 2, fontSize: 12, color: authColors.muted },
});
