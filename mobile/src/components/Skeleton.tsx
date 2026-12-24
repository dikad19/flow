import {
  Animated,
  DimensionValue,
  Easing,
  StyleProp,
  View,
  ViewStyle,
} from "react-native";
import { useEffect, useRef, type ReactNode } from "react";
import { useColors, withAlpha } from "../lib/theme";

/** Blok placeholder berdenyut. tone="light" untuk latar hero, "dark" untuk lembar konten. */
export function Skeleton({
  width,
  height,
  radius: r = 8,
  tone = "light",
  style,
}: {
  width: DimensionValue;
  height: number;
  radius?: number;
  tone?: "light" | "dark";
  style?: StyleProp<ViewStyle>;
}) {
  const colors = useColors();
  const opacity = useRef(new Animated.Value(0.55)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 800,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.55,
          duration: 800,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius: r,
          backgroundColor:
            tone === "light" ? withAlpha(colors.onPrimary, 0.22) : colors.line,
          opacity,
        },
        style,
      ]}
    />
  );
}

/** Kerangka isi dashboard (dompet, insight, transaksi) */
export function DashboardSkeleton({ calendar }: { calendar?: ReactNode }) {
  const colors = useColors();
  const card = {
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  };
  const bone = (width: DimensionValue, height: number) => (
    <Skeleton tone="dark" width={width} height={height} radius={4} />
  );
  const block = (height: number) => (
    <View style={[card, { height, padding: 12, gap: 10 }]}>
      {bone(90, 14)}
      {bone("60%", 11)}
    </View>
  );

  return (
    <View
      style={{ gap: 16, paddingBottom: 23 }}
      accessible
      accessibilityLabel="Memuat data"
    >
      {calendar}
      {block(90) /* QuestWidget (perkiraan) */}

      <View style={{ gap: 10 }}>
        {bone(70, 18)}
        <View style={{ flexDirection: "row", gap: 8, overflow: "hidden" }}>
          {[0, 1, 2].map((i) => (
            <View
              key={i}
              style={[card, { width: 155, height: 132, padding: 12, gap: 10 }]}
            >
              <Skeleton tone="dark" width={32} height={32} radius={4} />
              <View style={{ height: 34, justifyContent: "space-around" }}>
                {bone(80, 12)}
                {bone(50, 10)}
              </View>
              {bone(100, 16)}
            </View>
          ))}
        </View>
      </View>

      {block(260) /* InsightCard (perkiraan) */}

      <View style={{ gap: 10 }}>
        {bone(120, 18)}
        <View style={{ gap: 4 }}>
          {[0, 1, 2, 3, 4].map((i) => (
            <View
              key={i}
              style={{
                height: 52,
                paddingHorizontal: 8,
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
              }}
            >
              <Skeleton tone="dark" width={32} height={32} radius={4} />
              <View style={{ flex: 1, gap: 6 }}>
                {bone("60%", 12)}
                {bone("40%", 10)}
              </View>
              {bone(70, 12)}
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}
