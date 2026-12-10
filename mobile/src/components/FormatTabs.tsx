import { Pressable, StyleSheet, Text, View } from "react-native";
import type { ExportFormat } from "../lib/statement";
import { useColors, useThemedStyles, type Colors } from "../lib/theme";

export function FormatTabs({
  value,
  onChange,
  disabled,
}: {
  value: ExportFormat;
  onChange: (f: ExportFormat) => void;
  disabled?: boolean;
}) {
  const c = useColors();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.segment} accessibilityRole="radiogroup">
      {(["pdf", "csv"] as const).map((f) => {
        const selected = f === value;
        return (
          <Pressable
            key={f}
            onPress={() => onChange(f)}
            disabled={disabled}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            style={[styles.item, selected && { backgroundColor: c.primary }]}
          >
            <Text
              style={[
                styles.text,
                selected && { color: c.onPrimary, fontWeight: "600" },
              ]}
            >
              {f.toUpperCase()}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    segment: {
      flexDirection: "row",
      gap: 2,
      padding: 4,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.paper,
    },
    item: {
      flex: 1,
      minHeight: 32,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 4,
    },
    text: { fontSize: 12, fontWeight: "500", color: c.muted },
  });
