import { Platform } from "react-native";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";
import { api } from "./api";
import { deleteItem, getItem, setItem } from "./storage";

const TOKEN_KEY = "poketto.pushToken";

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

export async function askNotificationPermission(): Promise<void> {
  if (Platform.OS === "web" || !Device.isDevice) return;
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "Umum",
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  const { status } = await Notifications.getPermissionsAsync();
  if (status === "undetermined") {
    await Notifications.requestPermissionsAsync();
  }
}

export async function registerForPush(): Promise<string | null> {
  if (Platform.OS === "web" || !Device.isDevice) return null;

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "Umum",
      importance: Notifications.AndroidImportance.HIGH,
    });
  }

  const current = await Notifications.getPermissionsAsync();
  let status = current.status;
  if (status === "undetermined") {
    status = (await Notifications.requestPermissionsAsync()).status;
  }
  if (status !== "granted") return null;

  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ??
    Constants.easConfig?.projectId;
  if (!projectId) {
    console.warn(
      "[push] EAS projectId belum diatur. Jalankan `eas init` agar push token bisa dibuat.",
    );
    return null;
  }

  const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
  return data;
}

export async function syncPushToken(): Promise<void> {
  const token = await registerForPush();
  if (!token) return;
  await api("/notifications/push-token", {
    method: "POST",
    body: {
      token,
      platform: Platform.OS === "ios" ? "ios" : "android",
      deviceName: Device.deviceName ?? undefined,
    },
  });
  await setItem(TOKEN_KEY, token).catch(() => {});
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
