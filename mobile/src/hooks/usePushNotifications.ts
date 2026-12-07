import { useEffect, useRef } from "react";
import { AppState, Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import { syncPushToken } from "../lib/push";

const isWeb = Platform.OS === "web";

// Di web, notifikasi native tidak tersedia. Pilih sekali di level modul
// supaya urutan hook tetap konsisten.
const useLastResponse: () =>
  | Notifications.NotificationResponse
  | null
  | undefined = isWeb ? () => null : Notifications.useLastNotificationResponse;

export function usePushNotifications(enabled: boolean) {
  const router = useRouter();
  const last = useLastResponse();
  const handled = useRef<string | null>(null);

  useEffect(() => {
    if (!enabled || isWeb) return;
    syncPushToken().catch((e) => console.warn("[push] sync gagal", e));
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
