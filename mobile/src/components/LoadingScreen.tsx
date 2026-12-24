import { useEffect } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useColors, useThemedStyles, type Colors } from "../lib/theme";
import { useResolvedScheme } from "../lib/themeMode";

const LOGO = require("../../assets/logo.png");
const LOGO_DARK = require("../../assets/logo-dark.png");
const LOGO_SIZE = 30;

export function LoadingScreen({
  progress,
  onFinish,
  instant,
}: {
  progress?: number;
  label?: string; // tidak ditampilkan lagi, dipertahankan agar pemanggil tidak error
  onFinish?: () => void;
  instant?: boolean; // lewati fade-in (dipakai sebagai overlay)
}) {
  const c = useColors();
  const s = useThemedStyles(createStyles);
  const isDark = useResolvedScheme() === "dark";

  const fade = useSharedValue(instant ? 1 : 0);

  // fade-in + naik tipis saat layar muncul
  useEffect(() => {
    if (instant) return;
    fade.value = withTiming(1, {
      duration: 450,
      easing: Easing.out(Easing.cubic),
    });
  }, [fade, instant]);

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

  return (
    <View style={s.container}>
      <Animated.View
        style={[s.brand, brandStyle]}
        accessible
        accessibilityLabel="Flow"
      >
        <Image
          source={isDark ? LOGO_DARK : LOGO}
          style={s.logo}
          resizeMode="contain"
        />
        <Text style={s.brandText}>Flow</Text>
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
