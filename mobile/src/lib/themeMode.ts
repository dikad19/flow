import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useSyncExternalStore } from "react";
import { Appearance, Platform } from "react-native";

export type ThemeMode = "light" | "dark";

const STORAGE_KEY = "theme.mode";

function isThemeMode(value: unknown): value is ThemeMode {
  return value === "light" || value === "dark";
}

let currentMode: ThemeMode = "light";
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const getSnapshot = () => currentMode;

const notifyListeners = () => listeners.forEach((listener) => listener());

function applyNativeScheme(mode: ThemeMode) {
  if (Platform.OS === "web") return;
  try {
    (Appearance as any).setColorScheme?.(mode);
  } catch {}
}

function setCurrentMode(mode: ThemeMode) {
  currentMode = mode;
  applyNativeScheme(mode);
  notifyListeners();
}

export async function loadThemeMode(): Promise<ThemeMode> {
  try {
    const saved = await AsyncStorage.getItem(STORAGE_KEY);
    setCurrentMode(isThemeMode(saved) ? saved : "light");
  } catch {
    setCurrentMode("light");
  }
  return currentMode;
}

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

export function useResolvedScheme(): "light" | "dark" {
  return useThemeMode().mode;
}
