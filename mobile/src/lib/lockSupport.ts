import { Platform } from "react-native";

/** PIN & biometrik hanya untuk app native. expo-secure-store tidak tersedia di web. */
export const LOCK_SUPPORTED = Platform.OS !== "web";
