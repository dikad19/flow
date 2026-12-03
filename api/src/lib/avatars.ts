export const AVATAR_KEYS = [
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
] as const;

export type Gender = "MALE" | "FEMALE";

// SESUAIKAN dengan gambar aslinya (harus sama dengan client)
export const AVATARS_BY_GENDER: Record<Gender, readonly string[]> = {
  MALE: ["avatar_01", "avatar_02", "avatar_03", "avatar_04", "avatar_05"],
  FEMALE: ["avatar_06", "avatar_07", "avatar_08", "avatar_09", "avatar_10"],
};

export const defaultAvatarKey = (gender?: Gender | null): string =>
  (gender ? AVATARS_BY_GENDER[gender][0] : AVATAR_KEYS[0]) ?? "avatar_01";
