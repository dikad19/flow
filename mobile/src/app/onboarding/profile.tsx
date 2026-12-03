import { useState } from "react";
import { useRouter } from "expo-router";
import { AuthField } from "../../components/AuthField";
import { GenderPicker } from "../../components/GenderPicker";
import { OnboardingLayout } from "../../components/OnboardingLayout";
import { type Gender } from "../../lib/avatars";
import { useAuth } from "../../lib/auth";
import { api, ApiError } from "../../lib/api";
import { formErrorMessage } from "../../lib/validation";
import { Alert } from "react-native";

const USERNAME_RE = /^[a-z0-9_]{3,20}$/;
const sanitize = (v: string) =>
  v
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "")
    .slice(0, 20);
const { user, refreshUser, logout } = useAuth();
function onBack() {
  Alert.alert("Keluar?", "Anda akan keluar dari akun ini.", [
    { text: "Batal", style: "cancel" },
    { text: "Keluar", style: "destructive", onPress: () => logout() },
  ]);
}
export default function ProfileScreen() {
  const { user, refreshUser } = useAuth();
  const router = useRouter();

  const [gender, setGender] = useState<Gender | null>(user?.gender ?? null);
  const [username, setUsername] = useState(user?.username ?? "");
  const [usernameError, setUsernameError] = useState<string>();
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  async function onNext() {
    if (saving) return;
    if (!gender) {
      setError("Pilih jenis kelamin");
      return;
    }
    if (!USERNAME_RE.test(username)) {
      setUsernameError("Username 3-20 karakter: huruf kecil, angka, atau _");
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
      onBack={onBack}
      title="Data diri"
      subtitle="Pilih jenis kelamin dan username. Username dipakai untuk mengundang Anda ke ruang bersama."
      error={error}
      footer={{ label: "Lanjut", onPress: onNext, loading: saving }}
    >
      <GenderPicker
        value={gender}
        onChange={(g) => {
          setGender(g);
          setError(undefined);
        }}
      />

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
