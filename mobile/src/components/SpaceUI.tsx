import { router } from "expo-router";
import {
  createContext,
  ReactNode,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useLayout } from "../lib/layout";
import { Edge, SafeAreaView } from "react-native-safe-area-context";
import {
  radius,
  space,
  useColors,
  useThemedStyles,
  type Colors,
} from "../lib/theme";
import { Role, ROLE_LABEL } from "../lib/spaces";
import { Button } from "./Button";
import type { NativeSyntheticEvent, NativeScrollEvent } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";

/** Teks di atas warna coin (kuning) selalu gelap, di light maupun dark. */
const ON_COIN = "#202B3E";

export function confirmAction(
  title: string,
  message: string,
  confirmText: string,
) {
  if (Platform.OS === "web") {
    return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  }
  return new Promise<boolean>((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: "Batal", style: "cancel", onPress: () => resolve(false) },
        {
          text: confirmText,
          style: "destructive",
          onPress: () => resolve(true),
        },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}

export function showMessage(title: string, message: string) {
  if (Platform.OS === "web") {
    window.alert(`${title}\n\n${message}`);
    return;
  }
  Alert.alert(title, message);
}

export const SHEET_OVERLAP = 30;

export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace("/");
}

type HeaderProps = {
  title: string;
  subtitle?: string;
  back?: boolean;
  onBack?: () => void;
};

// Slot header: ScreenHeader mendaftar ke Screen terdekat, lalu Screen
// merendernya di luar ScrollView (sticky). Jadi semua layar yang memakai
// <ScreenHeader /> di dalam children otomatis sticky.
const HeaderSlotContext = createContext<{
  set: (h: HeaderProps | null) => void;
} | null>(null);

export function Screen({
  children,
  refreshing,
  onRefresh,
  edges,
  header,
  stickyHeader,
  onScroll,
  padH,
  footer,
}: {
  children: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  edges?: Edge[];
  /** Konten selebar layar di paling atas (tanpa padding), mis. HeroHeader */
  header?: ReactNode;
  stickyHeader?: ReactNode;
  onScroll?: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
  /** Padding kiri-kanan kolom konten (default space.lg) */
  padH?: number;
  footer?: ReactNode;
}) {
  const c = useColors();
  const styles = useThemedStyles(createStyles);
  const { contentMax, padH: defaultPadH } = useLayout();
  const columnStyle = [
    styles.column,
    { maxWidth: contentMax, paddingHorizontal: padH ?? defaultPadH },
  ];

  const [slot, setSlot] = useState<HeaderProps | null>(null);
  const slotValue = useMemo(() => ({ set: setSlot }), []);
  // Layar yang memakai `header` (hero) atau `stickyHeader` manual tetap
  // berperilaku seperti sebelumnya
  const hoist = !header && !stickyHeader;
  const stickyNode = stickyHeader ?? (slot ? <HeaderView {...slot} /> : null);

  return (
    <HeaderSlotContext.Provider value={hoist ? slotValue : null}>
      <SafeAreaView style={styles.safe} edges={edges}>
        {stickyNode ? (
          <View style={styles.sticky}>
            <View style={[styles.column, styles.stickyColumn, columnStyle]}>
              {stickyNode}
            </View>
          </View>
        ) : null}

        <KeyboardAwareScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          bottomOffset={24}
          onScroll={onScroll}
          scrollEventThrottle={16}
          refreshControl={
            onRefresh ? (
              <RefreshControl
                refreshing={!!refreshing}
                onRefresh={onRefresh}
                tintColor={c.primary}
                colors={[c.primary]}
                progressBackgroundColor={c.surface}
              />
            ) : undefined
          }
        >
          {header}
          {header ? (
            <View style={styles.sheet}>
              <View style={columnStyle}>{children}</View>
            </View>
          ) : (
            <View style={columnStyle}>{children}</View>
          )}
        </KeyboardAwareScrollView>
        {footer ? (
          <View style={styles.footer}>
            <View
              style={[
                styles.footerInner,
                {
                  maxWidth: contentMax,
                  paddingHorizontal: padH ?? defaultPadH,
                },
              ]}
            >
              {footer}
            </View>
          </View>
        ) : null}
      </SafeAreaView>
    </HeaderSlotContext.Provider>
  );
}

function HeaderView({ title, subtitle, back = true, onBack }: HeaderProps) {
  const c = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.header}>
      <View style={styles.headerRow}>
        <View style={styles.headerSide}>
          {back ? (
            <Pressable
              onPress={onBack ?? goBack}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Kembali"
              style={styles.back}
            >
              <MaterialCommunityIcons
                name="chevron-left"
                size={22}
                color={c.ink}
              />
            </Pressable>
          ) : null}
        </View>
        <Text style={styles.title} accessibilityRole="header" numberOfLines={1}>
          {title}
        </Text>
        {/* spacer selebar sisi kiri supaya judul benar-benar di tengah */}
        <View style={styles.headerSide} />
      </View>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

export function ScreenHeader(props: HeaderProps) {
  const slot = useContext(HeaderSlotContext);
  const { title, subtitle, back = true } = props;
  const onBackRef = useRef(props.onBack);
  onBackRef.current = props.onBack;
  const hasOnBack = !!props.onBack;

  useLayoutEffect(() => {
    if (!slot) return;
    slot.set({
      title,
      subtitle,
      back,
      onBack: hasOnBack ? () => onBackRef.current?.() : undefined,
    });
    return () => slot.set(null);
  }, [slot, title, subtitle, back, hasOnBack]);

  if (slot) return null;
  return <HeaderView {...props} />;
}

export function Loading() {
  const c = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={c.primary} />
    </View>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.errorBox}>
      <Text style={styles.errorText}>{message}</Text>
      {onRetry ? (
        <Button title="Coba lagi" variant="secondary" onPress={onRetry} />
      ) : null}
    </View>
  );
}

export function EmptyState({
  title,
  body,
  children,
}: {
  title: string;
  body?: string;
  children?: ReactNode;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyTitle}>{title}</Text>
      {body ? <Text style={styles.emptyBody}>{body}</Text> : null}
      {children}
    </View>
  );
}

export function Card({
  children,
  onPress,
  style,
}: {
  children: ReactNode;
  onPress?: () => void;
  style?: object;
}) {
  const styles = useThemedStyles(createStyles);
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        style={({ pressed }) => [
          styles.card,
          pressed && { opacity: 0.85 },
          style,
        ]}
      >
        {children}
      </Pressable>
    );
  }
  return <View style={[styles.card, style]}>{children}</View>;
}

export function SectionTitle({ children }: { children: ReactNode }) {
  const styles = useThemedStyles(createStyles);
  return <Text style={styles.sectionTitle}>{children}</Text>;
}

const SPACE_ICON: Record<string, keyof typeof MaterialCommunityIcons.glyphMap> =
  {
    PERSONAL: "account-outline",
    COUPLE: "heart-outline",
    FAMILY: "account-group-outline",
  };

export function SpaceEmoji({
  type,
  size = 44,
}: {
  type?: string | null;
  size?: number;
}) {
  const c = useColors();
  const styles = useThemedStyles(createStyles);
  const name = (type && SPACE_ICON[type]) || "wallet-outline";
  return (
    <View
      style={[
        styles.emoji,
        { width: size, height: size, borderRadius: size <= 32 ? 4 : 6 },
      ]}
    >
      <MaterialCommunityIcons
        name={name}
        size={Math.round(size * 0.5)}
        color={c.primary}
      />
    </View>
  );
}

export function RoleBadge({ role }: { role: Role }) {
  const styles = useThemedStyles(createStyles);
  const owner = role === "OWNER";
  return (
    <View style={[styles.badge, owner && styles.badgeOwner]}>
      <Text style={[styles.badgeText, owner && styles.badgeTextOwner]}>
        {ROLE_LABEL[role]}
      </Text>
    </View>
  );
}

export function SmallButton({
  title,
  onPress,
  tone = "default",
  disabled,
  loading,
}: {
  title: string;
  onPress: () => void;
  tone?: "default" | "primary" | "danger";
  disabled?: boolean;
  loading?: boolean;
}) {
  const c = useColors();
  const styles = useThemedStyles(createStyles);
  const off = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.small,
        tone === "primary" && styles.smallPrimary,
        tone === "danger" && styles.smallDanger,
        (pressed || off) && { opacity: 0.6 },
      ]}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={tone === "primary" ? c.onPrimary : c.primary}
        />
      ) : (
        <Text
          style={[
            styles.smallText,
            tone === "primary" && { color: c.onPrimary },
            tone === "danger" && { color: c.error },
          ]}
        >
          {title}
        </Text>
      )}
    </Pressable>
  );
}

export function DangerButton({
  title,
  onPress,
  loading,
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
}) {
  const c = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      onPress={onPress}
      disabled={loading}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.danger,
        (pressed || loading) && { opacity: 0.6 },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={c.error} />
      ) : (
        <Text style={styles.dangerText}>{title}</Text>
      )}
    </Pressable>
  );
}

export function ChoiceRow<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string; hint?: string }[];
  onChange: (v: T) => void;
}) {
  const styles = useThemedStyles(createStyles);
  const current = options.find((o) => o.value === value);
  return (
    <View style={{ gap: space.sm }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.chips}>
        {options.map((o) => {
          const active = o.value === value;
          return (
            <Pressable
              key={o.value}
              onPress={() => onChange(o.value)}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {o.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {current?.hint ? <Text style={styles.hint}>{current.hint}</Text> : null}
    </View>
  );
}

const createStyles = (c: Colors) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.surface },
    scroll: { flexGrow: 1, paddingBottom: space.xl },
    sheet: {
      width: "100%",
      flexGrow: 1,
      marginTop: -SHEET_OVERLAP,
      backgroundColor: c.surface,
    },
    column: {
      width: "100%",
      flexGrow: 1,
      alignSelf: "center",
      gap: space.md,
      paddingVertical: space.md,
    },
    footerInner: {
      width: "100%",
      alignSelf: "center",
      paddingVertical: space.md,
    },
    footer: {
      borderTopWidth: 1,
      borderTopColor: c.line,
      backgroundColor: c.paper,
    },
    header: { gap: 2 },
    headerRow: { flexDirection: "row", alignItems: "center" },
    headerSide: { width: 36 },
    back: {
      width: 25,
      height: 25,
      marginLeft: -4,
      alignItems: "center",
      justifyContent: "center",
    },
    title: {
      flex: 1,
      textAlign: "center",
      fontSize: 16,
      lineHeight: 24,
      fontWeight: "500",
      marginTop: -2,
      color: c.ink,
    },
    subtitle: {
      fontSize: 13,
      lineHeight: 18,
      marginTop: 0,
      color: c.muted,
      maxWidth: "80%",
      alignSelf: "center",
      textAlign: "center",
    },
    center: { flex: 1, alignItems: "center", justifyContent: "center" },
    errorBox: {
      backgroundColor: c.errorBg,
      borderColor: c.errorLine,
      borderWidth: 1,
      borderRadius: radius.field,
      padding: space.md,
      gap: space.md,
    },
    errorText: { color: c.error, fontSize: 15, lineHeight: 22 },
    sticky: {
      backgroundColor: c.surface,
    },
    stickyColumn: { paddingVertical: 18 },
    empty: {
      borderWidth: 1,
      borderColor: c.line,
      borderStyle: "dashed",
      borderRadius: radius.field,
      padding: space.lg,
      gap: space.sm,
      alignItems: "flex-start",
    },
    emptyTitle: { fontSize: 17, fontWeight: "600", color: c.ink },
    emptyBody: { fontSize: 15, lineHeight: 22, color: c.muted },
    card: {
      backgroundColor: c.surface,
      borderColor: c.line,
      borderWidth: 1,
      borderRadius: 8,
      padding: space.md,
      gap: space.sm,
    },
    sectionTitle: {
      fontSize: 11,
      color: c.ink,
      marginTop: space.sm,
    },
    emoji: {
      backgroundColor: c.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    badge: {
      alignSelf: "flex-start",
      backgroundColor: c.paper,
      borderColor: c.line,
      borderWidth: 1,
      borderRadius: 999,
      paddingHorizontal: 15,
      paddingVertical: 2,
    },
    badgeOwner: { backgroundColor: c.coin, borderColor: c.coin },
    badgeText: { fontSize: 13, color: c.muted, fontWeight: "600" },
    badgeTextOwner: { color: ON_COIN },
    small: {
      minHeight: 40,
      paddingHorizontal: space.md,
      borderRadius: radius.button,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    smallPrimary: {
      backgroundColor: c.primary,
      borderColor: c.primary,
    },
    smallDanger: {
      borderColor: c.errorLine,
      backgroundColor: c.errorBg,
    },
    smallText: { fontSize: 14, fontWeight: "600", color: c.primary },
    danger: {
      minHeight: 40,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: c.errorLine,
      backgroundColor: c.errorBg,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: space.md,
    },
    dangerText: { color: c.error, fontSize: 14, fontWeight: "500" },
    fieldLabel: { fontSize: 14, fontWeight: "600", color: c.ink },
    chips: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
    chip: {
      minHeight: 40,
      paddingHorizontal: space.md,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    chipActive: { backgroundColor: c.primary, borderColor: c.primary },
    chipText: { fontSize: 15, color: c.ink, fontWeight: "500" },
    chipTextActive: { color: c.onPrimary },
    hint: { fontSize: 13, lineHeight: 18, color: c.muted },
  });
