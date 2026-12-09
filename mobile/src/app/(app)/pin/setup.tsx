import { useRouter } from "expo-router";
import { PinSetupScreen } from "../../../components/AppLock";
import { useAuth } from "../../../lib/auth";
import { api } from "../../../lib/api";

export default function EnablePinScreen() {
  const router = useRouter();
  const { refreshUser } = useAuth();

  return (
    <PinSetupScreen
      inOnboarding={false}
      onBack={() => router.back()}
      onSave={async (pin) => {
        await api("/me/pin", { method: "POST", body: { pin } });
      }}
      onDone={async () => {
        await refreshUser(); // hasPin = true
        router.back();
      }}
    />
  );
}
