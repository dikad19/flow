import { StyleSheet, View } from "react-native";
import { colors, withAlpha } from "../lib/theme";

// Cahaya: lingkaran bertumpuk, makin kecil makin pekat (meniru gradien radial)
const GLOW = [380, 300, 230, 165, 105].map((size) => ({ size }));
const GLOW_ALPHA = 0.045;

// Grid titik di pojok kanan atas
const DOT = 3;
const GAP = 22;
const ROWS = 7;
const COLS = 8;

const DOTS = (() => {
  const out: { row: number; col: number; opacity: number }[] = [];
  const reach = Math.hypot(ROWS - 1, COLS - 1);
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      // col dihitung dari tepi kanan; makin jauh dari pojok makin pudar
      const fade = 1 - Math.hypot(row, col) / reach;
      const opacity = Math.max(0, fade) * 0.45;
      if (opacity > 0.04) out.push({ row, col, opacity });
    }
  }
  return out;
})();

/** Dekorasi halus di belakang konten. Tidak menangkap sentuhan. */
export function AuthBackground() {
  return (
    <View style={[StyleSheet.absoluteFill, styles.clip]} pointerEvents="none">
      {/* Cahaya pojok kanan atas */}
      {GLOW.map((g, i) => (
        <View
          key={`g${i}`}
          style={{
            position: "absolute",
            width: g.size,
            height: g.size,
            borderRadius: g.size / 2,
            top: -g.size / 2 + 40,
            right: -g.size / 2 + 40,
            backgroundColor: withAlpha(colors.primary, GLOW_ALPHA),
          }}
        />
      ))}

      {/* Grid titik */}
      {DOTS.map((d) => (
        <View
          key={`${d.row}-${d.col}`}
          style={[
            styles.dot,
            {
              top: 28 + d.row * GAP,
              right: 20 + d.col * GAP,
              opacity: d.opacity,
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: "hidden" },
  dot: {
    position: "absolute",
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    backgroundColor: colors.primary,
  },
});
