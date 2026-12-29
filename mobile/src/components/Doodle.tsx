import { Image, Platform, StyleSheet } from "react-native";
import { useResolvedScheme } from "../lib/themeMode";

const DOODLE =
  Platform.OS === "web"
    ? {
        light: require("../../assets/images/auth-doodle/auth-doodle-light-web.png"),
        dark: require("../../assets/images/auth-doodle/auth-doodle-dark-web.png"),
      }
    : {
        light: require("../../assets/images/auth-doodle/auth-doodle-light.png"),
        dark: require("../../assets/images/auth-doodle/auth-doodle-dark.png"),
      };

/** Latar doodle. Parent wajib punya overflow: "hidden". */
export function Doodle() {
  const scheme = useResolvedScheme();
  return (
    <Image
      source={scheme === "dark" ? DOODLE.dark : DOODLE.light}
      resizeMode="repeat"
      style={styles.fill}
      accessible={false}
    />
  );
}

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill, width: "100%", height: "100%" },
});
