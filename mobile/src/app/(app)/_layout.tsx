import { Stack } from "expo-router";
import { useColors } from "../../lib/theme";
import { SpaceProvider } from "../../lib/SpaceContext";
export default function AppLayout() {
  const colors = useColors();
  return (
    <SpaceProvider>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.paper },
        }}
      >
        <Stack.Screen name="add" options={{ presentation: "modal" }} />
      </Stack>
    </SpaceProvider>
  );
}
