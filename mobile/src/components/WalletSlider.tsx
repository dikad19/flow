import { MaterialCommunityIcons } from "@expo/vector-icons";
import {
  Children,
  cloneElement,
  isValidElement,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { useColors, useThemedStyles, type Colors } from "../lib/theme";

const GAP = 8;
const CARD_W = 155; // lebar minimum WalletCard

const DESKTOP_MIN_W = 768; // di bawah ini dianggap tampilan mobile

// Web dengan mouse/trackpad
const hasMouse = () =>
  Platform.OS === "web" &&
  typeof window !== "undefined" &&
  window.matchMedia("(hover: hover) and (pointer: fine)").matches;

export function WalletSlider({
  padH,
  children,
}: {
  padH: number;
  children: ReactNode;
}) {
  const styles = useThemedStyles(makeStyles);
  const ref = useRef<ScrollView>(null);
  const [x, setX] = useState(0);
  const [viewW, setViewW] = useState(0);
  const [contentW, setContentW] = useState(0);
  const [mouse] = useState(hasMouse);
  // Ikut berubah saat jendela di-resize
  const { width: windowW } = useWindowDimensions();
  const showArrows = mouse && windowW >= DESKTOP_MIN_W;

  const maxX = Math.max(0, contentW - viewW);
  const canLeft = x > 1;
  const canRight = x < maxX - 1;

  // Desktop: tidak melebar keluar konten, dan lebar kartu dibuat pas
  const bleed = showArrows ? 0 : padH;
  const perView = Math.max(1, Math.floor((viewW + GAP) / (CARD_W + GAP)));
  const cardW =
    showArrows && viewW > 0 ? (viewW - GAP * (perView - 1)) / perView : CARD_W;

  const move = (dir: 1 | -1) => {
    // Geser satu halaman penuh
    const page = perView * (cardW + GAP);
    const next = Math.min(maxX, Math.max(0, x + dir * page));
    ref.current?.scrollTo({ x: next, animated: true });
  };

  return (
    <View style={{ marginHorizontal: -bleed }}>
      <ScrollView
        ref={ref}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: GAP, paddingHorizontal: bleed }}
        onLayout={(e) => setViewW(e.nativeEvent.layout.width)}
        onContentSizeChange={(w) => setContentW(w)}
        onScroll={(e) => setX(e.nativeEvent.contentOffset.x)}
        scrollEventThrottle={16}
      >
        {Children.map(children, (child) =>
          isValidElement<{ width?: number }>(child)
            ? cloneElement(child, { width: cardW })
            : child,
        )}
      </ScrollView>

      {showArrows && canLeft ? (
        <Arrow
          icon="chevron-left"
          label="Previous wallets"
          side={styles.left}
          onPress={() => move(-1)}
        />
      ) : null}
      {showArrows && canRight ? (
        <Arrow
          icon="chevron-right"
          label="Next wallets"
          side={styles.right}
          onPress={() => move(1)}
        />
      ) : null}
    </View>
  );
}

function Arrow({
  icon,
  label,
  side,
  onPress,
}: {
  icon: "chevron-left" | "chevron-right";
  label: string;
  side: object;
  onPress: () => void;
}) {
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  return (
    // box-none: area di atas/bawah tombol tetap bisa diklik ke kartu
    <View style={[styles.slot, side]} pointerEvents="box-none">
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={({ pressed }) => [styles.arrow, pressed && { opacity: 0.7 }]}
      >
        <MaterialCommunityIcons name={icon} size={20} color={colors.ink} />
      </Pressable>
    </View>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    slot: {
      position: "absolute",
      top: 0,
      bottom: 0,
      justifyContent: "center",
    },
    left: { left: 4 },
    right: { right: 4 },
    arrow: {
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
      boxShadow: "0 2px 8px rgba(0, 0, 0, 0.15)",
    },
  });
