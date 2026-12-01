import { useEffect, useRef, useState } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { authColors } from "./authTheme";
import { colors, space } from "../lib/theme";
// Sama dengan /wallets/new
const R = 6;
const PAD = 3;
const BORDER = 1.5;

type Props<T extends string> = {
  tabs: { key: T; label: string }[];
  value: T;
  onChange: (key: T) => void;
  flat?: boolean;
  /** ukuran lebih kecil, untuk 4 tab atau lebih */
  compact?: boolean;
};

export function AuthTabs<T extends string>({
  tabs,
  value,
  onChange,
  compact,
  flat,
}: Props<T>) {
  const [width, setWidth] = useState(0);
  const x = useRef(new Animated.Value(0)).current;
  const placed = useRef(false);

  const segment = tabs.length ? (width - (PAD + BORDER) * 2) / tabs.length : 0;
  const index = Math.max(
    0,
    tabs.findIndex((t) => t.key === value),
  );

  useEffect(() => {
    if (!segment) return;
    const toValue = index * segment;
    if (!placed.current) {
      // posisi awal tanpa animasi
      x.setValue(toValue);
      placed.current = true;
      return;
    }
    Animated.timing(x, {
      toValue,
      duration: 200,
      useNativeDriver: true,
    }).start();
  }, [index, segment, x]);

  return (
    <View
      style={[styles.track, flat && styles.trackFlat]}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessibilityRole="tablist"
    >
      {segment > 0 && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.indicator,
            { width: segment, transform: [{ translateX: x }] },
          ]}
        />
      )}
      {tabs.map((t) => {
        const active = t.key === value;
        return (
          <Pressable
            key={t.key}
            style={[styles.tab, compact && styles.tabCompact]}
            onPress={() => onChange(t.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
          >
            <Text
              style={[
                styles.label,
                compact && styles.labelCompact,
                active && styles.labelActive,
              ]}
              numberOfLines={1}
            >
              {t.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: "row",
    padding: PAD,
    borderRadius: R,
    borderWidth: BORDER,
    borderColor: authColors.border,
    backgroundColor: authColors.surface,
  },
  indicator: {
    position: "absolute",
    top: PAD,
    bottom: PAD,
    left: PAD,
    borderRadius: R - 2,
    backgroundColor: authColors.primary,
  },
  trackFlat: {
    borderColor: "transparent",
    backgroundColor: colors.paper,
  },
  tab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
  },
  tabCompact: { paddingVertical: 6 },
  label: { fontSize: 13, fontWeight: "500", color: authColors.muted },
  labelCompact: { fontSize: 12 },
  labelActive: { color: "#FFFFFF", fontWeight: "600" },
});
