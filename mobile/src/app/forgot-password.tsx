import { useEffect, useRef, useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { AuthField } from "../components/AuthField";
import { Button } from "../components/Button";
import { ErrorState, Screen, ScreenHeader } from "../components/SpaceUI";
import { api } from "../lib/api";
import { space, useColors, useThemedStyles, type Colors } from "../lib/theme";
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
  const router = useRouter();

  const passwordRef = useRef<TextInput>(null);
  const confirmRef = useRef<TextInput>(null);

  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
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

  function handleBack() {
    if (step === "reset") {
      setStep("email");
      setErrors({});
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace("/login");
  }

  async function sendCode(moveToReset: boolean) {
    if (submitting || resending) return;
    if (!isEmail(email)) {
      setErrors({ email: t("auth.errors.emailInvalid") });
      return;
    }
    const setBusy = moveToReset ? setSubmitting : setResending;
    setBusy(true);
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
      setBusy(false);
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

  if (step === "email") {
    return (
      <Screen
        footer={
          <Button
            title={t("forgot.email.submit")}
            onPress={() => sendCode(true)}
            loading={submitting}
          />
        }
      >
        <ScreenHeader
          title={t("forgot.email.title")}
          subtitle={t("forgot.email.subtitle")}
          onBack={handleBack}
        />

        {errors.form ? <ErrorState message={errors.form} /> : null}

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
      </Screen>
    );
  }

  if (step === "reset") {
    return (
      <Screen
        footer={
          <View style={styles.footer}>
            <Button
              title={t("forgot.reset.submit")}
              onPress={onReset}
              loading={submitting}
            />
            <Button
              title={
                cooldown > 0
                  ? t("forgot.reset.resendIn", { seconds: cooldown })
                  : t("forgot.reset.resend")
              }
              variant="secondary"
              onPress={() => sendCode(false)}
              loading={resending}
              disabled={cooldown > 0 || submitting}
            />
          </View>
        }
      >
        <ScreenHeader
          title={t("forgot.reset.title")}
          subtitle={t("forgot.reset.subtitle", { email: email.trim() })}
          onBack={handleBack}
        />

        {errors.form ? <ErrorState message={errors.form} /> : null}

        <AuthField
          label={t("forgot.reset.code")}
          placeholder="123456"
          textAlign="center"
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
      </Screen>
    );
  }

  // step === "done": tanpa tombol kembali
  return (
    <Screen
      footer={
        <Button
          title={t("forgot.done.action")}
          onPress={() => router.replace("/login")}
        />
      }
    >
      <ScreenHeader
        title={t("forgot.done.title")}
        subtitle={t("forgot.done.body")}
        back={false}
      />

      <View style={styles.done}>
        <MaterialCommunityIcons
          name="check-circle-outline"
          size={64}
          color={colors.positive}
        />
      </View>
    </Screen>
  );
}

const createStyles = (_c: Colors) =>
  StyleSheet.create({
    footer: { gap: space.sm },
    done: { alignItems: "center", paddingTop: space.lg },
  });
