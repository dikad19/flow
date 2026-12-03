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
};

export const AVATAR_KEYS: string[] = Object.keys(AVATAR_SOURCES);

// SESUAIKAN dengan gambar aslinya (harus sama dengan backend)
export const AVATARS_BY_GENDER: Record<Gender, string[]> = {
  MALE: ["avatar_01", "avatar_02", "avatar_03", "avatar_04", "avatar_05"],
  FEMALE: ["avatar_06", "avatar_07", "avatar_08", "avatar_09", "avatar_10"],
};

export const defaultAvatarFor = (gender: Gender | null | undefined): string =>
  gender ? AVATARS_BY_GENDER[gender][0] : AVATAR_KEYS[0];
