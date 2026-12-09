import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useRouter } from "expo-router";
import { AvatarChooser } from "../../components/AvatarChooser";
import { Button } from "../../components/Button";
import { ErrorState, Screen, ScreenHeader } from "../../components/SpaceUI";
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
      router.replace("/");
    } catch (e) {
      setError(formErrorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen
      footer={
        <Button
          title={t("onboardingProfile.next")}
          onPress={onNext}
          loading={saving}
        />
      }
    >
      <ScreenHeader
        title={t("onboardingAvatar.title")}
        subtitle={t("onboardingAvatar.subtitle")}
        onBack={() => router.replace("/onboarding/profile")}
      />

      {error ? <ErrorState message={error} /> : null}

      <AvatarChooser
        gender={user?.gender ?? null}
        value={avatarKey}
        onChange={setAvatarKey}
        name={user?.name ?? user?.username}
      />
    </Screen>
  );
}
