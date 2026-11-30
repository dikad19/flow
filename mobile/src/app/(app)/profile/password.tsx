import { useRef, useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import { AuthButton } from "../../../components/AuthButton";
import { AuthField } from "../../../components/AuthField";
import { FormScreen } from "../../../components/FormScreen";
import { goBack, showMessage } from "../../../components/SpaceUI";
import { FormError } from "../../../components/TextField";
import { api } from "../../../lib/api";
import { formErrorMessage } from "../../../lib/validation";

type Errors = {
  current?: string;
  next?: string;
  confirm?: string;
  form?: string;
};

export default function ChangePasswordScreen() {
  const nextRef = useRef<TextInput>(null);
  const confirmRef = useRef<TextInput>(null);

  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  const clear = (k: keyof Errors) =>
    setErrors((e) => ({ ...e, [k]: undefined, form: undefined }));

  async function onSave() {
    if (saving) return;

    const found: Errors = {};
    if (!current) found.current = "Masukkan password saat ini";
    if (next.length < 8) found.next = "Password minimal 8 karakter";
    else if (next.length > 72) found.next = "Password maksimal 72 karakter";
    else if (next === current) found.next = "Password baru harus berbeda";
    if (confirm !== next) found.confirm = "Konfirmasi password tidak sama";

    setErrors(found);
    if (found.current || found.next || found.confirm) return;

    setSaving(true);
    try {
      await api("/me/password", {
        method: "POST",
        body: { currentPassword: current, newPassword: next },
      });
      showMessage("Berhasil", "Password Anda sudah diubah.");
      goBack();
    } catch (e) {
      setErrors({ form: formErrorMessage(e) });
    } finally {
      setSaving(false);
    }
  }

  return (
    <FormScreen title="Ubah password" onClose={goBack}>
      <AuthField
        label="Password saat ini"
        value={current}
        onChangeText={(v) => {
          setCurrent(v);
          clear("current");
        }}
        error={errors.current}
        secure
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="next"
        onSubmitEditing={() => nextRef.current?.focus()}
      />

      <AuthField
        ref={nextRef}
        label="Password baru"
        hint="Minimal 8 karakter"
        value={next}
        onChangeText={(v) => {
          setNext(v);
          clear("next");
        }}
        error={errors.next}
        secure
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="next"
        onSubmitEditing={() => confirmRef.current?.focus()}
      />

      <AuthField
        ref={confirmRef}
        label="Ulangi password baru"
        value={confirm}
        onChangeText={(v) => {
          setConfirm(v);
          clear("confirm");
        }}
        error={errors.confirm}
        secure
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={onSave}
      />

      <View style={styles.submit}>
        <FormError message={errors.form} />
        <AuthButton title="Simpan password" onPress={onSave} loading={saving} />
      </View>
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  submit: { marginTop: 8 },
});
