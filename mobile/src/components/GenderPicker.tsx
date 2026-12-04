import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useThemedStyles, type Colors } from "../lib/theme";
import type { Gender } from "../lib/avatars";

const OPTIONS: Gender[] = ["MALE", "FEMALE"];

type Props = {
  value: Gender | null;
  onChange: (g: Gender) => void;
};

export function GenderPicker({ value, onChange }: Props) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{t("genderPicker.label")}</Text>
      <View style={styles.row} accessibilityRole="radiogroup">
        {OPTIONS.map((key) => {
          const active = value === key;
          return (
            <Pressable
              key={key}
              style={[styles.chip, active && styles.chipOn]}
              onPress={() => onChange(key)}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
            >
              <Text style={[styles.text, active && styles.textOn]}>
                {t(`genderPicker.${key}`)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const createStyles = (c: Colors) =>
  StyleSheet.create({
    wrap: { marginBottom: 20 },
    label: {
      fontSize: 13,
      fontWeight: "500",
      color: c.ink,
      marginBottom: 8,
    },
    row: { flexDirection: "row", gap: 10 },
    chip: {
      flex: 1,
      alignItems: "center",
      paddingVertical: 8,
      borderRadius: 5,
      borderWidth: 1,
      borderColor: c.line,
    },
    chipOn: { backgroundColor: c.primary, borderColor: c.primary },
    text: { fontSize: 13, color: c.muted },
    textOn: { color: c.onPrimary, fontWeight: "600" },
  });
