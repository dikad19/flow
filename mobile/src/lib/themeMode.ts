import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useSyncExternalStore } from "react";
import { Appearance, Platform, useColorScheme } from "react-native";

export type ThemeMode = "system" | "light" | "dark";

const STORAGE_KEY = "theme.mode";

function isThemeMode(value: unknown): value is ThemeMode {
  return value === "system" || value === "light" || value === "dark";
}

/* ---------- Store (state di luar React) ---------- */

let currentMode: ThemeMode = "system";
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const getSnapshot = () => currentMode;

const notifyListeners = () => listeners.forEach((listener) => listener());

/** Paksa skema native ikut pilihan user. `null` mengembalikan ke setelan sistem. */
function applyNativeScheme(mode: ThemeMode) {
  // Tidak tersedia di web dan di RN versi lama, jadi dijaga
  if (Platform.OS === "web") return;
  try {
    (Appearance as any).setColorScheme?.(mode === "system" ? null : mode);
  } catch {}
}

function setCurrentMode(mode: ThemeMode) {
  currentMode = mode;
  applyNativeScheme(mode);
  notifyListeners();
}

/* ---------- Persistensi ---------- */

/** Panggil sekali saat app start (root layout). */
export async function loadThemeMode(): Promise<ThemeMode> {
  try {
    const saved = await AsyncStorage.getItem(STORAGE_KEY);
    setCurrentMode(isThemeMode(saved) ? saved : "system");
  } catch {
    setCurrentMode("system");
  }
  return currentMode;
}

/* ---------- Hooks ---------- */

export function useThemeMode() {
  const mode = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  const setMode = useCallback(async (next: ThemeMode) => {
    setCurrentMode(next);
    try {
      await AsyncStorage.setItem(STORAGE_KEY, next);
    } catch {}
  }, []);

  return { mode, setMode };
}

/** Skema yang benar-benar dipakai: pilihan user, atau sistem kalau "system". */
export function useResolvedScheme(): "light" | "dark" {
  const systemScheme = useColorScheme();
  const { mode } = useThemeMode();

  if (mode === "system") return systemScheme === "dark" ? "dark" : "light";
  return mode;
}
