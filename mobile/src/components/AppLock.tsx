/**
 * Install:
 *   npx expo install expo-local-authentication expo-secure-store expo-crypto
 *
 * app.json:
 * {
 *   "expo": {
 *     "plugins": [
 *       ["expo-local-authentication", { "faceIDPermission": "Izinkan $(PRODUCT_NAME) memakai Face ID untuk membuka aplikasi." }]
 *     ]
 *   }
 * }
 * Catatan: Face ID TIDAK jalan di Expo Go (iOS). Pakai development build:
 *   npx expo run:ios  /  eas build --profile development
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  AppState,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as LocalAuthentication from "expo-local-authentication";
import * as SecureStore from "expo-secure-store";
import * as Crypto from "expo-crypto";
import { Ionicons } from "@expo/vector-icons";
import i18n from "i18next";
import { useTranslation } from "react-i18next";
import { LOCK_SUPPORTED } from "../lib/lockSupport";
import { OnboardingLayout } from "./OnboardingLayout";
import { AnimatedLogo } from "./AnimatedLogo";
import { authColors } from "./authTheme";

export function AuthLogo({ size = 48 }: { size?: number }) {
  return (
    <View accessible accessibilityLabel="Flow">
      <AnimatedLogo size={size} />
    </View>
  );
}

// tetap diekspor dari sini supaya import lama (_layout, lib/auth) tidak berubah
export { LOCK_SUPPORTED };

/* ===================================================================
   1) PENYIMPANAN PIN LOKAL (SecureStore = Keychain iOS / Keystore Android)
   =================================================================== */
export const PIN_LENGTH = 6;
const MAX_FAILS = 5;
const LOCK_MS = 5 * 60 * 1000;
const K = {
  hash: "pin_hash",
  salt: "pin_salt",
  fails: "pin_fails",
  lock: "pin_lock_until",
  bio: "bio_enabled",
  owner: "pin_owner",
};

const toHex = (b: Uint8Array) =>
  Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
const hashPin = (pin: string, salt: string) =>
  Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `${salt}:${pin}`,
  );

export const isWeakPin = (p: string) =>
  /^(\d)\1{5}$/.test(p) || "0123456789".includes(p) || "9876543210".includes(p);

export async function hasLocalPin() {
  if (!LOCK_SUPPORTED) return false;
  try {
    return !!(await SecureStore.getItemAsync(K.hash));
  } catch {
    return false;
  }
}

export async function savePinLocally(pin: string) {
  if (!LOCK_SUPPORTED) return;
  const salt = toHex(Crypto.getRandomBytes(16));
  await SecureStore.setItemAsync(K.salt, salt);
  await SecureStore.setItemAsync(K.hash, await hashPin(pin, salt));
  await SecureStore.deleteItemAsync(K.fails);
  await SecureStore.deleteItemAsync(K.lock);
}

/** Panggil saat logout */
export async function clearLocalSecurity() {
  if (!LOCK_SUPPORTED) return;
  try {
    await Promise.all(
      Object.values(K).map((k) => SecureStore.deleteItemAsync(k)),
    );
  } catch {}
}

/**
 * Panggil setelah login/daftar berhasil. PIN lokal dipertahankan kalau akun yang sama
 * login lagi di HP ini, dan dihapus kalau yang login akun lain.
 */
export async function claimDeviceFor(userId: string) {
  if (!LOCK_SUPPORTED) return;
  try {
    const owner = await SecureStore.getItemAsync(K.owner);
    if (owner && owner !== userId) await clearLocalSecurity();
    await SecureStore.setItemAsync(K.owner, userId);
  } catch {}
}

export async function verifyPin(
  pin: string,
): Promise<{ ok: boolean; lockedUntil?: number; remaining?: number }> {
  const lock = Number((await SecureStore.getItemAsync(K.lock)) ?? 0);
  if (lock > Date.now()) return { ok: false, lockedUntil: lock };

  const [salt, stored] = await Promise.all([
    SecureStore.getItemAsync(K.salt),
    SecureStore.getItemAsync(K.hash),
  ]);
  if (salt && stored && (await hashPin(pin, salt)) === stored) {
    await SecureStore.deleteItemAsync(K.fails);
    await SecureStore.deleteItemAsync(K.lock);
    return { ok: true };
  }

  const fails = Number((await SecureStore.getItemAsync(K.fails)) ?? 0) + 1;
  if (fails >= MAX_FAILS) {
    const until = Date.now() + LOCK_MS;
    await SecureStore.setItemAsync(K.lock, String(until));
    await SecureStore.deleteItemAsync(K.fails);
    return { ok: false, lockedUntil: until };
  }
  await SecureStore.setItemAsync(K.fails, String(fails));
  return { ok: false, remaining: MAX_FAILS - fails };
}

/* ===================================================================
   2) BIOMETRIK: cek kondisi dulu (hardware + sudah terdaftar)
   Android -> sidik jari (jika ada), iPhone -> Face ID (jika ada)
   =================================================================== */
const { AuthenticationType: AT } = LocalAuthentication;

export type BiometricInfo = {
  available: boolean;
  label: string;
  icon: "finger-print" | "scan";
};

export async function getBiometricInfo(): Promise<BiometricInfo> {
  const none: BiometricInfo = {
    available: false,
    label: "",
    icon: "finger-print",
  };
  if (!LOCK_SUPPORTED) return none;
  try {
    const [hasHw, enrolled, types] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
      LocalAuthentication.supportedAuthenticationTypesAsync(),
    ]);
    if (!hasHw || !enrolled) return none; // tidak ada sensor / belum daftar sidik jari/wajah

    const face = types.includes(AT.FACIAL_RECOGNITION);
    const finger = types.includes(AT.FINGERPRINT);
    const ios = Platform.OS === "ios";

    // iOS: utamakan wajah. Android: utamakan sidik jari.
    if (ios && face) return { available: true, label: "Face ID", icon: "scan" };
    if (finger)
      return {
        available: true,
        label: ios ? "Touch ID" : i18n.t("appLock.fingerprint"),
        icon: "finger-print",
      };
    if (face)
      return { available: true, label: i18n.t("appLock.face"), icon: "scan" };
    return none;
  } catch {
    return none;
  }
}

export async function authenticateBiometric(label: string) {
  try {
    const r = await LocalAuthentication.authenticateAsync({
      promptMessage: i18n.t("account.biometricUnlock", {
        label,
        interpolation: { escapeValue: false },
      }),
      cancelLabel: i18n.t("appLock.usePin"),
      disableDeviceFallback: true, // fallback-nya PIN aplikasi, bukan PIN HP
    });
    return r.success;
  } catch {
    return false;
  }
}

export const isBiometricEnabled = async () => {
  if (!LOCK_SUPPORTED) return false;
  try {
    return (await SecureStore.getItemAsync(K.bio)) === "1";
  } catch {
    return false;
  }
};
export const setBiometricEnabled = async (on: boolean) => {
  if (!LOCK_SUPPORTED) return;
  if (on) await SecureStore.setItemAsync(K.bio, "1");
  else await SecureStore.deleteItemAsync(K.bio);
};

/* ===================================================================
   3) KEYPAD PIN (6 digit): titik + pesan error + numpad penuh di bawah
   Susunan (atas ke bawah): titik, pesan error, [extra], numpad.
   Numpad menempel di dasar layar dan selebar layar, bergaris seperti
   keypad bawaan aplikasi bank.
   =================================================================== */
const ROWS = [
  ["1", "2", "3"],
  ["4", "5", "6"],
  ["7", "8", "9"],
] as const;

type KeypadProps = {
  error?: string;
  onComplete: (pin: string) => void;
  onBiometric?: () => void;
  biometricIcon?: "finger-print" | "scan";
  /** elemen di antara titik dan numpad (mis. tautan "Lupa PIN?") */
  extra?: React.ReactNode;
  /** jarak aman bawah (home indicator) supaya numpad tetap di dasar layar */
  bottomInset?: number;
  /**
   * tinggi minimum blok keypad. Dipakai kalau induknya tidak flex penuh
   * (mis. di dalam OnboardingLayout) supaya numpad tetap terdorong ke bawah.
   */
  minHeight?: number;
  /** tampilkan logo di tengah, tepat di atas titik PIN */
  showLogo?: boolean;
  /** elemen di antara logo dan titik PIN (mis. teks "Masukkan PIN Kamu") */
  header?: React.ReactNode;
};

function Key({
  children,
  onPress,
  label,
  col,
}: {
  children?: React.ReactNode;
  onPress?: () => void;
  label?: string;
  col: 0 | 1 | 2;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        s.key,
        col < 2 && s.keyDivider,
        pressed && !!onPress && s.keyPressed,
      ]}
    >
      {children}
    </Pressable>
  );
}

export function PinKeypad({
  error,
  onComplete,
  onBiometric,
  biometricIcon = "finger-print",
  extra,
  bottomInset = 0,
  minHeight,
  showLogo = false,
  header,
}: KeypadProps) {
  const { t } = useTranslation();
  const [pin, setPin] = useState("");
  const shake = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (pin.length === PIN_LENGTH) {
      onComplete(pin);
      const t = setTimeout(() => setPin(""), 150);
      return () => clearTimeout(t);
    }
  }, [pin]); // eslint-disable-line react-hooks/exhaustive-deps

  // goyang halus pada titik saat ada pesan error
  useEffect(() => {
    if (!error) return;
    shake.setValue(0);
    Animated.sequence([
      Animated.timing(shake, {
        toValue: 8,
        duration: 60,
        useNativeDriver: true,
      }),
      Animated.timing(shake, {
        toValue: -8,
        duration: 60,
        useNativeDriver: true,
      }),
      Animated.timing(shake, {
        toValue: 6,
        duration: 60,
        useNativeDriver: true,
      }),
      Animated.timing(shake, {
        toValue: 0,
        duration: 60,
        useNativeDriver: true,
      }),
    ]).start();
  }, [error, shake]);

  const press = (d: string) =>
    setPin((p) => (p.length < PIN_LENGTH ? p + d : p));
  const del = () => setPin((p) => p.slice(0, -1));

  return (
    <View style={[s.keypad, minHeight ? { minHeight } : null]}>
      {/* Logo + titik + error + extra: satu grup di tengah ruang kosong,
          jadi jarak ke numpad tidak kejauhan */}
      <View style={s.mid}>
        {showLogo ? (
          <View style={s.logo}>
            <AuthLogo />
          </View>
        ) : null}
        {header}
        <View style={s.dotsBlock}>
          <Animated.View
            style={[s.dots, { transform: [{ translateX: shake }] }]}
          >
            {Array.from({ length: PIN_LENGTH }, (_, i) => (
              <View key={i} style={[s.dot, i < pin.length && s.dotOn]} />
            ))}
          </Animated.View>
          <Text style={s.error}>{error ?? " "}</Text>
        </View>
        {extra}
      </View>

      {/* Numpad selebar layar, menempel di dasar */}
      <View style={[s.numpad, { paddingBottom: bottomInset }]}>
        {ROWS.map((row) => (
          <View key={row[0]} style={s.numRow}>
            {row.map((d, i) => (
              <Key
                key={d}
                col={i as 0 | 1 | 2}
                onPress={() => press(d)}
                label={d}
              >
                <Text style={s.keyTxt}>{d}</Text>
              </Key>
            ))}
          </View>
        ))}
        <View style={s.numRow}>
          <Key col={0} onPress={onBiometric} label={t("appLock.a11yBiometric")}>
            {onBiometric ? (
              <Ionicons
                name={biometricIcon}
                size={26}
                color={authColors.text}
              />
            ) : null}
          </Key>
          <Key col={1} onPress={() => press("0")} label="0">
            <Text style={s.keyTxt}>0</Text>
          </Key>
          <Key col={2} onPress={del} label={t("appLock.a11yDelete")}>
            <Ionicons
              name="backspace-outline"
              size={26}
              color={authColors.text}
            />
          </Key>
        </View>
      </View>
    </View>
  );
}

/** Versi layar penuh (judul + keypad). Dipertahankan agar import lama tetap jalan. */
export function PinPad({
  title,
  subtitle,
  ...rest
}: KeypadProps & { title: string; subtitle?: string }) {
  return (
    <View style={s.wrap}>
      <Text style={s.title}>{title}</Text>
      {!!subtitle && <Text style={s.sub}>{subtitle}</Text>}
      <PinKeypad {...rest} />
    </View>
  );
}

/* ===================================================================
   4) SETUP PIN (isi 2x -> konfirmasi -> tawarkan biometrik)
   Dipakai di onboarding (langkah 3) dan reset PIN.
   onSave: kirim PIN ke server
   =================================================================== */
export function PinSetupScreen({
  onSave,
  onDone,
  onBack,
  inOnboarding = true,
}: {
  onSave: (pin: string) => Promise<void>;
  onDone: () => void;
  /** tombol kembali di langkah pertama (mis. dari reset PIN) */
  onBack?: () => void;
  /** true = tampilkan indikator "Langkah 3 dari 3" */
  inOnboarding?: boolean;
}) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState<"enter" | "confirm" | "bio">("enter");
  const [first, setFirst] = useState("");
  const [error, setError] = useState<string>();
  const [bio, setBio] =
    useState<Awaited<ReturnType<typeof getBiometricInfo>>>();
  const busy = useRef(false);
  const current = inOnboarding ? ("pin" as const) : undefined;

  const handle = async (pin: string) => {
    if (busy.current) return;
    setError(undefined);

    if (step === "enter") {
      if (isWeakPin(pin)) return setError(t("appLock.weakPin"));
      setFirst(pin);
      return setStep("confirm");
    }

    // confirm
    if (pin !== first) {
      setFirst("");
      setStep("enter");
      return setError(t("appLock.mismatch"));
    }
    busy.current = true;
    try {
      await onSave(pin);
      await savePinLocally(pin);
      const info = await getBiometricInfo();
      if (info.available) {
        setBio(info);
        setStep("bio");
      } else onDone();
    } catch {
      setError(t("appLock.saveFailed"));
      setFirst("");
      setStep("enter");
    } finally {
      busy.current = false;
    }
  };

  const enableBio = async () => {
    if (bio && (await authenticateBiometric(bio.label)))
      await setBiometricEnabled(true);
    onDone();
  };

  const backToEnter = () => {
    setFirst("");
    setError(undefined);
    setStep("enter");
  };

  if (step === "bio" && bio) {
    return (
      <OnboardingLayout
        current={current}
        title={t("appLock.bioTitle", {
          label: bio.label,
          interpolation: { escapeValue: false },
        })}
        subtitle={t("appLock.bioSubtitle")}
        footer={{
          label: t("appLock.bioEnable", {
            label: bio.label,
            interpolation: { escapeValue: false },
          }),
          onPress: enableBio,
        }}
        secondary={{ label: t("appLock.later"), onPress: onDone }}
      >
        <View style={s.bioIcon}>
          <Ionicons name={bio.icon} size={48} color={authColors.primary} />
        </View>
      </OnboardingLayout>
    );
  }

  return (
    <OnboardingLayout
      current={current}
      title={
        step === "enter" ? t("appLock.createTitle") : t("appLock.confirmTitle")
      }
      subtitle={
        step === "enter"
          ? t("appLock.createSubtitle")
          : t("appLock.confirmSubtitle")
      }
      onBack={step === "confirm" ? backToEnter : onBack}
      edgeToEdge
      showLogo
    >
      <View style={s.center}>
        <PinKeypad
          error={error}
          onComplete={handle}
          bottomInset={insets.bottom}
        />
      </View>
    </OnboardingLayout>
  );
}

/* ===================================================================
   5) LOCK SCREEN + GATE (kunci otomatis saat app ke background)
   Tampilan: bar atas (judul + Bantuan), ikon gembok, "Masukkan PIN Kamu",
   titik, "Lupa PIN?", lalu numpad di dasar layar.
   =================================================================== */
export function LockScreen({
  onUnlock,
  onForgot,
  onHelp,
}: {
  onUnlock: () => void;
  onForgot?: () => void;
  /** tombol "Bantuan" di kanan atas; disembunyikan kalau tidak diisi */
  onHelp?: () => void;
}) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [error, setError] = useState<string>();
  const [bio, setBio] = useState<BiometricInfo>();

  const tryBio = useCallback(
    async (info: BiometricInfo) => {
      if (await authenticateBiometric(info.label)) onUnlock();
    },
    [onUnlock],
  );

  useEffect(() => {
    (async () => {
      // tampilkan tombol biometrik hanya jika: user mengaktifkan DAN perangkat masih mendukung
      if (!(await isBiometricEnabled())) return;
      const info = await getBiometricInfo();
      if (!info.available) return;
      setBio(info);
      tryBio(info); // langsung munculkan prompt
    })();
  }, [tryBio]);

  const handle = async (pin: string) => {
    const r = await verifyPin(pin);
    if (r.ok) return onUnlock();
    if (r.lockedUntil) {
      const time = new Date(r.lockedUntil).toLocaleTimeString(
        i18n.language?.startsWith("id") ? "id-ID" : "en-US",
        {
          hour: "2-digit",
          minute: "2-digit",
        },
      );
      return setError(t("appLock.tooMany", { time }));
    }
    setError(t("appLock.wrongPin", { remaining: r.remaining }));
  };

  return (
    <View style={s.lock}>
      {/* Bar atas */}
      <View style={[s.topBar, { paddingTop: insets.top + 8 }]}>
        <View style={s.topSide} />
        <Text style={s.topTitle} numberOfLines={1} accessibilityRole="header">
          {t("appLock.verifyTitle")}
        </Text>
        <View style={[s.topSide, s.topSideRight]}>
          {onHelp ? (
            <Pressable
              onPress={onHelp}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t("appLock.help")}
              style={({ pressed }) => [s.helpBtn, pressed && { opacity: 0.7 }]}
            >
              <Ionicons
                name="chatbox-outline"
                size={13}
                color={authColors.primary}
              />
              <Text style={s.helpTxt}>{t("appLock.help")}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* Titik di atas, numpad menempel di dasar */}
      <PinKeypad
        error={error}
        onComplete={handle}
        onBiometric={bio ? () => tryBio(bio) : undefined}
        biometricIcon={bio?.icon}
        bottomInset={insets.bottom}
        showLogo
        header={<Text style={s.lockTitle}>{t("appLock.enterPin")}</Text>}
        extra={
          onForgot ? (
            <Pressable
              onPress={onForgot}
              hitSlop={12}
              accessibilityRole="button"
              style={s.forgot}
            >
              <Text style={s.link}>{t("lock.forgotTitle")}</Text>
            </Pressable>
          ) : null
        }
      />
    </View>
  );
}

const LOCK_AFTER_MS = 30_000; // terkunci jika di background > 30 detik

export function AppLockGate({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [locked, setLocked] = useState(false);
  const bgAt = useRef<number | null>(null);

  useEffect(() => {
    hasLocalPin().then((has) => {
      setLocked(has);
      setReady(true);
    });
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener("change", async (st) => {
      if (st === "background") bgAt.current = Date.now();
      if (
        st === "active" &&
        bgAt.current &&
        Date.now() - bgAt.current > LOCK_AFTER_MS
      ) {
        if (await hasLocalPin()) setLocked(true);
        bgAt.current = null;
      }
    });
    return () => sub.remove();
  }, []);

  if (!ready) return null;
  if (locked) return <LockScreen onUnlock={() => setLocked(false)} />;
  return <>{children}</>;
}

/* ===================================================================
   6) AVATAR PICKER (versi lama; kemungkinan sudah tidak dipakai)
   Avatar yang aktif sekarang: components/Avatar.tsx + lib/avatars.ts
   =================================================================== */
export const AVATARS = [
  { key: "fox", emoji: "🦊", bg: "#fed7aa" },
  { key: "cat", emoji: "🐱", bg: "#fde68a" },
  { key: "panda", emoji: "🐼", bg: "#e5e7eb" },
  { key: "owl", emoji: "🦉", bg: "#ddd6fe" },
  { key: "frog", emoji: "🐸", bg: "#bbf7d0" },
  { key: "bear", emoji: "🐻", bg: "#fecaca" },
  { key: "tiger", emoji: "🐯", bg: "#fed7aa" },
  { key: "koala", emoji: "🐨", bg: "#cbd5e1" },
  { key: "rabbit", emoji: "🐰", bg: "#fbcfe8" },
  { key: "lion", emoji: "🦁", bg: "#fef08a" },
  { key: "penguin", emoji: "🐧", bg: "#bae6fd" },
  { key: "unicorn", emoji: "🦄", bg: "#f5d0fe" },
] as const;

export function Avatar({
  avatarKey,
  size = 48,
}: {
  avatarKey?: string | null;
  size?: number;
}) {
  const a = AVATARS.find((x) => x.key === avatarKey) ?? AVATARS[0];
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: a.bg,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text style={{ fontSize: size * 0.55 }}>{a.emoji}</Text>
    </View>
  );
}

export function AvatarPicker({
  value,
  onChange,
}: {
  value?: string;
  onChange: (key: string) => void;
}) {
  return (
    <View style={s.avatarGrid}>
      {AVATARS.map((a) => (
        <Pressable
          key={a.key}
          onPress={() => onChange(a.key)}
          style={[s.avatarItem, value === a.key && s.avatarOn]}
        >
          <Avatar avatarKey={a.key} size={56} />
        </Pressable>
      ))}
    </View>
  );
}

/* ===================================================================
   STYLE
   =================================================================== */
const KEY_H = 64;
const TOP_SIDE_W = 84;

const s = StyleSheet.create({
  flex: { flex: 1 },
  wrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    backgroundColor: authColors.surface,
  },
  title: {
    fontSize: 24,
    fontWeight: "800",
    letterSpacing: -0.3,
    color: authColors.text,
  },
  sub: {
    marginTop: 8,
    fontSize: 14,
    lineHeight: 20,
    color: authColors.muted,
    textAlign: "center",
  },

  center: { flex: 1, alignSelf: "stretch", width: "100%" },

  // keypad: titik di atas, numpad di dasar
  keypad: { flex: 1, alignSelf: "stretch" },
  mid: {
    flex: 1,
    alignSelf: "stretch",
    alignItems: "center",
    justifyContent: "center",
  },
  logo: { marginBottom: 16 },
  dotsBlock: { alignItems: "center", paddingTop: 8 },
  dots: { flexDirection: "row", gap: 14 },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: authColors.placeholder,
  },
  dotOn: {
    backgroundColor: authColors.primary,
    borderColor: authColors.primary,
  },
  error: {
    marginTop: 14,
    minHeight: 18,
    paddingHorizontal: 24,
    fontSize: 13,
    color: authColors.error,
    textAlign: "center",
  },

  numpad: {
    alignSelf: "stretch",
    backgroundColor: authColors.surface,
  },
  numRow: { flexDirection: "row" },
  key: {
    flex: 1,
    height: KEY_H,
    alignItems: "center",
    justifyContent: "center",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: authColors.track,
  },
  keyDivider: {
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: authColors.track,
  },
  keyPressed: { backgroundColor: authColors.primarySoft },
  keyTxt: { fontSize: 24, fontWeight: "400", color: authColors.text },

  bioIcon: {
    alignSelf: "center",
    marginTop: 16,
    width: 96,
    height: 96,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: authColors.primarySoft,
  },

  // lock screen
  lock: { flex: 1, backgroundColor: authColors.surface },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  topSide: { width: TOP_SIDE_W },
  topSideRight: { alignItems: "flex-end" },
  topTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 14,
    fontWeight: "600",
    color: authColors.text,
  },
  helpBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: authColors.primary,
    backgroundColor: authColors.primarySoft,
  },
  helpTxt: { fontSize: 11, fontWeight: "600", color: authColors.primary },
  lockHero: { alignItems: "center", marginTop: 40, gap: 16 },
  lockIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: authColors.primarySoft,
  },
  lockTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: authColors.text,
    marginBottom: 20,
  },
  forgot: { alignSelf: "center", paddingVertical: 8 },
  link: {
    fontSize: 13,
    fontWeight: "700",
    color: authColors.primary,
  },

  avatarGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    justifyContent: "center",
  },
  avatarItem: {
    padding: 4,
    borderRadius: 40,
    borderWidth: 3,
    borderColor: "transparent",
  },
  avatarOn: { borderColor: authColors.primary },
});
