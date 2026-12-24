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
] as const;

export type Gender = "MALE" | "FEMALE";

// SESUAIKAN dengan gambar aslinya (harus sama dengan client)
export const AVATARS_BY_GENDER: Record<Gender, readonly string[]> = {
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

export const defaultAvatarKey = (gender?: Gender | null): string =>
  (gender ? AVATARS_BY_GENDER[gender][0] : AVATAR_KEYS[0]) ?? "avatar_01";

// Avatar secret: terbuka berdasarkan level (level 3 -> secret_01, ..., level 9 -> secret_07)
export const SECRET_AVATARS = Array.from({ length: 7 }, (_, i) => ({
  key: `avatar_secret_${String(i + 1).padStart(2, "0")}`,
  level: i + 3,
})) as readonly { key: string; level: number }[];

export const SECRET_AVATAR_KEYS = SECRET_AVATARS.map((a) => a.key) as [
  string,
  ...string[],
];

export const secretAvatarLevel = (key: string): number | null =>
  SECRET_AVATARS.find((a) => a.key === key)?.level ?? null;

export const isSecretAvatar = (key: string) => secretAvatarLevel(key) !== null;
