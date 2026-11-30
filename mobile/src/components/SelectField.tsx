import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Keyboard,
  Modal,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { authColors } from "./authTheme";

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
        accessibilityLabel={`${label}: ${active?.label ?? "belum dipilih"}`}
        style={[s.box, !!error && s.boxError]}
      >
        <Text style={[s.value, !active && s.placeholder]} numberOfLines={1}>
          {active?.label ?? "Pilih"}
        </Text>
        <Ionicons
          name="chevron-down"
          size={18}
          color={authColors.placeholder}
        />
      </Pressable>
      {error ? <Text style={s.error}>{error}</Text> : null}

      <OptionSheet
        visible={open}
        title={sheetTitle ?? label}
        options={options}
        value={value}
        onSelect={(v) => {
          onChange(v);
          setOpen(false);
        }}
        onClose={() => setOpen(false)}
      />
    </View>
  );
}

function OptionSheet<T extends string>({
  visible,
  title,
  options,
  value,
  onSelect,
  onClose,
}: {
  visible: boolean;
  title: string;
  options: Option<T>[];
  value: T;
  onSelect: (value: T) => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const slide = useRef(new Animated.Value(60)).current;

  useEffect(() => {
    if (!visible) return;
    slide.setValue(60);
    Animated.timing(slide, {
      toValue: 0,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [visible, slide]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={s.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel="Tutup"
        />
        <Animated.View
          style={[
            s.sheet,
            {
              paddingBottom: insets.bottom + 12,
              transform: [{ translateY: slide }],
            },
          ]}
        >
          <View style={s.handle} />
          <Text style={s.sheetTitle}>{title}</Text>
          <ScrollView
            bounces={false}
            showsVerticalScrollIndicator={false}
            style={s.list}
          >
            {options.map((o) => {
              const selected = o.value === value;
              return (
                <Pressable
                  key={o.value}
                  onPress={() => onSelect(o.value)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  style={({ pressed }) => [
                    s.option,
                    pressed && s.optionPressed,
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
                  {selected && (
                    <Ionicons
                      name="checkmark"
                      size={20}
                      color={authColors.primary}
                    />
                  )}
                </Pressable>
              );
            })}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  wrap: { gap: 8 },
  label: { fontSize: 14, fontWeight: "500", color: authColors.text },
  box: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: 52,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: authColors.border,
    backgroundColor: authColors.surface,
  },
  boxError: { borderColor: authColors.error },
  value: { flex: 1, fontSize: 15, color: authColors.text },
  placeholder: { color: authColors.placeholder },
  error: { fontSize: 12, color: authColors.error },

  overlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(15, 23, 42, 0.4)",
  },
  sheet: {
    maxHeight: "70%",
    paddingTop: 8,
    paddingHorizontal: 20,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: authColors.surface,
  },
  handle: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: 2,
    marginBottom: 12,
    backgroundColor: authColors.border,
  },
  sheetTitle: {
    marginBottom: 8,
    fontSize: 18,
    fontWeight: "700",
    color: authColors.text,
  },
  list: { flexGrow: 0 },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 56,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: authColors.border,
  },
  optionPressed: { backgroundColor: authColors.track },
  optionTexts: { flex: 1 },
  optionLabel: { fontSize: 16, color: authColors.text },
  optionLabelOn: { fontWeight: "600", color: authColors.primary },
  optionHint: { marginTop: 2, fontSize: 12, color: authColors.muted },
});
