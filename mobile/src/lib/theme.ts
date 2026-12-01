/**
 * Flow — Midnight Navy Theme
 * Satu-satunya tempat warna brand.
 */
const BRAND = "#263B63";

/** "#RRGGBB" + alpha 0-1 -> "rgba(r, g, b, a)" */
export const withAlpha = (hex: string, alpha: number) => {
  const n = parseInt(hex.replace("#", "").slice(0, 6), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
};

export const colors = {
  // Brand
  primary: BRAND,
  primaryLight: withAlpha(BRAND, 0.6),
  primaryPressed: "#1B2C4B",
  primarySoft: withAlpha(BRAND, 0.08),

  // Accent
  coin: "#F5B335",

  // Typography
  ink: "#202B3E",
  muted: "#64748B",
  placeholder: "#94A3B8",

  // Background & Surface
  paper: "#F5F7FB",
  surface: "#FFFFFF",
  line: "#E2E8F0",
  track: "#EDF1F7",

  // Semantic
  positive: "#067647",
  error: "#DC2626",
  errorBg: "#FEF2F2",
  errorLine: "#FCA5A5",
};

export const radius = {
  field: 14,
  button: 14,
  logo: 12,
};

export const space = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
};
