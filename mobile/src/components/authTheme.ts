import { colors, withAlpha } from "../lib/theme";

// Alias dari lib/theme supaya layar auth/onboarding/form ikut palet yang sama.
// Untuk mengubah warna brand, edit lib/theme.ts saja.
export const authColors = {
  primary: colors.primary,
  primaryPressed: colors.primaryPressed,
  primarySoft: colors.primarySoft,
  primaryFaint: withAlpha(colors.primary, 0.06),
  primaryLine: withAlpha(colors.primary, 0.14),
  primaryWash: withAlpha(colors.primary, 0.04),
  text: colors.ink,
  muted: colors.muted,
  placeholder: colors.placeholder,
  border: colors.line,
  surface: colors.surface,
  track: colors.track,
  error: colors.error,
};
