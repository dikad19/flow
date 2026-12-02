import { useEffect, useRef, useState } from "react";
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Link, useLocalSearchParams } from "expo-router";
import { AuthButton } from "../components/AuthButton";
import { AuthField } from "../components/AuthField";
import { AuthTabs } from "../components/AuthTabs";
import { GoogleButton } from "../components/GoogleButton";
import { FormError } from "../components/TextField";
import { useAuth } from "../lib/auth";
import { ApiError } from "../lib/api";
import { useColors, useThemedStyles, type Colors } from "../lib/theme";
import { formErrorMessage, isEmail } from "../lib/validation";
import {
  GoogleSignin,
  isErrorWithCode,
  isSuccessResponse,
  statusCodes,
} from "@react-native-google-signin/google-signin";

type Mode = "login" | "signup";
type Errors = {
  name?: string;
  email?: string;
  password?: string;
  form?: string;
};

const TABS: { key: Mode; label: string }[] = [
  { key: "login", label: "Masuk" },
  { key: "signup", label: "Daftar" },
];

// Sesuaikan nama/ekstensi file logo barumu
const LOGO = require("../../assets/logo.png");

export default function AuthScreen() {
  const c = useColors();
  const styles = useThemedStyles(createStyles);
  const { login, register, loginWithGoogle } = useAuth();
  const insets = useSafeAreaInsets();
  const { tab } = useLocalSearchParams<{ tab?: string }>();

  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);

  const [mode, setMode] = useState<Mode>(tab === "signup" ? "signup" : "login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);

  const isSignup = mode === "signup";

  // dukung /login?tab=signup (dipakai oleh redirect dari /register)
  useEffect(() => {
    if (tab === "signup") setMode("signup");
    else if (tab === "login") setMode("login");
  }, [tab]);

  function switchMode(next: Mode) {
    if (next === mode) return;
    setMode(next);
    setErrors({});
  }

  function clear(field: keyof Errors) {
    if (errors[field] || errors.form) {
      setErrors({ ...errors, [field]: undefined, form: undefined });
    }
  }

  async function onSubmit() {
    if (submitting) return;

    const next: Errors = {};
    const trimmedName = name.trim();

    if (isSignup) {
      if (!trimmedName) next.name = "Masukkan nama Anda";
      else if (trimmedName.length > 100)
        next.name = "Nama maksimal 100 karakter";
    }
    if (!isEmail(email)) {
      next.email = "Masukkan email yang valid, contoh: nama@email.com";
    }
    if (isSignup) {
      if (password.length < 8) next.password = "Password minimal 8 karakter";
      else if (password.length > 72)
        next.password = "Password maksimal 72 karakter";
    } else if (!password) {
      next.password = "Masukkan password Anda";
    }

    setErrors(next);
    if (next.name || next.email || next.password) return;

    setSubmitting(true);
    try {
      const cleanEmail = email.trim().toLowerCase();
      if (isSignup) {
        await register({ name: trimmedName, email: cleanEmail, password });
      } else {
        await login(cleanEmail, password);
      }
    } catch (e) {
      if (isSignup && e instanceof ApiError && e.status === 409) {
        setErrors({
          email: "Email ini sudah terdaftar. Coba masuk dengan email ini.",
        });
      } else {
        setErrors({ form: formErrorMessage(e) });
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function onGoogle() {
    if (submitting) return;
    setSubmitting(true);
    setErrors({});
    try {
      await GoogleSignin.hasPlayServices();
      const res = await GoogleSignin.signIn();
      if (!isSuccessResponse(res)) return; // user membatalkan
      const idToken = res.data.idToken;
      if (!idToken) throw new Error("Token Google tidak tersedia");
      await loginWithGoogle(idToken);
    } catch (e) {
      if (isErrorWithCode(e) && e.code === statusCodes.SIGN_IN_CANCELLED)
        return;
      setErrors({ form: formErrorMessage(e) });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <View style={styles.root}>
      <KeyboardAwareScrollView
        bottomOffset={24}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 32, paddingBottom: insets.bottom + 24 },
        ]}
      >
        <View style={styles.header}>
          <Image source={LOGO} style={styles.logo} resizeMode="contain" />
          <Text style={styles.title} accessibilityRole="header">
            Mulai sekarang
          </Text>
          <Text style={styles.subtitle}>
            Buat akun atau masuk untuk melihat keuangan Anda dan keluarga di
            satu tempat.
          </Text>
        </View>

        <AuthTabs tabs={TABS} value={mode} onChange={switchMode} />

        <View style={styles.form}>
          <FormError message={errors.form} />

          {isSignup && (
            <AuthField
              label="Nama"
              placeholder="Nama panggilan Anda"
              value={name}
              onChangeText={(v) => {
                setName(v);
                clear("name");
              }}
              error={errors.name}
              autoCapitalize="words"
              autoComplete="name"
              textContentType="name"
              returnKeyType="next"
              onSubmitEditing={() => emailRef.current?.focus()}
            />
          )}

          <AuthField
            ref={emailRef}
            label="Email"
            placeholder="nama@email.com"
            value={email}
            onChangeText={(v) => {
              setEmail(v);
              clear("email");
            }}
            error={errors.email}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="next"
            onSubmitEditing={() => passwordRef.current?.focus()}
          />

          <AuthField
            ref={passwordRef}
            label="Password"
            placeholder={isSignup ? "Minimal 8 karakter" : "Masukkan password"}
            hint={isSignup ? "Minimal 8 karakter" : undefined}
            value={password}
            onChangeText={(v) => {
              setPassword(v);
              clear("password");
            }}
            error={errors.password}
            secure
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete={isSignup ? "new-password" : "current-password"}
            textContentType={isSignup ? "newPassword" : "password"}
            returnKeyType="go"
            onSubmitEditing={onSubmit}
          />

          {!isSignup && (
            <View style={styles.row}>
              <Pressable
                style={styles.remember}
                onPress={() => setRemember((v) => !v)}
                hitSlop={8}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: remember }}
              >
                <View style={[styles.checkbox, remember && styles.checkboxOn]}>
                  {remember && (
                    <Ionicons name="checkmark" size={12} color={c.onPrimary} />
                  )}
                </View>
                <Text style={styles.rememberText}>Ingat saya</Text>
              </Pressable>

              <Link href="/forgot-password" style={styles.forgot}>
                Lupa password?
              </Link>
            </View>
          )}

          <View style={styles.submit}>
            <AuthButton
              title={isSignup ? "Buat akun" : "Masuk"}
              onPress={onSubmit}
              loading={submitting}
            />
          </View>
        </View>

        <View style={styles.divider}>
          <View style={styles.line} />
          <Text style={styles.dividerText}>atau</Text>
          <View style={styles.line} />
        </View>

        <GoogleButton onPress={onGoogle} disabled={submitting} />
      </KeyboardAwareScrollView>
    </View>
  );
}

/** Didefinisikan di level module supaya useThemedStyles (useMemo) stabil. */
const createStyles = (c: Colors) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: c.surface },
    content: { paddingHorizontal: 16 },

    header: { alignItems: "center", marginBottom: 20 },
    logo: { width: 40, height: 40, marginBottom: 14 },
    title: {
      fontSize: 23,
      lineHeight: 30,
      fontWeight: "500",
      letterSpacing: -0.4,
      color: c.ink,
      textAlign: "center",
    },
    subtitle: {
      marginTop: 6,
      maxWidth: 300,
      fontSize: 13,
      lineHeight: 19,
      color: c.muted,
      textAlign: "center",
    },

    form: { marginTop: 16 },

    row: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 14,
    },
    remember: { flexDirection: "row", alignItems: "center", gap: 8 },
    checkbox: {
      width: 18,
      height: 18,
      borderRadius: 4,
      borderWidth: 1.5,
      borderColor: c.placeholder,
      alignItems: "center",
      justifyContent: "center",
    },
    checkboxOn: {
      backgroundColor: c.primary,
      borderColor: c.primary,
    },
    rememberText: { fontSize: 13, color: c.muted },
    forgot: { fontSize: 13, fontWeight: "600", color: c.primary },

    submit: { marginTop: 20 },

    divider: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      marginVertical: 16,
    },
    line: {
      flex: 1,
      height: StyleSheet.hairlineWidth,
      backgroundColor: c.line,
    },
    dividerText: { fontSize: 12, color: c.muted },
  });
