import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useColors, useThemedStyles, type Colors } from "../lib/theme";
import { BottomSheet } from "./BottomSheet";

const startOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);

export function DateField({
  label,
  value,
  onChange,
  locale,
  min,
  disabled,
}: {
  label: string;
  value: Date;
  onChange: (d: Date) => void;
  locale: string;
  min?: Date;
  disabled?: boolean;
}) {
  const c = useColors();
  const s = useThemedStyles(createStyles);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(() => startOfMonth(value));

  const year = view.getFullYear();
  const month = view.getMonth();
  const days = new Date(year, month + 1, 0).getDate();
  const offset = (view.getDay() + 6) % 7; // minggu dimulai Senin
  const cells = [
    ...Array<null>(offset).fill(null),
    ...Array.from({ length: days }, (_, i) => new Date(year, month, i + 1)),
  ];

  const move = (n: number) => setView(new Date(year, month + n, 1));
  const text = value.toLocaleDateString(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  const nav = (
    icon: keyof typeof MaterialCommunityIcons.glyphMap,
    step: number,
  ) => (
    <Pressable
      onPress={() => move(step)}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={`${step > 0 ? "+" : ""}${step}`}
      style={s.nav}
    >
      <MaterialCommunityIcons name={icon} size={20} color={c.primary} />
    </Pressable>
  );

  return (
    <View style={s.wrap}>
      <Text style={s.label}>{label}</Text>
      <Pressable
        onPress={() => {
          setView(startOfMonth(value));
          setOpen(true);
        }}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${text}`}
        style={s.field}
      >
        <Text style={s.fieldText} numberOfLines={1}>
          {text}
        </Text>
        <MaterialCommunityIcons
          name="calendar-outline"
          size={16}
          color={c.muted}
        />
      </Pressable>

      <BottomSheet visible={open} onClose={() => setOpen(false)} title={label}>
        <View style={s.header}>
          {nav("chevron-double-left", -12)}
          {nav("chevron-left", -1)}
          <Text style={s.month}>
            {view.toLocaleDateString(locale, {
              month: "long",
              year: "numeric",
            })}
          </Text>
          {nav("chevron-right", 1)}
          {nav("chevron-double-right", 12)}
        </View>

        <View style={s.grid}>
          {Array.from({ length: 7 }, (_, i) => (
            <Text key={`w${i}`} style={[s.cell, s.weekday]}>
              {new Date(2024, 0, 1 + i).toLocaleDateString(locale, {
                weekday: "short",
              })}
            </Text>
          ))}
          {cells.map((d, i) => {
            if (!d) return <View key={`e${i}`} style={s.cell} />;
            const selected = d.toDateString() === value.toDateString();
            const off = !!min && d < min;
            return (
              <Pressable
                key={d.getDate()}
                disabled={off}
                onPress={() => {
                  onChange(d);
                  setOpen(false);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected, disabled: off }}
                style={s.cell}
              >
                <View style={[s.day, selected && s.daySelected]}>
                  <Text
                    style={[
                      s.dayText,
                      off && { color: c.placeholder },
                      selected && { color: c.onPrimary },
                    ]}
                  >
                    {d.getDate()}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </BottomSheet>
    </View>
  );
}

const createStyles = (c: Colors) =>
  StyleSheet.create({
    wrap: { flex: 1, minWidth: 0, gap: 6 },
    label: { fontSize: 12, fontWeight: "500", color: c.ink },
    field: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      minHeight: 34,
      paddingHorizontal: 10,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    fieldText: { flex: 1, fontSize: 13, color: c.ink },
    header: { flexDirection: "row", alignItems: "center", marginBottom: 8 },
    nav: { padding: 6 },
    month: {
      flex: 1,
      textAlign: "center",
      fontSize: 14,
      fontWeight: "600",
      color: c.ink,
    },
    grid: { flexDirection: "row", flexWrap: "wrap" },
    cell: { width: "14.28%", alignItems: "center", paddingVertical: 2 },
    weekday: { textAlign: "center", fontSize: 11, color: c.muted },
    day: {
      width: 34,
      height: 34,
      borderRadius: 6,
      alignItems: "center",
      justifyContent: "center",
    },
    daySelected: { backgroundColor: c.primary },
    dayText: { fontSize: 13, color: c.ink },
  });
