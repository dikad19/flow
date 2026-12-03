import { ReactNode, useEffect, useRef } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LOCK_SUPPORTED } from "../lib/lockSupport";
import { useColors, useThemedStyles, type Colors } from "../lib/theme";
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
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const hasSteps = !!current;
  const index = current ? Math.max(0, STEPS.indexOf(current)) : 0;

  return (
    <View style={styles.root}>
      <KeyboardAwareScrollView
        bottomOffset={24}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top, paddingBottom: insets.bottom + 20 },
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
                <Ionicons name="chevron-back" size={20} color={colors.ink} />
              </Pressable>
            ) : (
              <View style={styles.back} />
            )}
          </View>
        )}

        {hasSteps && <StepBar index={index} total={TOTAL} />}

        <View
          style={[
            styles.header,
            { marginTop: hasSteps ? 24 : onBack ? 12 : 32 },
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
    content: { flexGrow: 1, paddingHorizontal: 15 },

    topRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 12,
    },
    back: {
      width: 40,
      height: 40,
      alignItems: "center",
      justifyContent: "center",
    },
    stepText: { fontSize: 12, color: c.muted },

    bar: { flexDirection: "row", gap: 6 },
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

    header: { marginBottom: 20 },
    title: {
      fontSize: 18,
      lineHeight: 28,
      fontWeight: "500",
      letterSpacing: -0.3,
      color: c.ink,
    },
    subtitle: {
      marginTop: 6,
      fontSize: 13,
      lineHeight: 19,
      color: c.muted,
    },

    spacer: { flex: 1, minHeight: 24 },
    gap: { marginTop: 12 },
  });
