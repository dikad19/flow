import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Category } from "../lib/finance";
import { CategoryIconName, categoryLabel, Glyph } from "./CategoryGlyph";
import { authColors } from "./authTheme";

const LIMIT = 8;

type Props = {
  label?: string;
  categories: Category[];
  value: string | null;
  onChange: (id: string) => void;
  error?: string;
};

/** Pilih kategori: grid 4 kolom. Tampil 8 dulu, sisanya lewat "Lihat semua". */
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
    // kategori terpilih selalu kelihatan, walau aslinya di luar 8 teratas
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
                style={[s.tile, selected && s.tileOn]}
              >
                <Glyph
                  name={CategoryIconName(c.icon)}
                  size={40}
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
  wrap: { gap: 8 },
  label: { fontSize: 14, fontWeight: "500", color: authColors.text },
  grid: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -4 },
  cell: { width: "25%", padding: 4 },
  tile: {
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: "transparent",
  },
  tileOn: {
    borderColor: authColors.primary,
    backgroundColor: authColors.primaryFaint,
  },
  name: {
    marginTop: 6,
    minHeight: 30,
    fontSize: 12,
    lineHeight: 15,
    textAlign: "center",
    color: authColors.text,
  },
  nameOn: { color: authColors.primary, fontWeight: "600" },
  more: { alignSelf: "center", paddingVertical: 4 },
  moreText: { fontSize: 13, fontWeight: "600", color: authColors.primary },
  error: { fontSize: 12, color: authColors.error },
});
