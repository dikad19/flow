import { api } from "./api";

export type LeaderboardRow = {
  userId: string;
  username: string;
  name: string;
  avatarKey: string | null;
  amount: number;
  count: number;
  rank: number;
  /** porsi dari total semua anggota, 0-100 */
  percent: number;
  isMe: boolean;
};

export type Leaderboard = {
  income: LeaderboardRow[];
  expense: LeaderboardRow[];
};

export const leaderboardApi = {
  /** from inklusif, to eksklusif. Tanpa keduanya = semua waktu. */
  get: (spaceId: string, range?: { from: Date; to: Date }) => {
    const q = range
      ? `?from=${encodeURIComponent(range.from.toISOString())}&to=${encodeURIComponent(range.to.toISOString())}`
      : "";
    return api<Leaderboard>(`/spaces/${spaceId}/leaderboard${q}`);
  },
};
