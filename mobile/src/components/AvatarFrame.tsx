import type { ReactNode } from "react";
import { View } from "react-native";
import { useColors } from "../lib/theme";

export function AvatarFrame({
  size,
  bordered = true,
  children,
}: {
  size: number;
  bordered?: boolean;
  children: ReactNode;
}) {
  const colors = useColors();
  return (
    <View
      style={
        bordered && {
          borderRadius: 999,
          borderWidth: 2,
          borderColor: colors.primary,
        }
      }
    >
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          overflow: "hidden",
        }}
      >
        <View style={{ transform: [{ scale: 1.06 }] }}>{children}</View>
      </View>
    </View>
  );
}
