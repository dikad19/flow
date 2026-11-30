import { ReactNode, useEffect, useRef } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LOCK_SUPPORTED } from "../lib/lockSupport";
import { AuthBackground } from "./AuthBackground";
import { AuthButton } from "./AuthButton";
import { authColors } from "./authTheme";
import { FormError } from "./TextField";

export type OnboardingStep = "profile" | "pin";

// Langkah 1 (Akun) selalu sudah selesai karena user baru saja daftar.
// Langkah PIN hanya ada kalau perangkat mendukung kunci aplikasi.
const STEPS: OnboardingStep[] = LOCK_SUPPORTED
  ? ["profile", "pin"]
  : ["profile"];
const TOTAL = 1 + STEPS.length;

type Action = {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
};

type Props = {
  /** langkah onboarding saat ini; kosongkan untuk layar tanpa indikator langkah */
  current?: OnboardingStep;
  title: string;
  subtitle?: string;
  /** error di atas tombol (hanya tampil kalau ada footer) */
  error?: string;
  /** tombol utama di bawah; kosongkan untuk layar yang submit otomatis (PIN) */
  footer?: Action;
  /** tombol kedua (ghost) di bawah tombol utama */
  secondary?: Action;
  /** tampilkan tombol kembali kalau ada */
  onBack?: () => void;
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
  children,
}: Props) {
  const insets = useSafeAreaInsets();
  const hasSteps = !!current;
  const index = current ? 1 + Math.max(0, STEPS.indexOf(current)) : 0; // 0 = Akun

  return (
    <View style={styles.root}>
      <AuthBackground />
      <KeyboardAwareScrollView
        bottomOffset={24}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 24 },
        ]}
      >
        {(hasSteps || onBack) && (
          <View style={styles.topRow}>
            {onBack ? (
              <Pressable
                onPress={onBack}
                style={styles.back}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Kembali"
              >
                <Ionicons
                  name="chevron-back"
                  size={20}
                  color={authColors.text}
                />
              </Pressable>
            ) : (
              <View style={styles.back} />
            )}
            {hasSteps && (
              <Text style={styles.stepText}>
                Langkah {index + 1} dari {TOTAL}
              </Text>
            )}
          </View>
        )}

        {hasSteps && <StepBar index={index} total={TOTAL} />}

        <View
          style={[
            styles.header,
            { marginTop: hasSteps ? 28 : onBack ? 12 : 40 },
          ]}
        >
          <Text style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>

        {children}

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
      </KeyboardAwareScrollView>
    </View>
  );
}

function StepBar({ index, total }: { index: number; total: number }) {
  const fill = useRef(new Animated.Value(0)).current;

  // segmen langkah aktif terisi pelan saat layar muncul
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

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: authColors.surface },
  content: { flexGrow: 1, paddingHorizontal: 24 },

  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  back: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  stepText: { fontSize: 13, color: authColors.muted },

  bar: { flexDirection: "row", gap: 6 },
  segment: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    overflow: "hidden",
    backgroundColor: authColors.border,
  },
  segmentFull: {
    width: "100%",
    height: "100%",
    backgroundColor: authColors.primary,
  },

  header: { marginBottom: 24 },
  title: {
    fontSize: 32,
    lineHeight: 38,
    fontWeight: "800",
    letterSpacing: -0.5,
    color: authColors.text,
  },
  subtitle: {
    marginTop: 10,
    fontSize: 14,
    lineHeight: 20,
    color: authColors.muted,
  },

  spacer: { flex: 1, minHeight: 24 },
  gap: { marginTop: 12 },
});
