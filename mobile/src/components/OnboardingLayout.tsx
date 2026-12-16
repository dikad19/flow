import { ReactNode, useEffect, useRef } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useLayout } from "../lib/layout";
import { LOCK_SUPPORTED } from "../lib/lockSupport";
import { useColors, useThemedStyles, type Colors } from "../lib/theme";
import { AnimatedLogo } from "./AnimatedLogo";
import { AuthButton } from "./AuthButton";
import { FormError } from "./TextField";

export type OnboardingStep = "profile" | "avatar" | "pin";

const STEPS: OnboardingStep[] = LOCK_SUPPORTED
  ? ["profile", "avatar", "pin"]
  : ["profile", "avatar"];
const TOTAL = STEPS.length;

type Action = {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
};

type Props = {
  current?: OnboardingStep;
  title: string;
  subtitle?: string;
  error?: string;
  footer?: Action;
  secondary?: Action;
  onBack?: () => void;
  /**
   * true = children memenuhi sisa layar sampai ke dasar, tanpa padding
   * samping dan bawah (dipakai untuk numpad PIN). Header tetap berpadding.
   * Layar jadi tidak bisa di-scroll.
   */
  edgeToEdge?: boolean;
  /** tampilkan logo di tengah, paling atas (di atas judul) */
  showLogo?: boolean;
  children: ReactNode;
};

export function OnboardingLayout({
  current,
  title,
  subtitle,
  error,
  footer,
  secondary,
  onBack,
  edgeToEdge = false,
  showLogo = false,
  children,
}: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const { contentMax, padH } = useLayout();
  const hasSteps = !!current;
  const index = current ? Math.max(0, STEPS.indexOf(current)) : 0;

  return (
    <View style={styles.root}>
      <KeyboardAwareScrollView
        bottomOffset={24}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        scrollEnabled={!edgeToEdge}
        bounces={!edgeToEdge}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + 20,
            paddingBottom: edgeToEdge ? 0 : insets.bottom + 20,
            paddingHorizontal: edgeToEdge ? 0 : padH,
          },
        ]}
      >
        {/* kolom konten: dibatasi lebarnya dan di-center di tablet/desktop */}
        <View style={[styles.column, { maxWidth: contentMax }]}>
          <View style={edgeToEdge ? { paddingHorizontal: padH } : undefined}>
            {showLogo ? (
              <View style={styles.logo} accessible accessibilityLabel="Flow">
                <AnimatedLogo size={48} />
              </View>
            ) : null}

            <View style={styles.titleRow}>
              {onBack ? (
                <Pressable
                  onPress={onBack}
                  style={styles.back}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Kembali"
                >
                  <MaterialCommunityIcons name="chevron-left" size={22} color={colors.ink} />
                </Pressable>
              ) : (
                <View style={styles.back} />
              )}

              <View style={styles.titleBlock}>
                <Text style={styles.title} accessibilityRole="header">
                  {title}
                </Text>
                {subtitle ? (
                  <Text style={styles.subtitle}>{subtitle}</Text>
                ) : null}
              </View>

              {/* penyeimbang di kanan, selebar tombol back */}
              <View style={styles.back} />
            </View>

            {hasSteps && <StepBar index={index} total={TOTAL} />}
          </View>

          {/* body mengisi sisa tinggi kalau tidak ada footer */}
          <View style={[styles.body, !footer && styles.bodyFill]}>
            {children}
          </View>

          {footer && (
            <>
              <View style={styles.spacer} />
              <FormError message={error} />
              <AuthButton
                title={footer.label}
                onPress={footer.onPress}
                loading={footer.loading}
                disabled={footer.disabled}
              />
              {secondary && (
                <View style={styles.gap}>
                  <AuthButton
                    variant="ghost"
                    title={secondary.label}
                    onPress={secondary.onPress}
                    loading={secondary.loading}
                    disabled={secondary.disabled}
                  />
                </View>
              )}
            </>
          )}
        </View>
      </KeyboardAwareScrollView>
    </View>
  );
}

function StepBar({ index, total }: { index: number; total: number }) {
  const styles = useThemedStyles(createStyles);
  const fill = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fill, {
      toValue: 1,
      duration: 450,
      useNativeDriver: false,
    }).start();
  }, [fill]);

  const width = fill.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });

  return (
    <View
      style={styles.bar}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 1, max: total, now: index + 1 }}
    >
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={styles.segment}>
          {i < index && <View style={styles.segmentFull} />}
          {i === index && (
            <Animated.View style={[styles.segmentFull, { width }]} />
          )}
        </View>
      ))}
    </View>
  );
}

const createStyles = (c: Colors) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: c.surface },
    content: { flexGrow: 1 },

    column: {
      flex: 1,
      width: "100%",
      alignSelf: "center",
    },

    logo: { alignItems: "center", marginBottom: 12 },

    titleRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      justifyContent: "space-between",
    },
    back: {
      width: 20,
      height: 20,
      marginTop: 6,
      marginLeft: -4,
      alignItems: "center",
      justifyContent: "center",
    },
    titleBlock: { flex: 1, alignItems: "center", paddingHorizontal: 8 },
    title: {
      fontSize: 16,
      fontWeight: "500",
      letterSpacing: -0.3,
      color: c.ink,
      textAlign: "center",
      paddingTop: 4,
    },
    subtitle: {
      marginTop: 4,
      fontSize: 13,
      marginBottom: 14,
      color: c.muted,
      maxWidth: "85%",
      textAlign: "center",
    },

    bar: { flexDirection: "row", gap: 6, marginTop: 16, marginBottom: 10 },
    segment: {
      flex: 1,
      height: 4,
      borderRadius: 2,
      overflow: "hidden",
      backgroundColor: c.line,
    },
    segmentFull: {
      width: "100%",
      height: "100%",
      backgroundColor: c.primary,
    },

    body: { marginTop: 24 },
    bodyFill: { flex: 1 },

    spacer: { flex: 1, minHeight: 24 },
    gap: { marginTop: 12 },
  });
