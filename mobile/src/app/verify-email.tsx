import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { AuthField } from "../components/AuthField";
import { Button } from "../components/Button";
import { ErrorState, Screen, ScreenHeader } from "../components/SpaceUI";
import { useAuth } from "../lib/auth";
import { space, useColors, useThemedStyles, type Colors } from "../lib/theme";
import { formErrorMessage } from "../lib/validation";

const RESEND_SECONDS = 60;

// Dibuka setelah register, atau saat login dengan email yang belum terverifikasi.
// Kode sudah dikirim server sebelum layar ini tampil, jadi hitung mundur kirim
// ulang langsung berjalan.
export default function VerifyEmailScreen() {
  const { t } = useTranslation();
  const c = useColors();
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

  function backToLogin() {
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
    <Screen
      footer={
        <View style={styles.footer}>
          <Button
            title={t("verify.submit")}
            onPress={onVerify}
            loading={submitting}
          />
          <Button
            title={
              cooldown > 0
                ? t("verify.resendIn", { seconds: cooldown })
                : t("verify.resend")
            }
            variant="secondary"
            onPress={onResend}
            loading={resending}
            disabled={cooldown > 0 || submitting}
          />
        </View>
      }
    >
      <View style={styles.headerWrap}>
        <Pressable
          onPress={backToLogin}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          style={styles.back}
        >
          <Ionicons name="chevron-back" size={22} color={c.ink} />
        </Pressable>
        <ScreenHeader
          title={t("verify.title")}
          subtitle={t("verify.subtitle", { email })}
          back={false}
        />
      </View>

      {error ? <ErrorState message={error} /> : null}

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
    </Screen>
  );
}

const createStyles = (c: Colors) =>
  StyleSheet.create({
    footer: { gap: space.sm },
    headerWrap: { position: "relative" },
    back: {
      position: "absolute",
      left: -4,
      top: 0,
      width: 25,
      height: 25,
      alignItems: "center",
      justifyContent: "center",
      zIndex: 1,
    },
    sent: {
      alignSelf: "center",
      fontSize: 12,
      color: c.positive,
    },
  });
