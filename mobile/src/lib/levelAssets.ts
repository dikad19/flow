import type { ImageSourcePropType } from "react-native";

// Warna tema tiap level (dipakai chip level, bar EXP, dan badge)
export const LEVEL_COLORS: Record<number, string> = {
  1: "#9ca3af",
  2: "#22c55e",
  3: "#06b6d4",
  4: "#3b82f6",
  5: "#8b5cf6",
  6: "#ec4899",
  7: "#f97316",
  8: "#ef4444",
  9: "#f59e0b",
};

export const levelColor = (level: number) =>
  LEVEL_COLORS[Math.min(9, Math.max(1, level))];

export const BADGE_IMAGES: Record<number, ImageSourcePropType> = {
  1: require("../../assets/badges/level-1.png"),
  2: require("../../assets/badges/level-2.png"),
  3: require("../../assets/badges/level-3.png"),
  4: require("../../assets/badges/level-4.png"),
  5: require("../../assets/badges/level-5.png"),
  6: require("../../assets/badges/level-6.png"),
  7: require("../../assets/badges/level-7.png"),
  8: require("../../assets/badges/level-8.png"),
  9: require("../../assets/badges/level-9.png"),
};
