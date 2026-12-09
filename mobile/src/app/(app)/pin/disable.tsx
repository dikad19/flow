import { useRef, useState } from "react";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PinKeypad, clearLocalPin } from "../../../components/AppLock";
import { goBack, Screen, ScreenHeader } from "../../../components/SpaceUI";
import { useAuth } from "../../../lib/auth";
import { api } from "../../../lib/api";
import { formErrorMessage } from "../../../lib/validation";

export default function DisablePinScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { refreshUser } = useAuth();
  const [error, setError] = useState<string>();
  const busy = useRef(false);

  async function onComplete(pin: string) {
    if (busy.current) return;
    busy.current = true;
    setError(undefined);
    try {
      await api("/me/pin/disable", { method: "POST", body: { pin } });
      await clearLocalPin();
      await refreshUser();
      goBack();
    } catch (e) {
      setError(formErrorMessage(e));
    } finally {
      busy.current = false;
    }
  }

  return (
    // edges hanya "top": inset bawah sudah ditangani PinKeypad lewat bottomInset
    <Screen edges={["top"]}>
      <ScreenHeader
        title={t("disablePin.title")}
        subtitle={t("disablePin.subtitle")}
      />

      <View style={{ flex: 1, alignSelf: "stretch", width: "100%" }}>
        <PinKeypad
          error={error}
          onComplete={onComplete}
          bottomInset={insets.bottom}
        />
      </View>
    </Screen>
  );
}
