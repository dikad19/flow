import { Pressable, StyleSheet, Text, View } from "react-native";
import { useThemedStyles, type Colors } from "../lib/theme";

type Props = {
  title: string;
  /** teks aksi di kanan, mis. "Lihat semua". Kosongkan untuk menyembunyikan. */
  actionLabel?: string;
  onAction?: () => void;
};

/** Judul bagian di dashboard, dengan satu aksi kecil di kanan. */
export function SectionHeader({ title, actionLabel, onAction }: Props) {
  const s = useThemedStyles(createStyles);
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

const createStyles = (c: Colors) =>
  StyleSheet.create({
    row: {
      flexDirection: "row",
      alignItems: "baseline",
      justifyContent: "space-between",
    },
    title: {
      fontSize: 14,
      fontWeight: "500",
      letterSpacing: -0.2,
      color: c.ink,
    },
    action: { fontSize: 12, fontWeight: "500", color: c.primary },
  });
