import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { AuthButton } from "../components/AuthButton";
import { AuthField } from "../components/AuthField";
import { FormError } from "../components/TextField";
import { api } from "../lib/api";
import { useLayout } from "../lib/layout";
import { useColors, useThemedStyles, type Colors } from "../lib/theme";
import { formErrorMessage, isEmail } from "../lib/validation";

type Step = "email" | "reset" | "done";
type Errors = {
  email?: string;
  code?: string;
  password?: string;
  confirm?: string;
  form?: string;
};

const RESEND_SECONDS = 60;

export default function ForgotPasswordScreen() {
  const { t } = useTranslation();
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { contentMax, padH } = useLayout();

  const passwordRef = useRef<TextInput>(null);
  const confirmRef = useRef<TextInput>(null);

  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  // hitung mundur tombol "kirim ulang"
  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  function clear(field: keyof Errors) {
    if (errors[field] || errors.form) {
      setErrors({ ...errors, [field]: undefined, form: undefined });
    }
  }

  function goBack() {
    if (step === "reset") {
      setStep("email");
      setErrors({});
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace("/login");
  }

  async function sendCode(moveToReset: boolean) {
    if (submitting) return;
    if (!isEmail(email)) {
      setErrors({ email: t("auth.errors.emailInvalid") });
      return;
    }
    setSubmitting(true);
    setErrors({});
    try {
      await api("/auth/forgot-password", {
        method: "POST",
        body: { email: email.trim().toLowerCase() },
        auth: false,
      });
      setCooldown(RESEND_SECONDS);
      if (moveToReset) setStep("reset");
    } catch (e) {
      setErrors({ form: formErrorMessage(e) });
    } finally {
      setSubmitting(false);
    }
  }

  async function onReset() {
    if (submitting) return;
    const next: Errors = {};
    if (!/^\d{6}$/.test(code)) next.code = t("forgot.errors.code");
    if (password.length < 8) next.password = t("auth.errors.passwordMin");
    else if (password.length > 72) next.password = t("auth.errors.passwordMax");
    if (!next.password && confirm !== password)
      next.confirm = t("forgot.errors.mismatch");

    setErrors(next);
    if (next.code || next.password || next.confirm) return;

    setSubmitting(true);
    try {
      await api("/auth/reset-password", {
        method: "POST",
        body: { email: email.trim().toLowerCase(), code, password },
        auth: false,
      });
      setStep("done");
    } catch (e) {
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
        contentContainerStyle={{
          paddingHorizontal: padH,
          paddingTop: insets.top + 16,
          paddingBottom: insets.bottom + 24,
        }}
      >
        <View style={[styles.column, { maxWidth: contentMax }]}>
          {step !== "done" && (
            <Pressable
              onPress={goBack}
              hitSlop={10}
              style={styles.back}
              accessibilityRole="button"
              accessibilityLabel={t("forgot.back")}
            >
              <Ionicons name="chevron-back" size={22} color={colors.ink} />
            </Pressable>
          )}

          {step === "email" && (
            <>
              <View style={styles.header}>
                <Text style={styles.title} accessibilityRole="header">
                  {t("forgot.email.title")}
                </Text>
                <Text style={styles.subtitle}>{t("forgot.email.subtitle")}</Text>
              </View>

              <FormError message={errors.form} />
              <AuthField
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
                returnKeyType="go"
                onSubmitEditing={() => sendCode(true)}
              />
              <View style={styles.submit}>
                <AuthButton
                  title={t("forgot.email.submit")}
                  onPress={() => sendCode(true)}
                  loading={submitting}
                />
              </View>
            </>
          )}

          {step === "reset" && (
            <>
              <View style={styles.header}>
                <Text style={styles.title} accessibilityRole="header">
                  {t("forgot.reset.title")}
                </Text>
                <Text style={styles.subtitle}>
                  {t("forgot.reset.subtitle", { email: email.trim() })}
                </Text>
              </View>

              <FormError message={errors.form} />
              <AuthField
                label={t("forgot.reset.code")}
                placeholder="123456"
                value={code}
                onChangeText={(v) => {
                  setCode(v.replace(/\D/g, "").slice(0, 6));
                  clear("code");
                }}
                error={errors.code}
                keyboardType="number-pad"
                autoComplete="one-time-code"
                textContentType="oneTimeCode"
                returnKeyType="next"
                onSubmitEditing={() => passwordRef.current?.focus()}
              />
              <AuthField
                ref={passwordRef}
                label={t("forgot.reset.password")}
                placeholder={t("auth.password.placeholderSignup")}
                value={password}
                onChangeText={(v) => {
                  setPassword(v);
                  clear("password");
                }}
                error={errors.password}
                secure
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="new-password"
                textContentType="newPassword"
                returnKeyType="next"
                onSubmitEditing={() => confirmRef.current?.focus()}
              />
              <AuthField
                ref={confirmRef}
                label={t("forgot.reset.confirm")}
                placeholder={t("forgot.reset.confirm")}
                value={confirm}
                onChangeText={(v) => {
                  setConfirm(v);
                  clear("confirm");
                }}
                error={errors.confirm}
                secure
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="new-password"
                textContentType="newPassword"
                returnKeyType="go"
                onSubmitEditing={onReset}
              />

              <View style={styles.submit}>
                <AuthButton
                  title={t("forgot.reset.submit")}
                  onPress={onReset}
                  loading={submitting}
                />
              </View>

              <Pressable
                onPress={() => sendCode(false)}
                disabled={cooldown > 0 || submitting}
                style={styles.resend}
                accessibilityRole="button"
              >
                <Text
                  style={[styles.resendText, cooldown > 0 && styles.resendOff]}
                >
                  {cooldown > 0
                    ? t("forgot.reset.resendIn", { seconds: cooldown })
                    : t("forgot.reset.resend")}
                </Text>
              </Pressable>
            </>
          )}

          {step === "done" && (
            <View style={styles.done}>
              <Ionicons
                name="checkmark-circle-outline"
                size={64}
                color={colors.positive}
              />
              <Text style={styles.title} accessibilityRole="header">
                {t("forgot.done.title")}
              </Text>
              <Text style={styles.subtitle}>{t("forgot.done.body")}</Text>
              <View style={[styles.submit, { alignSelf: "stretch" }]}>
                <AuthButton
                  title={t("forgot.done.action")}
                  onPress={() => router.replace("/login")}
                />
              </View>
            </View>
          )}
        </View>
      </KeyboardAwareScrollView>
    </View>
  );
}

const createStyles = (c: Colors) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: c.surface },
    column: { width: "100%", alignSelf: "center" },

    back: {
      width: 32,
      height: 32,
      marginLeft: -6,
      alignItems: "center",
      justifyContent: "center",
    },

    header: { alignItems: "center", marginTop: 8, marginBottom: 24 },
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
      maxWidth: 320,
      fontSize: 13,
      lineHeight: 19,
      color: c.muted,
      textAlign: "center",
    },

    submit: { marginTop: 20 },

    resend: { alignSelf: "center", marginTop: 16, padding: 8 },
    resendText: { fontSize: 13, fontWeight: "600", color: c.primary },
    resendOff: { color: c.muted, fontWeight: "400" },

    done: {
      alignItems: "center",
      gap: 12,
      paddingTop: 64,
    },
  });