import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { TextInput } from "react-native";
import { FormScreen } from "../../../components/FormScreen";
import { InputField, SaveButton } from "../../../components/FormKit";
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
  const { t } = useTranslation();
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
    if (!current) found.current = t("changePassword.errCurrent");
    if (next.length < 8) found.next = t("changePassword.errMin");
    else if (next.length > 72) found.next = t("changePassword.errMax");
    else if (next === current) found.next = t("changePassword.errSame");
    if (confirm !== next) found.confirm = t("changePassword.errMismatch");

    setErrors(found);
    if (found.current || found.next || found.confirm) return;

    setSaving(true);
    try {
      await api("/me/password", {
        method: "POST",
        body: { currentPassword: current, newPassword: next },
      });
      showMessage(
        t("changePassword.successTitle"),
        t("changePassword.successBody"),
      );
      goBack();
    } catch (e) {
      setErrors({ form: formErrorMessage(e) });
    } finally {
      setSaving(false);
    }
  }

  return (
    <FormScreen
      title={t("changePassword.title")}
      footer={
        <SaveButton
          title={t("changePassword.save")}
          onPress={onSave}
          loading={saving}
        />
      }
    >
      <FormError message={errors.form} />

      <InputField
        label={t("changePassword.current")}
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

      <InputField
        ref={nextRef}
        label={t("changePassword.new")}
        hint={t("changePassword.newHint")}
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

      <InputField
        ref={confirmRef}
        label={t("changePassword.confirm")}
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
    </FormScreen>
  );
}
