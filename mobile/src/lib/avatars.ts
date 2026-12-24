import type { ImageSourcePropType } from "react-native";

export type Gender = "MALE" | "FEMALE";

export const AVATAR_SOURCES: Record<string, ImageSourcePropType> = {
  avatar_01: require("../../assets/avatars/avatar_01.png"),
  avatar_02: require("../../assets/avatars/avatar_02.png"),
  avatar_03: require("../../assets/avatars/avatar_03.png"),
  avatar_04: require("../../assets/avatars/avatar_04.png"),
  avatar_05: require("../../assets/avatars/avatar_05.png"),
  avatar_06: require("../../assets/avatars/avatar_06.png"),
  avatar_07: require("../../assets/avatars/avatar_07.png"),
  avatar_08: require("../../assets/avatars/avatar_08.png"),
  avatar_09: require("../../assets/avatars/avatar_09.png"),
  avatar_10: require("../../assets/avatars/avatar_10.png"),
  avatar_11: require("../../assets/avatars/avatar_11.png"),
  avatar_12: require("../../assets/avatars/avatar_12.png"),
  avatar_13: require("../../assets/avatars/avatar_13.png"),
  avatar_14: require("../../assets/avatars/avatar_14.png"),
  avatar_15: require("../../assets/avatars/avatar_15.png"),
  avatar_16: require("../../assets/avatars/avatar_16.png"),
  avatar_17: require("../../assets/avatars/avatar_17.png"),
  avatar_18: require("../../assets/avatars/avatar_18.png"),
  avatar_19: require("../../assets/avatars/avatar_19.png"),
  avatar_20: require("../../assets/avatars/avatar_20.png"),
  avatar_secret_01: require("../../assets/avatars/avatar_secret_01.png"),
  avatar_secret_02: require("../../assets/avatars/avatar_secret_02.png"),
  avatar_secret_03: require("../../assets/avatars/avatar_secret_03.png"),
  avatar_secret_04: require("../../assets/avatars/avatar_secret_04.png"),
  avatar_secret_05: require("../../assets/avatars/avatar_secret_05.png"),
  avatar_secret_06: require("../../assets/avatars/avatar_secret_06.png"),
  avatar_secret_07: require("../../assets/avatars/avatar_secret_07.png"),
};

export const AVATAR_KEYS: string[] = Object.keys(AVATAR_SOURCES).filter(
  (k) => !k.startsWith("avatar_secret_"),
);

export const SECRET_AVATARS = Array.from({ length: 7 }, (_, i) => ({
  key: `avatar_secret_${String(i + 1).padStart(2, "0")}`,
  level: i + 3,
}));

export const secretUnlockLevel = (key: string): number | null =>
  SECRET_AVATARS.find((a) => a.key === key)?.level ?? null;

export const isSecretAvatar = (key: string) => secretUnlockLevel(key) !== null;

export const AVATARS_BY_GENDER: Record<Gender, string[]> = {
  MALE: [
    "avatar_01",
    "avatar_02",
    "avatar_03",
    "avatar_04",
    "avatar_05",
    "avatar_06",
    "avatar_07",
    "avatar_08",
    "avatar_09",
    "avatar_10",
    "avatar_11",
    "avatar_12",
    "avatar_13",
    "avatar_14",
    "avatar_15",
    "avatar_16",
    "avatar_17",
    "avatar_18",
    "avatar_19",
    "avatar_20",
  ],
  FEMALE: [
    "avatar_01",
    "avatar_02",
    "avatar_03",
    "avatar_04",
    "avatar_05",
    "avatar_06",
    "avatar_07",
    "avatar_08",
    "avatar_09",
    "avatar_10",
    "avatar_11",
    "avatar_12",
    "avatar_13",
    "avatar_14",
    "avatar_15",
    "avatar_16",
    "avatar_17",
    "avatar_18",
    "avatar_19",
    "avatar_20",
  ],
};

export const defaultAvatarFor = (gender: Gender | null | undefined): string =>
  gender ? AVATARS_BY_GENDER[gender][0] : AVATAR_KEYS[0];
