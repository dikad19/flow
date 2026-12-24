import { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
} from "react-native";
import { Stack, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { AnimatedLogo } from "../components/AnimatedLogo";
import { useAuth } from "../lib/auth";
import { useLayout } from "../lib/layout";
import { finishWelcome } from "../lib/welcome";
import { useThemedStyles, type Colors } from "../lib/theme";

type Page = {
  key: "hello" | "wallets" | "track" | "plan" | "together";
  image: ImageSourcePropType;
};

const PAGES: Page[] = [
  {
    key: "hello",
    image: require("../../assets/illustrations/welcome-hello.png"),
  },
  {
    key: "wallets",
    image: require("../../assets/illustrations/welcome-wallet.png"),
  },
  {
    key: "track",
    image: require("../../assets/illustrations/welcome-bills.png"),
  },
  {
    key: "plan",
    image: require("../../assets/illustrations/welcome-goals.png"),
  },
  {
    key: "together",
    image: require("../../assets/illustrations/welcome-space.png"),
  },
];

export default function WelcomeScreen() {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const { contentMax, padH } = useLayout();
  const x = useRef(new Animated.Value(0)).current;
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const firstName =
    (user?.name ?? user?.username ?? "").trim().split(/\s+/)[0] ||
    t("welcome.fallbackName");
  const last = index === PAGES.length - 1;
  const art = Math.max(0, Math.min(size.w, size.h - 140, 320));

  useEffect(() => {
    if (user) finishWelcome(user.id);
  }, [user?.id]);

  // Jaga posisi slide kalau lebar layar berubah (rotasi / resize)
  useEffect(() => {
    x.setValue(-index * size.w);
  }, [size.w, x]);

  const finish = useCallback(() => {
    if (busy) return;
    setBusy(true);
    router.replace("/");
  }, [busy, router]);

  const goNext = () => {
    const next = Math.min(index + 1, PAGES.length - 1);
    setIndex(next);
    Animated.timing(x, {
      toValue: -next * size.w,
      duration: 320,
      useNativeDriver: false,
    }).start();
  };

  return (
    <View
      style={[
        styles.root,
        { paddingTop: insets.top, paddingBottom: insets.bottom },
      ]}
    >
      <Stack.Screen options={{ gestureEnabled: false }} />
      <View
        style={[
          styles.column,
          { maxWidth: contentMax + padH * 2, paddingHorizontal: padH },
        ]}
      >
        <View style={styles.topBar}>
          <View style={styles.brand} accessible accessibilityLabel="Flow">
            <AnimatedLogo size={30} />
            <Text style={styles.brandText}>Flow</Text>
          </View>
          {!last ? (
            <Pressable
              onPress={finish}
              hitSlop={10}
              style={styles.skipBtn}
              accessibilityRole="button"
              accessibilityLabel={t("welcome.skip")}
            >
              <Text style={styles.skip}>{t("welcome.skip")}</Text>
            </Pressable>
          ) : null}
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
          <View style={styles.carousel}>
            <Animated.View
              style={[styles.track, { transform: [{ translateX: x }] }]}
            >
              {PAGES.map((p, i) => (
                <View
                  key={p.key}
                  style={[styles.slide, { width: size.w }]}
                  aria-hidden={i !== index}
                  accessible
                  accessibilityLabel={t("welcome.pageA11y", {
                    current: i + 1,
                    total: PAGES.length,
                  })}
                >
                  <Image
                    source={p.image}
                    style={{ width: art, height: art }}
                    resizeMode="contain"
                    accessible={false}
                  />
                  <Text style={styles.title} accessibilityRole="header">
                    {t(`welcome.${p.key}.title`, { name: firstName })}
                  </Text>
                  <Text style={styles.body}>{t(`welcome.${p.key}.body`)}</Text>
                </View>
              ))}
            </Animated.View>
          </View>

          {/* Indikator saja, tidak bisa ditekan */}
          <View style={styles.dots}>
            {PAGES.map((p, i) => (
              <View
                key={p.key}
                style={[styles.dot, i === index && styles.dotOn]}
              />
            ))}
          </View>
        </View>

        <Pressable
          onPress={last ? finish : goNext}
          disabled={busy}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.btn,
            (pressed || busy) && { opacity: 0.8 },
          ]}
        >
          <Text style={styles.btnText}>
            {last ? t("welcome.start") : t("welcome.next")}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const createStyles = (c: Colors) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: c.surface },
    column: {
      flex: 1,
      width: "100%",
      alignSelf: "center",
      paddingTop: 17,
      paddingBottom: 16,
      gap: 16,
    },
    topBar: { justifyContent: "center" },
    brand: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },
    skipBtn: { position: "absolute", right: 0 },
    brandText: { fontSize: 16, fontWeight: "500", color: c.ink },
    skip: { fontSize: 13, fontWeight: "500", color: c.muted },
    middle: { flex: 1, justifyContent: "center", gap: 12 },
    carousel: { overflow: "hidden" },
    track: { flexDirection: "row" },
    slide: { alignItems: "center", gap: 8 },
    title: {
      fontSize: 17,
      marginTop: 5,
      fontWeight: "500",
      textAlign: "center",
      color: c.ink,
    },
    body: {
      fontSize: 13,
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
    btn: {
      minHeight: 40,
      borderRadius: 6,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.primary,
    },
    btnText: { fontSize: 14, fontWeight: "500", color: c.onPrimary },
  });
