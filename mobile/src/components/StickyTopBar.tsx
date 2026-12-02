import type { ReactNode } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { space, useColors, useThemedStyles, type Colors } from "../lib/theme";
import { useLayout } from "../lib/layout";

export const TOPBAR_H = 35;
export const TOPBAR_GAP = 20;

export function StickyTopBar({
  scrollY,
  children,
}: {
  scrollY: Animated.Value;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  const { contentMax, padH } = useLayout();
  const top = insets.top + space.md;

  const bg = scrollY.interpolate({
    inputRange: [0, 80],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrap, { height: top + TOPBAR_H + space.sm }]}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: colors.paper,
            opacity: bg,
            borderBottomWidth: StyleSheet.hairlineWidth,
            borderBottomColor: colors.line,
          },
        ]}
      />
      <View
        style={[
          styles.inner,
          { paddingTop: top, maxWidth: contentMax, paddingHorizontal: padH },
        ]}
      >
        {children}
      </View>
    </View>
  );
}

const makeStyles = (_c: Colors) =>
  StyleSheet.create({
    wrap: { position: "absolute", top: 0, left: 0, right: 0, zIndex: 10 },
    inner: { width: "100%", alignSelf: "center", paddingVertical: space.md },
  });
