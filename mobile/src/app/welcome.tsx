import { useCallback, useEffect, useRef, useState } from "react";
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { Stack, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { AnimatedLogo } from "../components/AnimatedLogo";
import { AuthButton } from "../components/AuthButton";
import { useAuth } from "../lib/auth";
import { useLayout } from "../lib/layout";
import { finishWelcome } from "../lib/welcome";
import { useColors, useThemedStyles, type Colors } from "../lib/theme";

type IconName = React.ComponentProps<typeof Ionicons>["name"];

type Page = { key: "hello" | "wallets" | "track" | "plan" | "together"; icon: IconName | null };

// Halaman pertama = sambutan, sisanya = tur fitur
const PAGES: Page[] = [
  { key: "hello", icon: null },
  { key: "wallets", icon: "wallet-outline" },
  { key: "track", icon: "receipt-outline" },
  { key: "plan", icon: "pie-chart-outline" },
  { key: "together", icon: "people-outline" },
];

export default function WelcomeScreen() {
  const { t } = useTranslation();
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const { contentMax, padH } = useLayout();

  const listRef = useRef<FlatList<Page>>(null);
  const [width, setWidth] = useState(0);
  const [listH, setListH] = useState(0);
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);

  const firstName =
    (user?.name ?? user?.username ?? "").trim().split(/\s+/)[0] ||
    t("welcome.fallbackName");
  const last = index === PAGES.length - 1;

  // Flag langsung dipakai habis begitu halaman ini tampil, jadi welcome tidak
  // muncul lagi walau app ditutup di tengah tur. Checklist Home ikut aktif.
  useEffect(() => {
    if (user) finishWelcome(user.id);
  }, [user?.id]);

  const finish = useCallback(() => {
    if (busy) return;
    setBusy(true);
    router.replace("/");
  }, [busy, router]);

  const onNext = () => {
    if (last) {
      finish();
      return;
    }
    const next = index + 1;
    listRef.current?.scrollToIndex({ index: next, animated: true });
    setIndex(next);
  };

  const onBack = () => {
    if (index === 0) return;
    const prev = index - 1;
    listRef.current?.scrollToIndex({ index: prev, animated: true });
    setIndex(prev);
  };

  const onScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!width) return;
    const i = Math.round(e.nativeEvent.contentOffset.x / width);
    setIndex(Math.max(0, Math.min(PAGES.length - 1, i)));
  };

  return (
    <View
      style={[
        styles.root,
        { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 20 },
      ]}
    >
      {/* jangan bisa di-swipe back ke onboarding */}
      <Stack.Screen options={{ gestureEnabled: false }} />

      <View
        style={[styles.column, { maxWidth: contentMax }]}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      >
        <View style={[styles.topBar, { paddingHorizontal: padH }]}>
          {index > 0 ? (
            <Pressable
              onPress={onBack}
              hitSlop={10}
              style={styles.back}
              accessibilityRole="button"
              accessibilityLabel={t("welcome.back")}
            >
              <Ionicons name="chevron-back" size={22} color={colors.ink} />
            </Pressable>
          ) : (
            <View style={styles.back} />
          )}

          {!last && (
            <Pressable
              onPress={finish}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={t("welcome.skip")}
            >
              <Text style={styles.skip}>{t("welcome.skip")}</Text>
            </Pressable>
          )}
        </View>

        {width > 0 && (
          <FlatList
            ref={listRef}
            data={PAGES}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            keyExtractor={(p) => p.key}
            getItemLayout={(_, i) => ({
              length: width,
              offset: width * i,
              index: i,
            })}
            onMomentumScrollEnd={onScrollEnd}
            renderItem={({ item, index: i }) => (
              <View
                style={[
                  styles.page,
                  { width, height: listH || undefined, paddingHorizontal: padH + 8 },
                ]}
                accessible
                accessibilityLabel={t("welcome.pageA11y", {
                  current: i + 1,
                  total: PAGES.length,
                })}
              >
                {item.icon ? (
                  <View style={styles.iconWrap}>
                    <Ionicons name={item.icon} size={64} color={colors.primary} />
                  </View>
                ) : (
                  <AnimatedLogo size={72} />
                )}
                <Text style={styles.title} accessibilityRole="header">
                  {t(`welcome.${item.key}.title`, { name: firstName })}
                </Text>
                <Text style={styles.body}>{t(`welcome.${item.key}.body`)}</Text>
              </View>
            )}
            style={styles.list}
            onLayout={(e) => setListH(e.nativeEvent.layout.height)}
          />
        )}

        <View style={[styles.footer, { paddingHorizontal: padH }]}>
          <View style={styles.dots} accessibilityElementsHidden>
            {PAGES.map((p, i) => (
              <View
                key={p.key}
                style={[styles.dot, i === index && styles.dotActive]}
              />
            ))}
          </View>
          <AuthButton
            title={last ? t("welcome.start") : t("welcome.next")}
            onPress={onNext}
            loading={busy}
          />
        </View>
      </View>
    </View>
  );
}

const createStyles = (c: Colors) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: c.surface },
    column: { flex: 1, width: "100%", alignSelf: "center" },

    topBar: {
      minHeight: 32,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    back: {
      width: 32,
      height: 32,
      marginLeft: -6,
      alignItems: "center",
      justifyContent: "center",
    },
    skip: { fontSize: 14, fontWeight: "500", color: c.muted },

    list: { flex: 1 },
    page: {
      alignItems: "center",
      justifyContent: "center",
      gap: 14,
    },
    iconWrap: {
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 10,
    },
    title: {
      fontSize: 22,
      lineHeight: 30,
      fontWeight: "600",
      letterSpacing: -0.4,
      color: c.ink,
      textAlign: "center",
    },
    body: {
      fontSize: 14,
      lineHeight: 22,
      color: c.muted,
      textAlign: "center",
      maxWidth: 340,
    },

    footer: { gap: 20, paddingTop: 12 },
    dots: {
      flexDirection: "row",
      alignSelf: "center",
      gap: 6,
    },
    dot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: c.line,
    },
    dotActive: { width: 20, backgroundColor: c.primary },
  });