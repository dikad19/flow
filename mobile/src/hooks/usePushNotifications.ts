import { useEffect, useRef } from "react";
import { AppState, Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import { syncPushToken } from "../lib/push";

const isWeb = Platform.OS === "web";
const RESYNC_MIN_GAP_MS = 60_000;

// Di web, notifikasi native tidak tersedia. Pilih sekali di level modul
// supaya urutan hook tetap konsisten.
const useLastResponse: () =>
  | Notifications.NotificationResponse
  | null
  | undefined = isWeb ? () => null : Notifications.useLastNotificationResponse;

/**
 * Panggil SEKALI saja, di root layout. Memanggilnya di dua tempat membuat
 * pendaftaran token berjalan ganda dan ketukan notifikasi membuka layar dua kali.
 */
export function usePushNotifications(enabled: boolean) {
  const router = useRouter();
  const last = useLastResponse();
  const handled = useRef<string | null>(null);
  const lastSync = useRef(0);

  // Daftarkan token saat login, dan ulangi setiap app kembali aktif
  // (mis. user baru saja mengaktifkan izin dari pengaturan HP).
  useEffect(() => {
    if (!enabled || isWeb) return;

    const sync = () => {
      const now = Date.now();
      if (now - lastSync.current < RESYNC_MIN_GAP_MS) return;
      lastSync.current = now;
      syncPushToken().catch((e) => console.warn("[push] sync gagal", e));
    };

    sync();
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") sync();
    });
    return () => sub.remove();
  }, [enabled]);

  useEffect(() => {
    if (!enabled || !last) return;
    const id = last.notification.request.identifier;
    if (handled.current === id) return;
    handled.current = id;

    const url = last.notification.request.content.data?.url;
    if (typeof url === "string" && url.startsWith("/")) {
      router.push(url as any);
    }
  }, [enabled, last, router]);

  useEffect(() => {
    if (!enabled || isWeb) return;
    const reset = () => Notifications.setBadgeCountAsync(0).catch(() => {});
    reset();
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") reset();
    });
    return () => sub.remove();
  }, [enabled]);
}
