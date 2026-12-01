import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors } from "../lib/theme";

type Props = {
  title: string;
  /** teks aksi di kanan, mis. "Lihat semua". Kosongkan untuk menyembunyikan. */
  actionLabel?: string;
  onAction?: () => void;
};

/** Judul bagian di dashboard, dengan satu aksi kecil di kanan. */
export function SectionHeader({ title, actionLabel, onAction }: Props) {
  return (
    <View style={s.row}>
      <Text style={s.title} accessibilityRole="header">
        {title}
      </Text>
      {actionLabel && onAction ? (
        <Pressable onPress={onAction} hitSlop={10} accessibilityRole="button">
          <Text style={s.action}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    paddingHorizontal: 4,
  },
  title: {
    fontSize: 14,
    fontWeight: "500",
    letterSpacing: -0.2,
    color: colors.ink,
  },
  action: { fontSize: 12, fontWeight: "500", color: colors.primary },
});
