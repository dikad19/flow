// components/BrandLogo.tsx
import { Image, StyleProp, ImageStyle } from "react-native";
import { useColors } from "../lib/theme";
import { useResolvedScheme } from "../lib/themeMode";

const LOGO = require("../../assets/logo.png");

export function BrandLogo({
  size = 28,
  style,
}: {
  size?: number;
  style?: StyleProp<ImageStyle>;
}) {
  const c = useColors();
  const isDark = useResolvedScheme() === "dark";
  return (
    <Image
      source={LOGO}
      resizeMode="contain"
      style={[
        { width: size, height: size },
        isDark ? { tintColor: c.primary } : null,
        style,
      ]}
    />
  );
}
