import { useEffect } from "react";
import { AccessibilityInfo, Image, StyleSheet, Text, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { useColors, useThemedStyles, type Colors } from "../lib/theme";
import { useResolvedScheme } from "../lib/themeMode";

const LOGO = require("../../assets/logo.png");
const LOGO_SIZE = 30;
const PIVOT_X = LOGO_SIZE * 0.42;
const REST_DEG = -2;
const UP_DEG = 9;
const DOWN_DEG = -6;
const FLAP_EVERY_MS = 1800;
const ease = Easing.inOut(Easing.sin);

export function LoadingScreen({
  progress,
  onFinish,
}: {
  progress?: number;
  label?: string; // tidak ditampilkan lagi, dipertahankan agar pemanggil tidak error
  onFinish?: () => void;
}) {
  const c = useColors();
  const s = useThemedStyles(createStyles);
  const isDark = useResolvedScheme() === "dark";

  const fade = useSharedValue(0);
  const angle = useSharedValue(REST_DEG);

  // fade-in + naik tipis saat layar muncul
  useEffect(() => {
    fade.value = withTiming(1, {
      duration: 450,
      easing: Easing.out(Easing.cubic),
    });
  }, [fade]);

  // sayap mengepak berulang selama loading
  useEffect(() => {
    let alive = true;
    let reduceMotion = false;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => {
      reduceMotion = v;
    });

    const up = () => withTiming(UP_DEG, { duration: 320, easing: ease });
    const down = () => withTiming(DOWN_DEG, { duration: 215, easing: ease });

    const play = () => {
      if (!alive || reduceMotion) return;
      angle.value = withSequence(
        up(),
        down(),
        up(),
        down(),
        withTiming(REST_DEG, { duration: 350, easing: ease }),
      );
    };

    const first = setTimeout(play, 500);
    const timer = setInterval(play, FLAP_EVERY_MS);
    return () => {
      alive = false;
      clearTimeout(first);
      clearInterval(timer);
      cancelAnimation(angle);
    };
  }, [angle]);

  // tetap memanggil onFinish saat proses selesai (progress >= 1)
  useEffect(() => {
    if ((progress ?? 0) >= 1 && onFinish) {
      const t = setTimeout(onFinish, 200);
      return () => clearTimeout(t);
    }
  }, [progress, onFinish]);

  const brandStyle = useAnimatedStyle(() => ({
    opacity: fade.value,
    transform: [{ translateY: (1 - fade.value) * 8 }],
  }));

  const wingStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: PIVOT_X },
      { rotate: `${angle.value}deg` },
      { translateX: -PIVOT_X },
    ],
  }));

  return (
    <View style={s.container}>
      <Animated.View
        style={[s.brand, brandStyle]}
        accessible
        accessibilityLabel="Poketto"
      >
        <Animated.View style={wingStyle}>
          <Image
            source={LOGO}
            style={[s.logo, isDark ? { tintColor: c.primary } : null]}
            resizeMode="contain"
          />
        </Animated.View>
        <Text style={s.brandText}>Poketto</Text>
      </Animated.View>
    </View>
  );
}

/** Didefinisikan di level module supaya useThemedStyles (useMemo) stabil. */
const createStyles = (c: Colors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: c.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    brand: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    logo: { width: LOGO_SIZE, height: LOGO_SIZE },
    brandText: {
      fontSize: 18,
      fontWeight: "500",
      letterSpacing: -0.5,
      color: c.ink,
    },
  });
