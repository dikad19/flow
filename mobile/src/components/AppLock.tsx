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
  Image,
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
import { LOCK_SUPPORTED } from "../lib/lockSupport";
import { LOGO } from "../lib/logo";
import { AuthBackground } from "./AuthBackground";
import { OnboardingLayout } from "./OnboardingLayout";
import { authColors } from "./authTheme";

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
        label: ios ? "Touch ID" : "Sidik Jari",
        icon: "finger-print",
      };
    if (face)
      return { available: true, label: "Buka dengan Wajah", icon: "scan" };
    return none;
  } catch {
    return none;
  }
}

export async function authenticateBiometric(label: string) {
  try {
    const r = await LocalAuthentication.authenticateAsync({
      promptMessage: `Buka dengan ${label}`,
      cancelLabel: "Pakai PIN",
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
   3) KEYPAD PIN (6 digit): titik + pesan error + tombol angka
   =================================================================== */
const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

type KeypadProps = {
  error?: string;
  onComplete: (pin: string) => void;
  onBiometric?: () => void;
  biometricIcon?: "finger-print" | "scan";
};

function Key({
  children,
  onPress,
  label,
}: {
  children?: React.ReactNode;
  onPress?: () => void;
  label?: string;
}) {
  return (
    <View style={s.keyCell}>
      <Pressable
        onPress={onPress}
        disabled={!onPress}
        hitSlop={4}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={({ pressed }) => [s.key, pressed && s.keyPressed]}
      >
        {children}
      </Pressable>
    </View>
  );
}

export function PinKeypad({
  error,
  onComplete,
  onBiometric,
  biometricIcon = "finger-print",
}: KeypadProps) {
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
    <View style={s.keypad}>
      <Animated.View style={[s.dots, { transform: [{ translateX: shake }] }]}>
        {Array.from({ length: PIN_LENGTH }, (_, i) => (
          <View key={i} style={[s.dot, i < pin.length && s.dotOn]} />
        ))}
      </Animated.View>
      <Text style={s.error}>{error ?? " "}</Text>

      <View style={s.grid}>
        {DIGITS.map((d) => (
          <Key key={d} onPress={() => press(d)} label={d}>
            <Text style={s.keyTxt}>{d}</Text>
          </Key>
        ))}
        <Key onPress={onBiometric} label="Biometrik">
          {onBiometric && (
            <Ionicons
              name={biometricIcon}
              size={30}
              color={authColors.primary}
            />
          )}
        </Key>
        <Key onPress={() => press("0")} label="0">
          <Text style={s.keyTxt}>0</Text>
        </Key>
        <Key onPress={del} label="Hapus">
          <Ionicons
            name="backspace-outline"
            size={28}
            color={authColors.text}
          />
        </Key>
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
      if (isWeakPin(pin))
        return setError("PIN terlalu mudah ditebak, coba kombinasi lain");
      setFirst(pin);
      return setStep("confirm");
    }

    // confirm
    if (pin !== first) {
      setFirst("");
      setStep("enter");
      return setError("PIN tidak sama, ulangi dari awal");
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
      setError("Gagal menyimpan PIN, coba lagi");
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
        title={`Aktifkan ${bio.label}?`}
        subtitle="Buka aplikasi lebih cepat. PIN tetap bisa dipakai kapan saja."
        footer={{ label: `Aktifkan ${bio.label}`, onPress: enableBio }}
        secondary={{ label: "Nanti saja", onPress: onDone }}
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
      title={step === "enter" ? "Buat PIN 6 digit" : "Konfirmasi PIN"}
      subtitle={
        step === "enter"
          ? "PIN dipakai untuk membuka aplikasi"
          : "Masukkan PIN yang sama sekali lagi"
      }
      onBack={step === "confirm" ? backToEnter : onBack}
    >
      <View style={s.center}>
        <PinKeypad error={error} onComplete={handle} />
      </View>
    </OnboardingLayout>
  );
}

/* ===================================================================
   5) LOCK SCREEN + GATE (kunci otomatis saat app ke background)
   =================================================================== */
export function LockScreen({
  onUnlock,
  onForgot,
}: {
  onUnlock: () => void;
  onForgot?: () => void;
}) {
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
      const t = new Date(r.lockedUntil).toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
      });
      return setError(`Terlalu banyak percobaan. Coba lagi pukul ${t}`);
    }
    setError(`PIN salah. Sisa percobaan: ${r.remaining}`);
  };

  return (
    <View style={s.lock}>
      <AuthBackground />
      <View
        style={[
          s.lockBody,
          { paddingTop: insets.top + 32, paddingBottom: insets.bottom + 24 },
        ]}
      >
        <View style={s.lockHeader}>
          <Image source={LOGO} style={s.logo} resizeMode="contain" />
          <Text style={s.title}>Masukkan PIN</Text>
        </View>

        <PinKeypad
          error={error}
          onComplete={handle}
          onBiometric={bio ? () => tryBio(bio) : undefined}
          biometricIcon={bio?.icon}
        />

        {onForgot ? (
          <Pressable onPress={onForgot} hitSlop={12}>
            <Text style={s.link}>Lupa PIN?</Text>
          </Pressable>
        ) : (
          <View style={s.linkSpacer} />
        )}
      </View>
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
const s = StyleSheet.create({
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

  center: { flex: 1, alignItems: "center", justifyContent: "center" },

  keypad: { alignItems: "center" },
  dots: { flexDirection: "row", gap: 14, marginTop: 8 },
  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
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
    fontSize: 13,
    color: authColors.error,
    textAlign: "center",
  },
  grid: { width: 300, flexDirection: "row", flexWrap: "wrap", marginTop: 12 },
  keyCell: {
    width: 100,
    height: 76,
    alignItems: "center",
    justifyContent: "center",
  },
  key: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: "center",
    justifyContent: "center",
  },
  keyPressed: { backgroundColor: authColors.track },
  keyTxt: { fontSize: 28, fontWeight: "500", color: authColors.text },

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

  lock: { flex: 1, backgroundColor: authColors.surface },
  lockBody: {
    flex: 1,
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 24,
  },
  lockHeader: { alignItems: "center" },
  logo: { width: 44, height: 44, marginBottom: 16 },
  link: {
    paddingVertical: 12,
    fontSize: 15,
    fontWeight: "600",
    color: authColors.primary,
  },
  linkSpacer: { height: 44 },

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
