import { Platform } from "react-native";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";
import { api } from "./api";
import { deleteItem, getItem, setItem } from "./storage";

const TOKEN_KEY = "poketto.pushToken";
const ASKED_KEY = "poketto.pushAsked";

if (Platform.OS !== "web") {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
    }),
  });
}

/** Alasan token tidak berhasil dibuat (ikut ditulis ke log supaya mudah dilacak) */
export type PushResult = { token: string } | { reason: string };

const unsupported = () => Platform.OS === "web" || !Device.isDevice;

/** Android 13+ hanya mau menampilkan dialog izin kalau channel sudah dibuat. */
async function ensureChannel() {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync("default", {
    name: "Umum",
    importance: Notifications.AndroidImportance.HIGH,
  });
}

/**
 * Minta izin notifikasi. Dialog hanya ditampilkan sekali per instalasi, supaya
 * user yang menolak tidak ditanyai lagi setiap app dibuka. Kalau permintaan
 * gagal (mis. Activity belum siap), penanda tidak disimpan dan dicoba lagi
 * pada pembukaan berikutnya.
 */
export async function askNotificationPermission(): Promise<void> {
  if (unsupported()) return;
  await ensureChannel();

  const current = await Notifications.getPermissionsAsync();
  if (current.status === "granted") return;
  if (current.canAskAgain === false) return; // diblokir; hanya bisa lewat pengaturan HP
  if ((await getItem(ASKED_KEY).catch(() => null)) === "1") return;

  await Notifications.requestPermissionsAsync();
  await setItem(ASKED_KEY, "1").catch(() => {});
}

export async function registerForPush(): Promise<PushResult> {
  if (Platform.OS === "web") return { reason: "web" };
  if (!Device.isDevice) return { reason: "bukan perangkat fisik" };

  await ensureChannel();
  await askNotificationPermission();

  const perm = await Notifications.getPermissionsAsync();
  if (perm.status !== "granted") {
    return { reason: "izin notifikasi belum diberikan" };
  }

  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ??
    Constants.easConfig?.projectId;
  if (!projectId) return { reason: "EAS projectId belum diatur" };

  try {
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    return { token: data };
  } catch (e) {
    // Paling sering: "Default FirebaseApp is not initialized" artinya
    // google-services.json belum ikut ter-bundle di build ini.
    return {
      reason: `gagal mengambil token: ${e instanceof Error ? e.message : String(e)}`,
    };
  }
}

export async function syncPushToken(): Promise<void> {
  const result = await registerForPush();
  if ("reason" in result) {
    console.warn(`[push] token tidak didaftarkan: ${result.reason}`);
    return;
  }
  await api("/notifications/push-token", {
    method: "POST",
    body: {
      token: result.token,
      platform: Platform.OS === "ios" ? "ios" : "android",
      deviceName: Device.deviceName ?? undefined,
    },
  });
  await setItem(TOKEN_KEY, result.token).catch(() => {});
}

export async function unregisterPushToken(): Promise<void> {
  const token = await getItem(TOKEN_KEY).catch(() => null);
  if (!token) return;
  try {
    await api("/notifications/push-token/remove", {
      method: "POST",
      body: { token },
    });
  } finally {
    await deleteItem(TOKEN_KEY).catch(() => {});
  }
}
