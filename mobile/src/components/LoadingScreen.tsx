import { useEffect, useRef } from "react";
import { Animated, Easing, Image, StyleSheet, Text, View } from "react-native";
import { LOGO } from "../lib/logo";
import { AuthBackground } from "./AuthBackground";
import { authColors } from "./authTheme";

export function LoadingScreen({
  progress,
  label,
  onFinish,
}: {
  progress: number;
  label: string;
  onFinish?: () => void;
}) {
  const bar = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(8)).current;

  // fade-in halus sekali saat layar muncul
  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, {
        toValue: 1,
        duration: 500,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(rise, {
        toValue: 0,
        duration: 500,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  useEffect(() => {
    Animated.timing(bar, {
      toValue: progress,
      duration: 400,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start(({ finished }) => {
      if (finished && progress >= 1 && onFinish) {
        setTimeout(onFinish, 200);
      }
    });
  }, [progress]);

  const width = bar.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });

  return (
    <View style={s.container}>
      <AuthBackground />
      <Animated.View
        style={[s.center, { opacity: fade, transform: [{ translateY: rise }] }]}
      >
        <Image source={LOGO} style={s.logoImg} resizeMode="contain" />
        <Text style={s.logo}>Poketto</Text>
        <Text style={s.tagline}>Catat, pantau, hemat.</Text>
      </Animated.View>

      <Animated.View style={[s.footer, { opacity: fade }]}>
        <View style={s.track}>
          <Animated.View style={[s.fill, { width }]} />
        </View>
        <Text style={s.label}>{label}</Text>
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
  center: {
    alignItems: "center",
  },
  logoImg: {
    width: 72,
    height: 72,
    marginBottom: 20,
  },
  logo: {
    fontSize: 28,
    fontWeight: "800",
    letterSpacing: -0.5,
    color: authColors.text,
  },
  tagline: {
    marginTop: 6,
    fontSize: 13,
    color: authColors.muted,
  },
  footer: {
    position: "absolute",
    bottom: 64,
    alignItems: "center",
  },
  track: {
    width: 120,
    height: 4,
    borderRadius: 2,
    backgroundColor: authColors.border,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    borderRadius: 2,
    backgroundColor: authColors.primary,
  },
  label: {
    marginTop: 12,
    fontSize: 12,
    color: authColors.muted,
    minHeight: 16,
  },
});
