import { Stack } from "expo-router";
import { useColors } from "../../lib/theme";

export default function AppLayout() {
  const colors = useColors();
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