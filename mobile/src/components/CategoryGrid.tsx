import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Category } from "../lib/finance";
import { CategoryIconName, categoryLabel, Glyph } from "./CategoryGlyph";
import { authColors } from "./authTheme";

const R = 6;
const LIMIT = 8;

type Props = {
  label?: string;
  categories: Category[];
  value: string | null;
  onChange: (id: string) => void;
  error?: string;
};

export function CategoryGrid({
  label = "Kategori",
  categories,
  value,
  onChange,
  error,
}: Props) {
  const [expanded, setExpanded] = useState(false);
  const collapsible = categories.length > LIMIT;

  let shown = categories;
  if (collapsible && !expanded) {
    shown = categories.slice(0, LIMIT);
    const picked = categories.find((c) => c.id === value);
    if (picked && !shown.includes(picked)) shown[LIMIT - 1] = picked;
  }

  return (
    <View style={s.wrap}>
      <Text style={s.label}>{label}</Text>
      <View style={s.grid} accessibilityRole="radiogroup">
        {shown.map((c) => {
          const selected = c.id === value;
          return (
            <View key={c.id} style={s.cell}>
              <Pressable
                onPress={() => onChange(c.id)}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={categoryLabel(c.name)}
                style={({ pressed }) => [
                  s.tile,
                  selected && s.tileOn,
                  pressed && { opacity: 0.8 },
                ]}
              >
                <Glyph
                  name={CategoryIconName(c.icon)}
                  size={36}
                  tint={selected ? "#FFFFFF" : authColors.primary}
                  bg={selected ? authColors.primary : authColors.primarySoft}
                />
                <Text style={[s.name, selected && s.nameOn]} numberOfLines={2}>
                  {categoryLabel(c.name)}
                </Text>
              </Pressable>
            </View>
          );
        })}
      </View>

      {collapsible && (
        <Pressable
          onPress={() => setExpanded((e) => !e)}
          hitSlop={8}
          accessibilityRole="button"
          style={s.more}
        >
          <Text style={s.moreText}>
            {expanded ? "Ringkas" : `Lihat semua (${categories.length})`}
          </Text>
        </Pressable>
      )}
      {error ? <Text style={s.error}>{error}</Text> : null}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { gap: 6 },
  label: { fontSize: 14, fontWeight: "600", color: authColors.text },
  grid: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -3 },
  cell: { width: "25%", padding: 3 },
  tile: {
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: R,
    borderWidth: 1.5,
    borderColor: "transparent",
  },
  tileOn: {
    borderColor: authColors.primary,
    backgroundColor: authColors.primaryFaint,
  },
  name: {
    marginTop: 6,
    minHeight: 28,
    fontSize: 11,
    lineHeight: 14,
    textAlign: "center",
    color: authColors.text,
  },
  nameOn: { color: authColors.primary, fontWeight: "600" },
  more: { alignSelf: "center", paddingVertical: 4 },
  moreText: { fontSize: 12, fontWeight: "600", color: authColors.primary },
  error: { fontSize: 12, color: authColors.error },
});
