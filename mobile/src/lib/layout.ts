import { useWindowDimensions } from "react-native";

export const BREAKPOINTS = {
  tablet: 600,
  desktop: 1024,
} as const;

/** Lebar maksimum kolom konten per ukuran layar */
export const CONTENT_MAX = {
  phone: 560,
  tablet: 720,
  desktop: 840,
} as const;

export function useLayout() {
  const { width, height } = useWindowDimensions();
  const isTablet = width >= BREAKPOINTS.tablet;
  const isDesktop = width >= BREAKPOINTS.desktop;

  const contentMax = isDesktop
    ? CONTENT_MAX.desktop
    : isTablet
      ? CONTENT_MAX.tablet
      : CONTENT_MAX.phone;

  // Padding samping ikut melebar di tablet
  const padH = isTablet ? 15 : 15;

  return { width, height, isTablet, isDesktop, contentMax, padH };
}
