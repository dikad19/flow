import { useEffect, useRef, useState } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { authColors } from "./authTheme";

type Props<T extends string> = {
  tabs: { key: T; label: string }[];
  value: T;
  onChange: (key: T) => void;
  /** ukuran lebih kecil, untuk 4 tab atau lebih */
  compact?: boolean;
};

const PAD = 4;

export function AuthTabs<T extends string>({
  tabs,
  value,
  onChange,
  compact,
}: Props<T>) {
  const [width, setWidth] = useState(0);
  const x = useRef(new Animated.Value(0)).current;
  const placed = useRef(false);

  const segment = tabs.length ? (width - PAD * 2) / tabs.length : 0;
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
      style={styles.track}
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
    borderRadius: 14,
    backgroundColor: authColors.track,
  },
  indicator: {
    position: "absolute",
    top: PAD,
    bottom: PAD,
    left: PAD,
    borderRadius: 10,
    backgroundColor: authColors.surface,
    shadowColor: "#0F172A",
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  tab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
  },
  label: {
    fontSize: 15,
    fontWeight: "500",
    color: authColors.muted,
  },
  tabCompact: { paddingVertical: 9 },
  labelCompact: { fontSize: 13 },
  labelActive: {
    color: authColors.text,
    fontWeight: "600",
  },
});
