import { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useRouter } from "expo-router";
import { PinSetupScreen } from "../../components/AppLock";
import { AuthField } from "../../components/AuthField";
import { Button } from "../../components/Button";
import { ErrorState, Screen, ScreenHeader } from "../../components/SpaceUI";
import { useAuth } from "../../lib/auth";
import { api } from "../../lib/api";
import { space, useThemedStyles, type Colors } from "../../lib/theme";
import { formErrorMessage } from "../../lib/validation";

const RESEND_SECONDS = 60;

export default function ResetPinScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const styles = useThemedStyles(makeStyles);
  const { user, refreshUser } = useAuth();
  const email = user?.email ?? "";

  const [step, setStep] = useState<"code" | "pin">("code");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string>();
  const [verifying, setVerifying] = useState(false);
  const [sending, setSending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const sentOnce = useRef(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  async function sendCode() {
    if (sending) return;
    setSending(true);
    setError(undefined);
    try {
      await api("/me/pin/forgot", { method: "POST", body: {} });
      setCooldown(RESEND_SECONDS);
    } catch (e) {
      setError(formErrorMessage(e));
    } finally {
      setSending(false);
    }
  }

  // kirim kode sekali saat layar dibuka
  useEffect(() => {
    if (sentOnce.current) return;
    sentOnce.current = true;
    sendCode();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function onVerify() {
    if (verifying) return;
    if (!/^\d{6}$/.test(code)) {
      setError(t("resetPin.errors.code"));
      return;
    }
    setVerifying(true);
    setError(undefined);
    try {
      await api("/me/pin/verify-code", { method: "POST", body: { code } });
      setStep("pin");
    } catch (e) {
      setError(formErrorMessage(e));
    } finally {
      setVerifying(false);
    }
  }

  if (step === "pin") {
    return (
      <PinSetupScreen
        inOnboarding={false}
        onBack={() => setStep("code")}
        onSave={async (pin) => {
          await api("/me/pin/reset", {
            method: "POST",
            body: { code, pin },
          });
        }}
        onDone={async () => {
          await refreshUser();
          router.replace("/");
        }}
      />
    );
  }

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          <Button
            title={t("resetPin.next")}
            onPress={onVerify}
            loading={verifying}
          />
          <Button
            title={
              cooldown > 0
                ? t("resetPin.resendIn", { seconds: cooldown })
                : t("resetPin.resend")
            }
            variant="secondary"
            onPress={sendCode}
            loading={sending}
            disabled={cooldown > 0 || verifying}
          />
        </View>
      }
    >
      <ScreenHeader
        title={t("resetPin.title")}
        subtitle={t("resetPin.subtitle", { email })}
      />

      {error ? <ErrorState message={error} /> : null}

      <AuthField
        label={t("resetPin.code")}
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
    </Screen>
  );
}

const makeStyles = (_c: Colors) =>
  StyleSheet.create({
    footer: { gap: space.sm },
  });
