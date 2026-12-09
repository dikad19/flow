import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert } from "react-native";
import { useRouter } from "expo-router";
import { AuthField } from "../../components/AuthField";
import { Button } from "../../components/Button";
import { GenderPicker } from "../../components/GenderPicker";
import { ErrorState, Screen, ScreenHeader } from "../../components/SpaceUI";
import { type Gender } from "../../lib/avatars";
import { useAuth } from "../../lib/auth";
import { api, ApiError } from "../../lib/api";
import { formErrorMessage } from "../../lib/validation";

const USERNAME_RE = /^[a-z0-9_]{3,20}$/;
const sanitize = (v: string) =>
  v
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "")
    .slice(0, 20);

export default function ProfileScreen() {
  const { t } = useTranslation();
  const { user, refreshUser, logout } = useAuth();
  const router = useRouter();

  const [gender, setGender] = useState<Gender | null>(user?.gender ?? null);
  const [username, setUsername] = useState(user?.username ?? "");
  const [usernameError, setUsernameError] = useState<string>();
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  function onBack() {
    Alert.alert(
      t("onboardingProfile.logoutTitle"),
      t("onboardingProfile.logoutBody"),
      [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("account.logout"),
          style: "destructive",
          onPress: () => logout(),
        },
      ],
    );
  }

  async function onNext() {
    if (saving) return;
    if (!gender) {
      setError(t("onboardingProfile.errGender"));
      return;
    }
    if (!USERNAME_RE.test(username)) {
      setUsernameError(t("editProfile.errUsername"));
      return;
    }
    setSaving(true);
    setError(undefined);
    try {
      await api("/me/profile", {
        method: "PATCH",
        body: {
          gender,
          ...(username !== user?.username && { username }),
        },
      });
      await refreshUser();
      router.replace("/onboarding/avatar");
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        setUsernameError(t("editProfile.errUsernameTaken"));
      } else {
        setError(formErrorMessage(e));
      }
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
        title={t("onboardingProfile.title")}
        subtitle={t("onboardingProfile.subtitle")}
        onBack={onBack}
      />

      {error ? <ErrorState message={error} /> : null}

      <GenderPicker
        value={gender}
        onChange={(g) => {
          setGender(g);
          setError(undefined);
        }}
      />

      <AuthField
        label={t("editProfile.username.label")}
        value={username}
        onChangeText={(v) => {
          setUsername(sanitize(v));
          setUsernameError(undefined);
          setError(undefined);
        }}
        error={usernameError}
        hint={t("editProfile.username.hint")}
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={20}
        returnKeyType="done"
        onSubmitEditing={onNext}
      />
    </Screen>
  );
}
