import { Stack } from "expo-router";
import { usePushNotifications } from "../../hooks/usePushNotifications";
import { useColors } from "../../lib/theme";

export default function AppLayout() {
  const colors = useColors();
  // Area ini hanya tampil untuk user yang sudah login dan selesai onboarding
  usePushNotifications(true);

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.paper },
      }}
    >
      <Stack.Screen name="add" options={{ presentation: "modal" }} />
    </Stack>
  );
}
