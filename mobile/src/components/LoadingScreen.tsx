import { useEffect, useRef } from "react";
import { Animated, Easing, Image, StyleSheet, Text, View } from "react-native";
import { authColors } from "./authTheme";

const LOGO = require("../../assets/logo.png");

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
  const fade = useRef(new Animated.Value(instant ? 1 : 0)).current;

  // fade-in halus sekali saat layar muncul
  useEffect(() => {
    if (instant) return;
    Animated.timing(fade, {
      toValue: 1,
      duration: 400,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, []);

  // tetap memanggil onFinish saat proses selesai (progress >= 1)
  useEffect(() => {
    if ((progress ?? 0) >= 1 && onFinish) {
      const t = setTimeout(onFinish, 200);
      return () => clearTimeout(t);
    }
  }, [progress]);

  return (
    <View style={s.container}>
      <Animated.View
        style={[s.brand, { opacity: fade }]}
        accessible
        accessibilityLabel="Poketto"
      >
        <Image source={LOGO} style={s.logo} resizeMode="contain" />
        <Text style={s.brandText}>Poketto</Text>
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: authColors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  brand: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  logo: { width: 30, height: 30 },
  brandText: {
    fontSize: 18,
    fontWeight: "500",
    letterSpacing: -0.5,
    color: authColors.text,
  },
});
