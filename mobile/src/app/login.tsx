import { useEffect, useRef, useState } from "react";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Link, useLocalSearchParams, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { AnimatedLogo } from "../components/AnimatedLogo";
import { AuthButton } from "../components/AuthButton";
import { AuthField } from "../components/AuthField";
import { AuthTabs } from "../components/AuthTabs";
import { GoogleButton } from "../components/GoogleButton";
import { FormError } from "../components/TextField";
import { useAuth } from "../lib/auth";
import {
  GoogleSignin,
  isErrorWithCode,
  isGoogleSigninAvailable,
  isSuccessResponse,
  statusCodes,
} from "../lib/google-signin";
import { ApiError } from "../lib/api";
import { useLayout } from "../lib/layout";
import { useColors, useThemedStyles, type Colors } from "../lib/theme";
import { formErrorMessage, isEmail } from "../lib/validation";
import {
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useThemeMode } from "../lib/themeMode";

type Mode = "login" | "signup";
type Errors = {
  name?: string;
  email?: string;
  password?: string;
  form?: string;
};

const LOGO_SIZE = 40;
const DOODLE =
  Platform.OS === "web"
    ? {
        light: require("../../assets/images/auth-doodle/auth-doodle-light-web.png"),
        dark: require("../../assets/images/auth-doodle/auth-doodle-dark-web.png"),
      }
    : {
        light: require("../../assets/images/auth-doodle/auth-doodle-light.png"),
        dark: require("../../assets/images/auth-doodle/auth-doodle-dark.png"),
      };
export default function AuthScreen() {
  const { t } = useTranslation();
  const c = useColors();
  const styles = useThemedStyles(createStyles);
  const { login, register, loginWithGoogle } = useAuth();
  const insets = useSafeAreaInsets();
  const { contentMax, padH } = useLayout();
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const router = useRouter();
  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);
  const { mode: themeMode } = useThemeMode();
  const [mode, setMode] = useState<Mode>(tab === "signup" ? "signup" : "login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);

  const isSignup = mode === "signup";

  const tabs: { key: Mode; label: string }[] = [
    { key: "login", label: t("auth.tabs.login") },
    { key: "signup", label: t("auth.tabs.signup") },
  ];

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
      if (!trimmedName) next.name = t("auth.errors.nameRequired");
      else if (trimmedName.length > 100)
        next.name = t("auth.errors.nameTooLong");
    }
    if (!isEmail(email)) {
      next.email = t("auth.errors.emailInvalid");
    }
    if (isSignup) {
      if (password.length < 8) next.password = t("auth.errors.passwordMin");
      else if (password.length > 72)
        next.password = t("auth.errors.passwordMax");
    } else if (!password) {
      next.password = t("auth.errors.passwordRequired");
    }

    setErrors(next);
    if (next.name || next.email || next.password) return;

    setSubmitting(true);
    try {
      const cleanEmail = email.trim().toLowerCase();
      if (isSignup) {
        await register({ name: trimmedName, email: cleanEmail, password });
        // kode sudah dikirim ke email, lanjut ke layar verifikasi
        router.replace({
          pathname: "/verify-email",
          params: { email: cleanEmail },
        });
        return;
      }
      await login(cleanEmail, password);
    } catch (e) {
      if (isSignup && e instanceof ApiError && e.status === 409) {
        setErrors({ email: t("auth.errors.emailTaken") });
      } else if (!isSignup && e instanceof ApiError && e.status === 403) {
        // password benar tapi email belum diverifikasi: kode baru sudah dikirim
        router.replace({
          pathname: "/verify-email",
          params: { email: email.trim().toLowerCase() },
        });
        return;
      } else {
        setErrors({ form: formErrorMessage(e) });
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function onGoogle() {
    if (submitting || !GoogleSignin) return; // null = modul native tidak ada
    setSubmitting(true);
    setErrors({});
    try {
      await GoogleSignin.hasPlayServices();
      const res = await GoogleSignin.signIn();
      if (!isSuccessResponse(res)) return; // user membatalkan
      const idToken = res.data.idToken;
      if (!idToken) throw new Error(t("auth.errors.googleNoToken"));
      await loginWithGoogle(idToken);
    } catch (e) {
      if (isErrorWithCode(e) && e.code === statusCodes?.SIGN_IN_CANCELLED)
        return;
      setErrors({ form: formErrorMessage(e) });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <View style={styles.root}>
      <Image
        source={themeMode === "dark" ? DOODLE.dark : DOODLE.light}
        resizeMode="repeat"
        style={styles.doodle}
        accessible={false}
      />
      <KeyboardAwareScrollView
        bottomOffset={24}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: padH,
          paddingTop: insets.top + 32,
          paddingBottom: insets.bottom + 24,
        }}
      >
        {/* Kolom konten: dibatasi lebarnya dan dipusatkan di tablet/desktop */}
        <View style={[styles.column, { maxWidth: contentMax }]}>
          <View style={styles.header}>
            <View style={styles.logoWrap} accessible accessibilityLabel="Flow">
              <AnimatedLogo size={LOGO_SIZE} />
            </View>
            <Text style={styles.title} accessibilityRole="header">
              {t("auth.title")}
            </Text>
            <Text style={styles.subtitle}>{t("auth.subtitle")}</Text>
          </View>

          <AuthTabs tabs={tabs} value={mode} onChange={switchMode} />

          <View style={styles.form}>
            <FormError message={errors.form} />

            {isSignup && (
              <AuthField
                label={t("auth.name.label")}
                placeholder={t("auth.name.placeholder")}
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
              label={t("auth.email.label")}
              placeholder={t("auth.email.placeholder")}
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
              label={t("auth.password.label")}
              placeholder={
                isSignup
                  ? t("auth.password.placeholderSignup")
                  : t("auth.password.placeholderLogin")
              }
              hint={isSignup ? t("auth.password.hint") : undefined}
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
                  accessibilityLabel={t("auth.remember")}
                  accessibilityState={{ checked: remember }}
                >
                  <View
                    style={[styles.checkbox, remember && styles.checkboxOn]}
                  >
                    {remember && (
                      <MaterialCommunityIcons
                        name="check"
                        size={12}
                        color={c.onPrimary}
                      />
                    )}
                  </View>
                  <Text style={styles.rememberText}>{t("auth.remember")}</Text>
                </Pressable>

                <Link href="/forgot-password" style={styles.forgot}>
                  {t("auth.forgot")}
                </Link>
              </View>
            )}

            <View style={styles.submit}>
              <AuthButton
                title={
                  isSignup ? t("auth.submitSignup") : t("auth.submitLogin")
                }
                onPress={onSubmit}
                loading={submitting}
              />
            </View>
          </View>

          {/* Tombol Google disembunyikan kalau modul native tidak tersedia (Expo Go) */}
          {isGoogleSigninAvailable && (
            <>
              <View style={styles.divider}>
                <View style={styles.line} />
                <Text style={styles.dividerText}>{t("auth.or")}</Text>
                <View style={styles.line} />
              </View>

              <GoogleButton onPress={onGoogle} disabled={submitting} />
            </>
          )}
        </View>
      </KeyboardAwareScrollView>
    </View>
  );
}

/** Didefinisikan di level module supaya useThemedStyles (useMemo) stabil. */
const createStyles = (c: Colors) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: c.surface },
    column: { width: "100%", alignSelf: "center" },

    header: { alignItems: "center", marginBottom: 20 },
    logoWrap: { marginBottom: 14 },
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
    doodle: {
      ...StyleSheet.absoluteFillObject,
      width: "100%",
      height: "100%",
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
