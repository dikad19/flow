import { useEffect, useRef, useState } from "react";
import { Alert, StyleSheet, View, Platform, LogBox } from "react-native";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { AuthProvider, useAuth } from "../lib/auth";
import { SpaceProvider } from "../lib/SpaceContext";
import { LoadingScreen } from "../components/LoadingScreen";
import {
  LOCK_SUPPORTED,
  LockScreen,
  clearLocalSecurity,
  hasLocalPin,
} from "../components/AppLock";
import { useBootstrap } from "../hooks/useAppBootstrap";
import { useTranslation } from "react-i18next";
import { initI18n } from "../i18n";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { useColors } from "../lib/theme";
import { loadThemeMode, useResolvedScheme } from "../lib/themeMode";
import { isWelcomePending, markWelcomePending } from "../lib/welcome";
import {
  Stack,
  ThemeProvider,
  DefaultTheme,
  DarkTheme,
  useRootNavigationState,
  useRouter,
  useSegments,
} from "expo-router";
import { askNotificationPermission } from "../lib/push";
import { usePushNotifications } from "../hooks/usePushNotifications";
import { ToastProvider } from "../components/Toast";
import { PrivacyProvider } from "../lib/privacy";

LogBox.ignoreLogs(["ROUTE_NAMES_CHANGED"]);
SplashScreen.preventAutoHideAsync();

const AUTH_ROUTES = [
  "",
  "login",
  "register",
  "forgot-password",
  "verify-email",
];

const PUBLIC_ROUTES = ["privacy", "terms"];
const ONBOARDING_FLOW = ["/onboarding/profile", "/onboarding/avatar"];

function RootNavigator() {
  const { t } = useTranslation();
  const colors = useColors();
  const scheme = useResolvedScheme();
  const base = scheme === "dark" ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: {
      ...base.colors,
      background: colors.paper,
      card: colors.surface,
      border: colors.line,
      primary: colors.primary,
    },
  };
  const { user, loading, locked, unlock, logout } = useAuth();
  const { ready, progress, label } = useBootstrap(user, loading);
  const [finished, setFinished] = useState(false);
  const segments = useSegments();
  const router = useRouter();
  const navState = useRootNavigationState();

  // abaikan group (auth), (tabs)
  const firstSegment =
    (segments as string[]).filter((s) => !s.startsWith("("))[0] ?? "";
  const isPublic = PUBLIC_ROUTES.includes(firstSegment);

  const markedFor = useRef<string | null>(null);
  usePushNotifications(!!user);
  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

  useEffect(() => {
    if (!ready || !finished) return;
    askNotificationPermission().catch((e) =>
      console.warn("[push] izin gagal", e),
    );
  }, [ready, finished]);

  useEffect(() => {
    if (!ready) setFinished(false);
  }, [ready]);

  useEffect(() => {
    if (isPublic || !ready || !finished || !navState?.key) return;
    let off = false;

    (async () => {
      const parts = segments.filter((s) => !s.startsWith("(")); // abaikan group (auth), (tabs)
      const first = parts[0] ?? "";
      const path = "/" + parts.join("/");

      if (!user) {
        if (!AUTH_ROUTES.includes(first)) {
          console.log("[guard] dilempar:", { first, segments });
          router.replace("/" as any);
        }
        return;
      }

      let required: string | null = null;
      if (!user.gender) required = "/onboarding/profile";
      else if (!user.avatarKey) required = "/onboarding/avatar";
      else if (LOCK_SUPPORTED && user.hasPin && !(await hasLocalPin()))
        required = "/onboarding/verify-pin";
      if (off) return;

      const onReset = path === "/onboarding/reset-pin";

      if (required) {
        if (
          required === "/onboarding/profile" &&
          markedFor.current !== user.id
        ) {
          markedFor.current = user.id;
          await markWelcomePending(user.id);
          if (off) return;
        }

        const reqIdx = ONBOARDING_FLOW.indexOf(required);
        const pathIdx = ONBOARDING_FLOW.indexOf(path);
        const allowed =
          path === required ||
          (onReset && required === "/onboarding/verify-pin") ||
          // boleh mundur ke langkah sebelumnya
          (reqIdx !== -1 && pathIdx !== -1 && pathIdx < reqIdx);
        if (!allowed) router.replace(required as any);
      } else {
        // Onboarding selesai
        const pending = await isWelcomePending(user.id);
        if (off) return;

        if (pending) {
          if (first !== "welcome") router.replace("/welcome" as any);
        } else if (
          (first === "onboarding" && !onReset) ||
          AUTH_ROUTES.includes(first)
        ) {
          router.replace("/home" as any);
        }
      }
    })();

    return () => {
      off = true;
    };
  }, [user, segments, ready, finished, navState?.key, isPublic]);

  // Halaman publik tidak menunggu sesi atau data dimuat
  if (!isPublic && (!ready || !finished)) {
    return (
      <LoadingScreen
        progress={ready ? 1 : Math.min(progress, 0.95)}
        label={label}
        onFinish={ready ? () => setFinished(true) : undefined}
      />
    );
  }

  // Belum login tapi route yang sedang tampil bukan halaman auth:
  // tutup dengan loading sampai router.replace("/login") selesai
  const redirectingToLogin =
    (!user && !isPublic && !AUTH_ROUTES.includes(firstSegment)) ||
    (!!user && firstSegment === "");

  const confirmForgot = () =>
    Alert.alert(t("lock.forgotTitle"), t("lock.forgotMessage"), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("lock.logout"),
        style: "destructive",
        onPress: async () => {
          await clearLocalSecurity();
          await logout();
        },
      },
    ]);

  return (
    <ThemeProvider value={navTheme}>
      <View style={{ flex: 1, backgroundColor: colors.paper }}>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.paper },
          }}
        >
          {/* isi Stack.Screen aslimu, kalau ada */}
        </Stack>

        {redirectingToLogin && (
          <View style={StyleSheet.absoluteFill}>
            <LoadingScreen progress={1} instant />
          </View>
        )}

        {user && locked && !isPublic && (
          <View style={StyleSheet.absoluteFill}>
            <LockScreen onUnlock={unlock} onForgot={confirmForgot} />
          </View>
        )}
      </View>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  const scheme = useResolvedScheme();

  useEffect(() => {
    Promise.all([initI18n(), loadThemeMode()]).finally(() => setReady(true));
  }, []);

  // Web: sembunyikan scrollbar supaya nggak makan lebar & bikin topbar geser
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const el = document.createElement("style");
    el.innerHTML = `
      * { scrollbar-width: none; }
      *::-webkit-scrollbar { display: none; }
    `;
    document.head.appendChild(el);
    return () => el.remove();
  }, []);

  useEffect(() => {
    if (Platform.OS !== "web") return;
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);

  if (!ready) return null;

  return (
    <KeyboardProvider>
      <AuthProvider>
        <PrivacyProvider>
          <SpaceProvider>
            <StatusBar style={scheme === "dark" ? "light" : "dark"} />
            <ToastProvider>
              <RootNavigator />
            </ToastProvider>
          </SpaceProvider>
        </PrivacyProvider>
      </AuthProvider>
    </KeyboardProvider>
  );
}
