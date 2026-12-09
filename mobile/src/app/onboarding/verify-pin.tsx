import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { PinKeypad, savePinLocally } from "../../components/AppLock";
import { Screen, ScreenHeader } from "../../components/SpaceUI";
import { api } from "../../lib/api";
import { useThemedStyles, type Colors } from "../../lib/theme";
import { formErrorMessage } from "../../lib/validation";

// Login di HP baru / setelah logout: akun sudah punya PIN, tapi HP ini belum.
// PIN dicek ke server, lalu disimpan lokal supaya kunci aplikasi aktif di HP ini.
export default function VerifyPinScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const [error, setError] = useState<string>();
  const busy = useRef(false);

  async function onComplete(pin: string) {
    if (busy.current) return;
    busy.current = true;
    setError(undefined);
    try {
      await api("/me/pin/verify", { method: "POST", body: { pin } });
      await savePinLocally(pin);
      router.replace("/");
    } catch (e) {
      setError(formErrorMessage(e)); // mis. "PIN salah. Sisa percobaan: 3"
    } finally {
      busy.current = false;
    }
  }

  return (
    // edges hanya "top": inset bawah sudah ditangani PinKeypad lewat bottomInset
    <Screen edges={["top"]}>
      <ScreenHeader
        title={t("verifyPin.title")}
        subtitle={t("verifyPin.subtitle")}
        back={false}
      />

      <View style={styles.center}>
        {/* "Lupa PIN?" lewat prop extra supaya muncul tepat di atas numpad */}
        <PinKeypad
          error={error}
          onComplete={onComplete}
          bottomInset={insets.bottom}
          extra={
            <Pressable
              onPress={() => router.push("/onboarding/reset-pin")}
              hitSlop={12}
              accessibilityRole="button"
              style={styles.forgot}
            >
              <Text style={styles.forgotText}>{t("lock.forgotTitle")}</Text>
            </Pressable>
          }
        />
      </View>
    </Screen>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    center: { flex: 1, alignSelf: "stretch", width: "100%" },
    forgot: { alignSelf: "center", paddingVertical: 8 },
    forgotText: { fontSize: 13, fontWeight: "700", color: c.primary },
  });
