import { useMemo } from "react";
import { useResolvedScheme } from "./themeMode";

/* ---------- Helper ---------- */

/** "#RRGGBB" + alpha 0-1 -> "rgba(r, g, b, a)" */
export const withAlpha = (hex: string, alpha: number) => {
  const value = parseInt(hex.replace("#", "").slice(0, 6), 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

/* ---------- Tipe palet ---------- */

export type Colors = {
  // Brand
  primary: string;
  primaryLight: string;
  primaryPressed: string;
  primarySoft: string;
  /** Teks/ikon di atas warna primary */
  onPrimary: string;

  // Accent
  coin: string;

  // Typography
  ink: string;
  muted: string;
  placeholder: string;

  // Background & surface
  paper: string;
  surface: string;
  line: string;
  track: string;
  backdrop: string;

  // Semantic
  positive: string;
  /** Pengganti konstanta BAD di HeroCard */
  warning: string;
  error: string;
  errorBg: string;
  errorLine: string;
};

/* ---------- Light ---------- */

const LIGHT_PRIMARY = "#263B63";

const light: Colors = {
  // Brand
  primary: LIGHT_PRIMARY,
  primaryLight: withAlpha(LIGHT_PRIMARY, 0.6),
  primaryPressed: "#1B2C4B",
  primarySoft: withAlpha(LIGHT_PRIMARY, 0.08),
  onPrimary: "#FFFFFF",

  // Accent
  coin: "#F5B335",

  // Typography
  ink: "#202B3E",
  muted: "#64748B",
  placeholder: "#94A3B8",

  // Background & surface
  paper: "#F5F7FB",
  surface: "#FFFFFF",
  line: "#E2E8F0",
  track: "#EDF1F7",
  backdrop: "rgba(15, 23, 42, 0.55)",

  // Semantic
  positive: "#067647",
  warning: "#B54708",
  error: "#DC2626",
  errorBg: "#FEF2F2",
  errorLine: "#FCA5A5",
};

/* ---------- Dark ---------- */

const DARK_PRIMARY = "#8FAAE0";

const dark: Colors = {
  // Brand
  primary: DARK_PRIMARY,
  primaryLight: withAlpha(DARK_PRIMARY, 0.6),
  primaryPressed: "#7893CC",
  primarySoft: withAlpha(DARK_PRIMARY, 0.16),
  onPrimary: "#0B1220",

  // Accent
  coin: "#F5B335",

  // Typography
  ink: "#E6EBF5",
  muted: "#94A3B8",
  placeholder: "#64748B",

  // Background & surface
  paper: "#0B1220",
  surface: "#131C2E",
  line: "#243049",
  track: "#1B2740",
  backdrop: "rgba(0, 0, 0, 0.6)",

  // Semantic
  positive: "#34D399",
  warning: "#FB923C",
  error: "#F87171",
  errorBg: "#2A1517",
  errorLine: "#7F2D2D",
};

/* ---------- Hooks ---------- */

export function useColors(): Colors {
  return useResolvedScheme() === "dark" ? dark : light;
}

/**
 * Bikin StyleSheet yang ikut tema.
 * `factory` harus didefinisikan di level module supaya useMemo stabil.
 */
export function useThemedStyles<T>(factory: (c: Colors) => T): T {
  const c = useColors();
  return useMemo(() => factory(c), [c, factory]);
}

/* ---------- Konstanta layout ---------- */

export const radius = { field: 14, button: 14, logo: 12 };
export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 };

/** @deprecated Selalu light. Untuk file yang belum dikonversi, pakai `useColors()`. */
export const colors = light;
