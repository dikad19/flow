import { useMemo } from "react";
import { useResolvedScheme } from "./themeMode";

export const withAlpha = (hex: string, alpha: number) => {
  const value = parseInt(hex.replace("#", "").slice(0, 6), 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

export const fontSize = {
  input: 12,
  label: 11,
};

export type Colors = {
  primary: string;
  primaryLight: string;
  primaryPressed: string;
  primarySoft: string;
  onPrimary: string;
  accent: string;
  accentPressed: string;
  accentSoft: string;
  onAccent: string;
  coin: string;
  ink: string;
  muted: string;
  placeholder: string;
  paper: string;
  surface: string;
  line: string;
  track: string;
  backdrop: string;
  positive: string;
  warning: string;
  error: string;
  errorBg: string;
  errorLine: string;
};

const LIGHT_PRIMARY = "#0F183D";
const LIGHT_ACCENT = "#E0186C";
const light: Colors = {
  primary: LIGHT_PRIMARY,
  primaryLight: withAlpha(LIGHT_PRIMARY, 0.6),
  primaryPressed: "#1B2C4B",
  primarySoft: withAlpha(LIGHT_PRIMARY, 0.08),
  onPrimary: "#FFFFFF",
  accent: LIGHT_ACCENT,
  accentPressed: "#BE125A",
  accentSoft: withAlpha(LIGHT_ACCENT, 0.1),
  onAccent: "#FFFFFF",
  coin: "#F5B335",
  ink: "#202B3E",
  muted: "#64748B",
  placeholder: "#94A3B8",
  paper: "#F5F7FB",
  surface: "#FFFFFF",
  line: "#E2E8F0",
  track: "#EDF1F7",
  backdrop: "rgba(15, 23, 42, 0.55)",
  positive: "#067647",
  warning: "#B54708",
  error: "#DC2626",
  errorBg: "#FEF2F2",
  errorLine: "#FCA5A5",
};

const DARK_PRIMARY = "#8FAAE0";
const DARK_ACCENT = "#FF5CA2";
const dark: Colors = {
  primary: DARK_PRIMARY,
  primaryLight: withAlpha(DARK_PRIMARY, 0.6),
  primaryPressed: "#7893CC",
  primarySoft: withAlpha(DARK_PRIMARY, 0.16),
  onPrimary: "#0B1220",
  accent: DARK_ACCENT,
  accentPressed: "#E84A8E",
  accentSoft: withAlpha(DARK_ACCENT, 0.18),
  onAccent: "#0B1220",
  coin: "#F5B335",
  ink: "#E6EBF5",
  muted: "#94A3B8",
  placeholder: "#64748B",
  paper: "#0B1220",
  surface: "#131C2E",
  line: "#243049",
  track: "#1B2740",
  backdrop: "rgba(0, 0, 0, 0.6)",
  positive: "#34D399",
  warning: "#FB923C",
  error: "#F87171",
  errorBg: "#2A1517",
  errorLine: "#7F2D2D",
};

export function useColors(): Colors {
  return useResolvedScheme() === "dark" ? dark : light;
}

export function useThemedStyles<T>(factory: (c: Colors) => T): T {
  const c = useColors();
  return useMemo(() => factory(c), [c, factory]);
}

export const radius = { field: 14, button: 14, logo: 12 };
export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 };

/** @deprecated Selalu light. Untuk file yang belum dikonversi, pakai `useColors()`. */
export const colors = light;
