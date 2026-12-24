import { useEffect } from "react";
import { AccessibilityInfo, Image, StyleProp, ImageStyle } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { useResolvedScheme } from "../lib/themeMode";

const LOGO = require("../../assets/logo.png");
const LOGO_DARK = require("../../assets/logo-dark.png");
const FLAP_EVERY_MS = 15 * 1000;
const REST_DEG = -2;
const UP_DEG = 9;
const DOWN_DEG = -6;
const ease = Easing.inOut(Easing.sin);
const LOGO_DARK_TINT = "#B8C7E8";

export function AnimatedLogo({
  size = 28,
  style,
}: {
  size?: number;
  style?: StyleProp<ImageStyle>;
}) {
  const isDark = useResolvedScheme() === "dark";
  const angle = useSharedValue(REST_DEG);
  const pivotX = size * 0.42;

  useEffect(() => {
    let alive = true;
    let reduceMotion = false;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => {
      reduceMotion = v;
    });

    const up = () => withTiming(UP_DEG, { duration: 320, easing: ease });
    const down = () => withTiming(DOWN_DEG, { duration: 215, easing: ease });

    const play = () => {
      if (!alive || reduceMotion) return;
      angle.value = withSequence(
        up(),
        down(),
        up(),
        down(),
        withTiming(REST_DEG, { duration: 350, easing: ease }),
      );
    };

    const first = setTimeout(play, 800);
    const timer = setInterval(play, FLAP_EVERY_MS);
    return () => {
      alive = false;
      clearTimeout(first);
      clearInterval(timer);
      cancelAnimation(angle);
    };
  }, [angle]);

  const wingStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: pivotX },
      { rotate: `${angle.value}deg` },
      { translateX: -pivotX },
    ],
  }));

  return (
    <Animated.View style={wingStyle}>
      <Image
        source={isDark ? LOGO_DARK : LOGO}
        style={[{ width: size, height: size }, style]}
        resizeMode="contain"
        accessibilityIgnoresInvertColors
      />
    </Animated.View>
  );
}
