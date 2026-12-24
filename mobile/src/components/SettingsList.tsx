import { Children, Fragment, isValidElement, ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useColors, useThemedStyles, type Colors } from "../lib/theme";

// Sama dengan layar lain
const R = 6;
const flatten = (node: ReactNode): ReactNode[] =>
  Children.toArray(node).flatMap((child) =>
    isValidElement<{ children?: ReactNode }>(child) && child.type === Fragment
      ? flatten(child.props.children)
      : [child],
  );
export function SettingsSection({
  title,
  children,
}: {
  title?: string;
  children: ReactNode;
}) {
  const s = useThemedStyles(createStyles);
  return (
    <View style={s.section}>
      {title ? <Text style={s.sectionTitle}>{title}</Text> : null}
      <View style={s.card}>
        {flatten(children).map((child, i) => (
          <View key={i} style={i > 0 && s.divider}>
            {child}
          </View>
        ))}
      </View>
    </View>
  );
}

type RowProps = {
  icon?: keyof typeof MaterialCommunityIcons.glyphMap;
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
  const c = useColors();
  const s = useThemedStyles(createStyles);

  const left = (
    <>
      {leading ??
        (icon ? (
          <View style={[s.iconBox, danger && s.iconBoxDanger]}>
            <MaterialCommunityIcons
              name={icon}
              size={16}
              color={danger ? c.error : c.primary}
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
    </>
  );

  const tail = (
    <>
      {right}
      {onPress && !right ? (
        <MaterialCommunityIcons
          name="chevron-right"
          size={16}
          color={c.placeholder}
        />
      ) : null}
    </>
  );

  if (!onPress) {
    return (
      <View style={s.row}>
        {left}
        {tail}
      </View>
    );
  }

  if (right) {
    return (
      <View style={[s.row, danger && s.rowDanger]}>
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          style={({ pressed }) => [s.rowMain, pressed && s.pressed]}
        >
          {left}
        </Pressable>
        {tail}
      </View>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        s.row,
        danger && s.rowDanger,
        pressed && s.pressed,
      ]}
    >
      {left}
      {tail}
    </Pressable>
  );
}

const createStyles = (c: Colors) =>
  StyleSheet.create({
    section: { gap: 6 },
    card: {
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
      overflow: "hidden",
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 10,
      paddingVertical: 8,
    },
    divider: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: c.line,
    },

    sectionTitle: {
      marginLeft: 6,
      fontSize: 11,
      fontWeight: "500",
      color: c.muted,
    },
    rowDanger: { backgroundColor: c.errorBg },
    pressed: { backgroundColor: c.track },
    iconBox: {
      width: 32,
      height: 32,
      borderRadius: R - 2,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.primarySoft,
    },
    rowMain: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    iconBoxDanger: { backgroundColor: "transparent" },
    texts: { flex: 1 },
    title: {
      fontSize: 12,
      textTransform: "capitalize",
      fontWeight: "500",
      color: c.ink,
    },
    titleDanger: { color: c.error },
    subtitle: { marginTop: 2, fontSize: 12, color: c.muted },
    value: { maxWidth: 120, fontSize: 13, color: c.muted },
    badge: {
      minWidth: 20,
      height: 20,
      paddingHorizontal: 6,
      borderRadius: R - 2,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.primary,
    },
    badgeText: { fontSize: 11, fontWeight: "600", color: c.onPrimary },
  });
