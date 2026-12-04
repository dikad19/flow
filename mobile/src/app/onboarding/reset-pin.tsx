import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { TextInput } from "react-native";
import { useRouter } from "expo-router";
import { PinSetupScreen } from "../../components/AppLock";
import { AuthField } from "../../components/AuthField";
import { OnboardingLayout } from "../../components/OnboardingLayout";
import { useAuth } from "../../lib/auth";
import { api } from "../../lib/api";
import { formErrorMessage } from "../../lib/validation";

// Lupa / ganti PIN: konfirmasi password dulu, baru buat PIN baru.
export default function ResetPinScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { refreshUser } = useAuth();
  const passwordRef = useRef<TextInput>(null);

  const [step, setStep] = useState<"password" | "pin">("password");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);

  async function checkPassword() {
    if (loading) return;
    if (!password) return setError(t("auth.errors.passwordRequired"));
    setLoading(true);
    setError(undefined);
    try {
      await api("/me/verify-password", { method: "POST", body: { password } });
      setStep("pin");
    } catch (e) {
      setError(formErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }

  if (step === "pin") {
    return (
      <PinSetupScreen
        inOnboarding={false}
        onBack={() => setStep("password")}
        onSave={async (pin) => {
          await api("/me/pin/reset", {
            method: "POST",
            body: { password, pin },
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
    <OnboardingLayout
      title={t("resetPin.title")}
      subtitle={t("resetPin.subtitle")}
      onBack={() => router.back()}
      footer={{ label: t("resetPin.next"), onPress: checkPassword, loading }}
    >
      <AuthField
        ref={passwordRef}
        label={t("auth.password.label")}
        value={password}
        onChangeText={(v) => {
          setPassword(v);
          setError(undefined);
        }}
        error={error}
        secure
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={checkPassword}
      />
    </OnboardingLayout>
  );
}
