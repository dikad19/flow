import { Stack } from "expo-router";
import { StreakDialog } from "../../components/StreakDialog";
import { useColors } from "../../lib/theme";

export default function AppLayout() {
  const colors = useColors();
  // Push notification didaftarkan di src/app/_layout.tsx (usePushNotifications),
  // jadi tidak dipanggil lagi di sini.

  return (
    <>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.paper },
        }}
      >
        <Stack.Screen name="add" options={{ presentation: "modal" }} />
      </Stack>
      <StreakDialog />
    </>
  );
}
