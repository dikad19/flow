import { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { LOCK_SUPPORTED } from "../../components/AppLock";
import { AuthField } from "../../components/AuthField";
import { AvatarChooser } from "../../components/AvatarChooser";
import { OnboardingLayout } from "../../components/OnboardingLayout";
import { AVATAR_KEYS } from "../../lib/avatars";
import { useAuth } from "../../lib/auth";
import { api, ApiError } from "../../lib/api";
import { formErrorMessage } from "../../lib/validation";

const USERNAME_RE = /^[a-z0-9_]{3,20}$/;
const sanitize = (v: string) =>
  v
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "")
    .slice(0, 20);

// Onboarding langkah 2: avatar + username
export default function AvatarScreen() {
  const { user, refreshUser } = useAuth();
  const router = useRouter();

  const [avatarKey, setAvatarKey] = useState<string>(
    user?.avatarKey ?? AVATAR_KEYS[0],
  );
  const [username, setUsername] = useState(user?.username ?? "");
  const [usernameError, setUsernameError] = useState<string>();
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  async function onNext() {
    if (saving) return;
    if (!USERNAME_RE.test(username)) {
      setUsernameError("Username 3-20 karakter: huruf kecil, angka, atau _");
      return;
    }
    setSaving(true);
    setError(undefined);
    try {
      await api("/me/profile", {
        method: "PATCH",
        body: { avatarKey, ...(username !== user?.username && { username }) },
      });
      await refreshUser();
      router.replace(LOCK_SUPPORTED ? "/onboarding/pin" : "/");
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        setUsernameError("Username sudah dipakai, coba yang lain");
      } else {
        setError(formErrorMessage(e));
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <OnboardingLayout
      current="profile"
      title="Pilih avatar"
      subtitle="Pilih avatar dan username. Username dipakai untuk mengundang Anda ke ruang bersama."
      error={error}
      footer={{ label: "Lanjut", onPress: onNext, loading: saving }}
    >
      <View style={{ marginBottom: 28 }}>
        <AvatarChooser
          value={avatarKey}
          onChange={setAvatarKey}
          name={username}
        />
      </View>

      <AuthField
        label="Username"
        value={username}
        onChangeText={(v) => {
          setUsername(sanitize(v));
          setUsernameError(undefined);
          setError(undefined);
        }}
        error={usernameError}
        hint="3-20 karakter: huruf kecil, angka, atau _"
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={20}
        returnKeyType="done"
        onSubmitEditing={onNext}
      />
    </OnboardingLayout>
  );
}
