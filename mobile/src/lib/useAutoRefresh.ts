import { useCallback, useEffect, useRef } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "expo-router";

/**
 * Panggil `fn` secara berkala selama layar fokus dan app aktif,
 * dan sekali lagi saat app kembali dari background.
 */
export function useAutoRefresh(fn: () => void, intervalMs = 30_000) {
  const ref = useRef(fn);
  ref.current = fn;

  useFocusEffect(
    useCallback(() => {
      let timer: ReturnType<typeof setInterval> | null = null;

      const stop = () => {
        if (timer) clearInterval(timer);
        timer = null;
      };
      const start = () => {
        stop();
        timer = setInterval(() => ref.current(), intervalMs);
      };

      start();
      const sub = AppState.addEventListener("change", (state) => {
        if (state === "active") {
          ref.current(); // baru kembali: langsung segarkan
          start();
        } else {
          stop(); // di background: hentikan polling
        }
      });

      return () => {
        stop();
        sub.remove();
      };
    }, [intervalMs]),
  );
}
