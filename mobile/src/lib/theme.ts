/**
 * Satu-satunya tempat warna brand. Ganti BRAND (dan primaryPressed) untuk mengubah seluruh app.
 * Palet lama (merah marun): BRAND "#8E2043", primaryPressed "#6F1833", ink "#2A1218",
 * muted "#7A5C64", placeholder "#A8909A", paper "#fffbfb", line "#EBD7DC".
 */
const BRAND = "#2563EB";

/** "#RRGGBB" + alpha 0-1 -> "rgba(r, g, b, a)" */
export const withAlpha = (hex: string, alpha: number) => {
  const n = parseInt(hex.replace("#", "").slice(0, 6), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
};

export const colors = {
  primary: BRAND,
  primaryLight: withAlpha(BRAND, 0.6),
  primaryPressed: "#1D4ED8",
  primarySoft: withAlpha(BRAND, 0.08),
  coin: "#F5B335",
  ink: "#0F172A",
  muted: "#64748B",
  placeholder: "#94A3B8",
  paper: "#F8FAFC",
  surface: "#FFFFFF",
  line: "#E2E8F0",
  track: "#F1F5F9",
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
