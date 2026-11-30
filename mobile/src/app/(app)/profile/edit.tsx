import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { AuthButton } from "../../../components/AuthButton";
import { AuthField } from "../../../components/AuthField";
import { AvatarChooser } from "../../../components/AvatarChooser";
import { FormScreen } from "../../../components/FormScreen";
import { confirmAction, goBack } from "../../../components/SpaceUI";
import { FormError } from "../../../components/TextField";
import { AVATAR_KEYS } from "../../../lib/avatars";
import { useAuth } from "../../../lib/auth";
import { api, ApiError } from "../../../lib/api";
import { formErrorMessage } from "../../../lib/validation";

const USERNAME_RE = /^[a-z0-9_]{3,20}$/;
const AUTO_USERNAME = /^user_[0-9a-f]{10}$/; // username bawaan, boleh diganti bebas
const sanitize = (v: string) =>
  v
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "")
    .slice(0, 20);

type Errors = { name?: string; username?: string; form?: string };

export default function EditProfileScreen() {
  const { user, refreshUser } = useAuth();

  const initialAvatar = user?.avatarKey ?? AVATAR_KEYS[0];
  const initialName = user?.name ?? "";
  const initialUsername = user?.username ?? "";
  const isAutoUsername = AUTO_USERNAME.test(initialUsername);

  const [avatarKey, setAvatarKey] = useState<string>(initialAvatar);
  const [name, setName] = useState(initialName);
  const [username, setUsername] = useState(initialUsername);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  const dirty =
    avatarKey !== initialAvatar ||
    name.trim() !== initialName ||
    username !== initialUsername;

  async function onSave() {
    if (saving || !dirty) return;

    const next: Errors = {};
    const trimmed = name.trim();
    if (!trimmed) next.name = "Masukkan nama Anda";
    else if (trimmed.length > 100) next.name = "Nama maksimal 100 karakter";
    if (!USERNAME_RE.test(username)) {
      next.username = "Username 3-20 karakter: huruf kecil, angka, atau _";
    }
    setErrors(next);
    if (next.name || next.username) return;

    // kirim hanya yang berubah
    const body: Record<string, string> = {};
    if (avatarKey !== initialAvatar) body.avatarKey = avatarKey;
    if (trimmed !== initialName) body.name = trimmed;
    if (username !== initialUsername) body.username = username;

    // server membatasi ganti username sekali per 30 hari (kecuali username bawaan)
    if (body.username && !isAutoUsername) {
      const ok = await confirmAction(
        "Ganti username?",
        "Setelah diganti, username baru hanya bisa diganti lagi setelah 30 hari.",
        "Ganti",
      );
      if (!ok) return;
    }

    setSaving(true);
    try {
      await api("/me/profile", { method: "PATCH", body });
      await refreshUser();
      goBack();
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        setErrors({ username: "Username sudah dipakai, coba yang lain" });
      } else if (e instanceof ApiError && e.status === 429) {
        setErrors({ username: formErrorMessage(e) });
      } else {
        setErrors({ form: formErrorMessage(e) });
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <FormScreen title="Edit profil" onClose={goBack}>
      <AvatarChooser value={avatarKey} onChange={setAvatarKey} name={name} />

      <AuthField
        label="Nama"
        placeholder="Nama panggilan Anda"
        value={name}
        onChangeText={(v) => {
          setName(v);
          setErrors((e) => ({ ...e, name: undefined, form: undefined }));
        }}
        error={errors.name}
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
        maxLength={100}
      />

      <AuthField
        label="Username"
        value={username}
        onChangeText={(v) => {
          setUsername(sanitize(v));
          setErrors((e) => ({ ...e, username: undefined, form: undefined }));
        }}
        error={errors.username}
        hint={
          isAutoUsername
            ? "3-20 karakter: huruf kecil, angka, atau _"
            : "3-20 karakter: huruf kecil, angka, atau _. Hanya bisa diganti sekali dalam 30 hari."
        }
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={20}
        returnKeyType="done"
        onSubmitEditing={onSave}
      />

      <View style={styles.submit}>
        <FormError message={errors.form} />
        <AuthButton
          title="Simpan"
          onPress={onSave}
          loading={saving}
          disabled={!dirty}
        />
      </View>
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  submit: { marginTop: 8 },
});
