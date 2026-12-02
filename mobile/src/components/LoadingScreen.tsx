import { useEffect, useRef } from "react";
import { Animated, Easing, Image, StyleSheet, Text, View } from "react-native";
import { useThemedStyles, type Colors } from "../lib/theme";

const LOGO = require("../../assets/logo.png");

export function LoadingScreen({
  progress,
  onFinish,
}: {
  progress?: number;
  label?: string; // tidak ditampilkan lagi, dipertahankan agar pemanggil tidak error
  onFinish?: () => void;
}) {
  const s = useThemedStyles(createStyles);
  const fade = useRef(new Animated.Value(0)).current;

  // fade-in halus sekali saat layar muncul
  useEffect(() => {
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
    logo: { width: 30, height: 30 },
    brandText: {
      fontSize: 18,
      fontWeight: "500",
      letterSpacing: -0.5,
      color: c.ink,
    },
  });
