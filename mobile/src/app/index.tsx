import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Animated,
  Image,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AnimatedLogo } from "../components/AnimatedLogo";
import { useLayout } from "../lib/layout";
import { useThemedStyles, type Colors } from "../lib/theme";
import { useResolvedScheme } from "../lib/themeMode";

// Urutan cerita: catat → berdua → rem jajan → keluarga → capai target
const SLIDES = [
  {
    key: "relax",
    image: require("../../assets/illustrations/ilustration-0.png"),
  },
  {
    key: "together",
    image: require("../../assets/illustrations/ilustration-1.png"),
  },
  {
    key: "snack",
    image: require("../../assets/illustrations/ilustration-2.png"),
  },
  {
    key: "home",
    image: require("../../assets/illustrations/ilustration-3.png"),
  },
  {
    key: "goal",
    image: require("../../assets/illustrations/ilustration-4.png"),
  },
];

const AUTOPLAY_MS = 4000;

export default function LandingScreen() {
  const { t } = useTranslation();
  const { contentMax, padH } = useLayout();
  const styles = useThemedStyles(makeStyles);
  const dark = useResolvedScheme() === "dark";
  const x = useRef(new Animated.Value(0)).current;
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [page, setPage] = useState(0);
  const [dragging, setDragging] = useState(false);
  // PanResponder dibuat sekali, jadi nilai terbaru dibaca lewat ref
  const live = useRef({ w: 0, page: 0 });
  live.current = { w: size.w, page };

  // sisakan ruang untuk judul dan deskripsi di layar pendek
  const art = Math.max(0, Math.min(size.w, size.h - 140, 320));

  const goTo = (i: number) => {
    setPage(i);
    Animated.timing(x, {
      toValue: -i * live.current.w,
      duration: 320,
      useNativeDriver: false,
    }).start();
  };

  // posisi ikut menyesuaikan kalau lebar layar berubah
  useEffect(() => {
    x.setValue(-live.current.page * size.w);
  }, [size.w, x]);

  // jalan otomatis, berhenti selama digeser
  useEffect(() => {
    if (dragging || !size.w) return;
    const id = setTimeout(() => goTo((page + 1) % SLIDES.length), AUTOPLAY_MS);
    return () => clearTimeout(id);
  }, [page, dragging, size.w]);

  const release = (dx: number, vx: number) => {
    const { w, page: from } = live.current;
    let next = from;
    if (dx < -w * 0.2 || vx < -0.4) next = from + 1;
    else if (dx > w * 0.2 || vx > 0.4) next = from - 1;
    goTo(Math.max(0, Math.min(SLIDES.length - 1, next)));
    setDragging(false);
  };

  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) =>
        Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderGrant: () => {
        x.stopAnimation();
        setDragging(true);
      },
      onPanResponderMove: (_, g) =>
        x.setValue(-live.current.page * live.current.w + g.dx),
      onPanResponderTerminationRequest: () => false,
      onPanResponderRelease: (_, g) => release(g.dx, g.vx),
      onPanResponderTerminate: (_, g) => release(g.dx, g.vx),
    }),
  ).current;

  return (
    <SafeAreaView style={styles.safe}>
      <View
        style={[
          styles.column,
          { maxWidth: contentMax + padH * 2, paddingHorizontal: padH },
        ]}
      >
        <View style={styles.brand} accessible accessibilityLabel="Flow">
          <AnimatedLogo size={30} />
          <Text style={styles.brandText}>Flow</Text>
        </View>

        <View
          style={styles.middle}
          onLayout={(e) =>
            setSize({
              w: e.nativeEvent.layout.width,
              h: e.nativeEvent.layout.height,
            })
          }
        >
          <View style={styles.carousel} {...pan.panHandlers}>
            <Animated.View
              pointerEvents="none"
              style={[styles.track, { transform: [{ translateX: x }] }]}
            >
              {SLIDES.map((s) => (
                <View key={s.key} style={[styles.slide, { width: size.w }]}>
                  {/* di dark mode diberi alas putih supaya garis gambar tetap terlihat */}
                  <View style={dark && styles.artDark}>
                    <Image
                      source={s.image}
                      style={{ width: art, height: art }}
                      resizeMode="contain"
                      accessible={false}
                    />
                  </View>
                  <Text style={styles.title}>
                    {t(`landing.${s.key}.title`)}
                  </Text>
                  <Text style={styles.body}>{t(`landing.${s.key}.body`)}</Text>
                </View>
              ))}
            </Animated.View>
          </View>

          <View style={styles.dots}>
            {SLIDES.map((s, i) => (
              <Pressable
                key={s.key}
                onPress={() => goTo(i)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`${i + 1} / ${SLIDES.length}`}
                accessibilityState={{ selected: i === page }}
                style={[styles.dot, i === page && styles.dotOn]}
              />
            ))}
          </View>
        </View>

        <View style={styles.actions}>
          <Pressable
            onPress={() => router.push("/register")}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.btn,
              styles.primary,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.primaryText}>{t("landing.register")}</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push("/login")}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.btn,
              styles.secondary,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.secondaryText}>{t("landing.login")}</Text>
          </Pressable>
          {/* <View style={styles.links}>
            <Text
              style={styles.link}
              onPress={() => router.push("/terms" as any)}
            >
              {t("landing.terms")}
            </Text>
            <Text
              style={styles.link}
              onPress={() => router.push("/privacy" as any)}
            >
              {t("landing.privacy")}
            </Text>
          </View> */}
        </View>
      </View>
    </SafeAreaView>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.surface },
    column: {
      flex: 1,
      width: "100%",
      maxWidth: 420,
      alignSelf: "center",
      paddingTop: 32,
      paddingBottom: 24,
      gap: 16,
    },
    brand: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },
    brandText: { fontSize: 16, fontWeight: "500", color: "#0F183D" },
    middle: { flex: 1, justifyContent: "center", gap: 12 },
    carousel: { overflow: "hidden", userSelect: "none" },
    track: { flexDirection: "row" },
    slide: {
      alignItems: "center",
      gap: 8,
    },
    artDark: { backgroundColor: "#FFFFFF", borderRadius: 24 },
    title: {
      fontSize: 20,
      marginTop: 5,
      fontWeight: "500",
      textAlign: "center",
      color: c.ink,
    },
    body: {
      fontSize: 15,
      textAlign: "center",
      maxWidth: "80%",
      color: c.muted,
    },
    dots: {
      flexDirection: "row",
      justifyContent: "center",
      gap: 6,
      marginTop: 15,
    },
    dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: c.line },
    dotOn: { width: 20, backgroundColor: c.primary },
    actions: { gap: 8 },
    btn: {
      minHeight: 40,
      borderRadius: 6,
      alignItems: "center",
      justifyContent: "center",
    },
    primary: {
      backgroundColor: c.primary,
      fontWeight: 500,
      textTransform: "capitalize",
    },
    secondary: {
      backgroundColor: c.primarySoft,
      fontWeight: 500,
      textTransform: "capitalize",
    },
    pressed: { opacity: 0.8 },
    primaryText: { fontSize: 14, fontWeight: "700", color: c.onPrimary },
    secondaryText: { fontSize: 14, fontWeight: "700", color: c.primary },
    links: { flexDirection: "row", justifyContent: "center", gap: 20 },
    link: { fontSize: 12, color: c.muted },
  });
