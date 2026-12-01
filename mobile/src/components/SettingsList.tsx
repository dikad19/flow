import { Children, ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../lib/theme";

// Sama dengan layar lain
const R = 6;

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
          <View key={i}>{child}</View>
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
              size={16}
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
        <Ionicons name="chevron-forward" size={16} color={colors.placeholder} />
      ) : null}
    </>
  );

  if (!onPress) return <View style={s.row}>{content}</View>;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      // di SettingsRow, pada Pressable / View row
      style={({ pressed }) => [
        s.row,
        danger && s.rowDanger,
        pressed && s.pressed,
      ]}
    >
      {content}
    </Pressable>
  );
}

const s = StyleSheet.create({
  section: { gap: 6 },

  card: {
    gap: 4,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 8,
    paddingVertical: 10,
    backgroundColor: colors.paper,
    borderRadius: R,
  },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.line },

  sectionTitle: {
    marginLeft: 6,
    fontSize: 11,
    fontWeight: "500",
    color: colors.muted,
  },
  rowDanger: { backgroundColor: colors.errorBg },
  pressed: { backgroundColor: colors.track },
  iconBox: {
    width: 32,
    height: 32,
    borderRadius: R - 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primarySoft,
  },
  iconBoxDanger: { backgroundColor: "transparent" },
  texts: { flex: 1 },
  title: { fontSize: 14, fontWeight: "500", color: colors.ink },
  titleDanger: { color: colors.error },
  subtitle: { marginTop: 2, fontSize: 12, color: colors.muted },
  value: { maxWidth: 120, fontSize: 13, color: colors.muted },
  badge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: R - 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primary,
  },
  badgeText: { fontSize: 11, fontWeight: "600", color: "#FFFFFF" },
});
