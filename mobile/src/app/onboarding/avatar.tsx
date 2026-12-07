import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useRouter } from "expo-router";
import { LOCK_SUPPORTED } from "../../components/AppLock";
import { AvatarChooser } from "../../components/AvatarChooser";
import { OnboardingLayout } from "../../components/OnboardingLayout";
import { defaultAvatarFor } from "../../lib/avatars";
import { useAuth } from "../../lib/auth";
import { api } from "../../lib/api";
import { formErrorMessage } from "../../lib/validation";

// Onboarding langkah 2: pilih avatar (sesuai gender)
export default function AvatarScreen() {
  const { t } = useTranslation();
  const { user, refreshUser } = useAuth();
  const router = useRouter();

  const [avatarKey, setAvatarKey] = useState<string>(
    user?.avatarKey ?? defaultAvatarFor(user?.gender),
  );
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  async function onNext() {
    if (saving) return;
    setSaving(true);
    setError(undefined);
    try {
      await api("/me/profile", { method: "PATCH", body: { avatarKey } });
      await refreshUser();
      router.replace(LOCK_SUPPORTED ? "/onboarding/pin" : "/");
    } catch (e) {
      setError(formErrorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <OnboardingLayout
      current="avatar"
      onBack={() => router.replace("/onboarding/profile")}
      title={t("onboardingAvatar.title")}
      subtitle={t("onboardingAvatar.subtitle")}
      error={error}
      footer={{
        label: t("onboardingProfile.next"),
        onPress: onNext,
        loading: saving,
      }}
    >
      <AvatarChooser
        gender={user?.gender ?? null}
        value={avatarKey}
        onChange={setAvatarKey}
        name={user?.name ?? user?.username}
      />
    </OnboardingLayout>
  );
}
