import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Pressable, StyleSheet } from "react-native";
import { useTranslation } from "react-i18next";
import { usePrivacy } from "../lib/privacy";
import { useColors, useThemedStyles, type Colors } from "../lib/theme";

export function PrivacyToggle({ size = 28 }: { size?: number }) {
  const { t } = useTranslation();
  const c = useColors();
  const styles = useThemedStyles(createStyles);
  const { hidden, toggle } = usePrivacy();

  return (
    <Pressable
      onPress={toggle}
      hitSlop={8}
      accessibilityRole="switch"
      accessibilityState={{ checked: hidden }}
      accessibilityLabel={t("hero.togglePrivacy")}
      style={({ pressed }) => [
        styles.btn,
        { width: size, height: size },
        pressed && { opacity: 0.7 },
      ]}
    >
      <MaterialCommunityIcons
        name={hidden ? "lock-outline" : "lock-open-variant-outline"}
        size={16}
        color={c.ink}
      />
    </Pressable>
  );
}

const createStyles = (c: Colors) =>
  StyleSheet.create({
    btn: {
      borderRadius: 4,
      backgroundColor: c.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
  });
