import { useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { PinKeypad, savePinLocally } from "../../components/AppLock";
import { OnboardingLayout } from "../../components/OnboardingLayout";
import { authColors } from "../../components/authTheme";
import { api } from "../../lib/api";
import { formErrorMessage } from "../../lib/validation";

// Login di HP baru / setelah logout: akun sudah punya PIN, tapi HP ini belum.
// PIN dicek ke server, lalu disimpan lokal supaya kunci aplikasi aktif di HP ini.
export default function VerifyPinScreen() {
  const router = useRouter();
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
    <OnboardingLayout
      title="Masukkan PIN Anda"
      subtitle="Akun ini sudah punya PIN. Masukkan untuk mengaktifkan kunci di HP ini."
    >
      <View style={styles.center}>
        <PinKeypad error={error} onComplete={onComplete} />
      </View>
      <Pressable
        onPress={() => router.push("/onboarding/reset-pin")}
        hitSlop={12}
        style={styles.forgot}
      >
        <Text style={styles.forgotText}>Lupa PIN?</Text>
      </Pressable>
    </OnboardingLayout>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  forgot: { alignSelf: "center", paddingVertical: 12 },
  forgotText: { fontSize: 15, fontWeight: "600", color: authColors.primary },
});
