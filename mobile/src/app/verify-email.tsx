import { useEffect, useState } from "react";
import { StyleSheet, Text } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { AuthField } from "../components/AuthField";
import { OnboardingLayout } from "../components/OnboardingLayout";
import { useAuth } from "../lib/auth";
import { useThemedStyles, type Colors } from "../lib/theme";
import { formErrorMessage } from "../lib/validation";

const RESEND_SECONDS = 60;

// Dibuka setelah register, atau saat login dengan email yang belum terverifikasi.
// Kode sudah dikirim server sebelum layar ini tampil, jadi hitung mundur kirim
// ulang langsung berjalan.
export default function VerifyEmailScreen() {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const { verifyEmail, resendVerification } = useAuth();
  const { email: emailParam } = useLocalSearchParams<{ email?: string }>();
  const email = (emailParam ?? "").trim().toLowerCase();

  const [code, setCode] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(RESEND_SECONDS);
  const [resent, setResent] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  // Tanpa email (misalnya URL dibuka langsung): kembali ke login
  useEffect(() => {
    if (!email) router.replace("/login");
  }, [email, router]);

  function goBack() {
    router.replace("/login");
  }

  async function onVerify() {
    if (submitting) return;
    if (!/^\d{6}$/.test(code)) {
      setError(t("verify.errors.code"));
      return;
    }
    setSubmitting(true);
    setError(undefined);
    try {
      // Berhasil: user ter-login dan layout root mengarahkan ke onboarding
      await verifyEmail(email, code);
    } catch (e) {
      setError(formErrorMessage(e));
      setSubmitting(false);
    }
  }

  async function onResend() {
    if (cooldown > 0 || submitting || resending) return;
    setError(undefined);
    setResending(true);
    try {
      await resendVerification(email);
      setCooldown(RESEND_SECONDS);
      setResent(true);
    } catch (e) {
      setError(formErrorMessage(e));
    } finally {
      setResending(false);
    }
  }

  return (
    <OnboardingLayout
      onBack={goBack}
      title={t("verify.title")}
      subtitle={t("verify.subtitle", { email })}
      error={error}
      footer={{
        label: t("verify.submit"),
        onPress: onVerify,
        loading: submitting,
      }}
      secondary={{
        label:
          cooldown > 0
            ? t("verify.resendIn", { seconds: cooldown })
            : t("verify.resend"),
        onPress: onResend,
        loading: resending,
        disabled: cooldown > 0 || submitting,
      }}
    >
      <AuthField
        label={t("verify.code")}
        placeholder="123456"
        textAlign="center"
        value={code}
        onChangeText={(v) => {
          setCode(v.replace(/\D/g, "").slice(0, 6));
          if (error) setError(undefined);
        }}
        keyboardType="number-pad"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        returnKeyType="go"
        onSubmitEditing={onVerify}
      />

      {resent && cooldown > 0 && (
        <Text style={styles.sent}>{t("verify.sent")}</Text>
      )}
    </OnboardingLayout>
  );
}

const createStyles = (c: Colors) =>
  StyleSheet.create({
    sent: {
      alignSelf: "center",
      marginTop: 12,
      fontSize: 12,
      color: c.positive,
    },
  });
