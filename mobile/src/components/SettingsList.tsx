import { Children, ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../lib/theme";

/** Kelompok baris pengaturan dalam satu kartu, dengan pemisah otomatis antar baris. */
export function SettingsSection({
  title,
  children,
}: {
  title?: string;
  children: ReactNode;
}) {
  const rows = Children.toArray(children);
  return (
    <View style={s.section}>
      {title ? <Text style={s.sectionTitle}>{title}</Text> : null}
      <View style={s.card}>
        {rows.map((child, i) => (
          <View key={i}>
            {i > 0 ? <View style={s.divider} /> : null}
            {child}
          </View>
        ))}
      </View>
    </View>
  );
}

type RowProps = {
  icon?: keyof typeof Ionicons.glyphMap;
  /** pengganti ikon (mis. emoji space) */
  leading?: ReactNode;
  title: string;
  subtitle?: string;
  value?: string;
  badge?: number;
  onPress?: () => void;
  /** elemen kustom di kanan (switch, tombol kecil, dst). Menggantikan chevron. */
  right?: ReactNode;
  danger?: boolean;
};

export function SettingsRow({
  icon,
  leading,
  title,
  subtitle,
  value,
  badge,
  onPress,
  right,
  danger,
}: RowProps) {
  const content = (
    <>
      {leading ??
        (icon ? (
          <View style={[s.iconBox, danger && s.iconBoxDanger]}>
            <Ionicons
              name={icon}
              size={18}
              color={danger ? colors.error : colors.primary}
            />
          </View>
        ) : null)}
      <View style={s.texts}>
        <Text style={[s.title, danger && s.titleDanger]} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={s.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {value ? (
        <Text style={s.value} numberOfLines={1}>
          {value}
        </Text>
      ) : null}
      {badge ? (
        <View style={s.badge}>
          <Text style={s.badgeText}>{badge > 9 ? "9+" : badge}</Text>
        </View>
      ) : null}
      {right}
      {onPress && !right ? (
        <Ionicons name="chevron-forward" size={18} color={colors.placeholder} />
      ) : null}
    </>
  );

  if (!onPress) return <View style={s.row}>{content}</View>;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [s.row, pressed && s.pressed]}
    >
      {content}
    </Pressable>
  );
}

const s = StyleSheet.create({
  section: { gap: 8 },
  sectionTitle: {
    marginLeft: 4,
    fontSize: 13,
    fontWeight: "600",
    color: colors.muted,
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    overflow: "hidden",
  },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.line },

  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 60,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  pressed: { backgroundColor: colors.track },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primarySoft,
  },
  iconBoxDanger: { backgroundColor: colors.errorBg },
  texts: { flex: 1 },
  title: { fontSize: 15, fontWeight: "600", color: colors.ink },
  titleDanger: { color: colors.error },
  subtitle: { marginTop: 2, fontSize: 12.5, color: colors.muted },
  value: { maxWidth: 120, fontSize: 14, color: colors.muted },
  badge: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primary,
  },
  badgeText: { fontSize: 12, fontWeight: "700", color: "#FFFFFF" },
});
