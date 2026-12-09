import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { AuthField } from "../../../components/AuthField";
import {
  DangerButton,
  ErrorState,
  Screen,
  ScreenHeader,
} from "../../../components/SpaceUI";
import { clearLocalSecurity } from "../../../components/AppLock";
import { GoogleSignin } from "../../../lib/google-signin";
import { useAuth } from "../../../lib/auth";
import { api } from "../../../lib/api";
import { space, useThemedStyles, type Colors } from "../../../lib/theme";
import { formErrorMessage } from "../../../lib/validation";

export default function DeleteAccountScreen() {
  const { t } = useTranslation();
  const styles = useThemedStyles(makeStyles);
  const { user, logout } = useAuth();
  const needsPassword = user?.hasPassword ?? true;

  const [confirmText, setConfirmText] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function onDelete() {
    if (busy) return;
    if (confirmText.trim().toLowerCase() !== user?.username) {
      setError(t("deleteAccount.errConfirm"));
      return;
    }
    if (needsPassword && !password) {
      setError(t("deleteAccount.errPassword"));
      return;
    }

    setBusy(true);
    setError(undefined);
    try {
      let body: { password?: string; idToken?: string };
      if (needsPassword) {
        body = { password };
      } else {
        // Akun Google tanpa password: minta login Google ulang sebagai bukti
        if (!GoogleSignin) throw new Error("Google Sign-In tidak tersedia");
        const r: any = await GoogleSignin.signIn();
        const idToken = r?.data?.idToken ?? r?.idToken;
        if (!idToken) return;
        body = { idToken };
      }
      await api("/me/delete", { method: "POST", body });
      await clearLocalSecurity();
      await logout();
    } catch (e) {
      setError(formErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      footer={
        <DangerButton
          title={t("deleteAccount.cta")}
          onPress={onDelete}
          loading={busy}
        />
      }
    >
      <ScreenHeader
        title={t("deleteAccount.title")}
        subtitle={t("deleteAccount.subtitle")}
      />

      {error ? <ErrorState message={error} /> : null}

      <View style={styles.list}>
        <Text style={styles.item}>• {t("deleteAccount.warnProfile")}</Text>
        <Text style={styles.item}>• {t("deleteAccount.warnSpaces")}</Text>
        <Text style={styles.item}>• {t("deleteAccount.warnData")}</Text>
      </View>

      <AuthField
        label={t("deleteAccount.confirmLabel", {
          username: user?.username,
          interpolation: { escapeValue: false },
        })}
        value={confirmText}
        onChangeText={(v) => {
          setConfirmText(v);
          setError(undefined);
        }}
        autoCapitalize="none"
        autoCorrect={false}
      />

      {needsPassword ? (
        <AuthField
          label={t("deleteAccount.password")}
          value={password}
          onChangeText={(v) => {
            setPassword(v);
            setError(undefined);
          }}
          secureTextEntry
          autoCapitalize="none"
          returnKeyType="done"
          onSubmitEditing={onDelete}
        />
      ) : (
        <Text style={styles.hint}>{t("deleteAccount.googleHint")}</Text>
      )}
    </Screen>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    list: { gap: space.sm },
    item: { fontSize: 13, lineHeight: 19, color: c.ink },
    hint: { fontSize: 12, lineHeight: 17, color: c.muted },
  });
