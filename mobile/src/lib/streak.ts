import { api } from "./api";

export type StreakDay = { dayKey: string; noSpend: boolean; frozen: boolean };

export type Streak = {
  today: string;
  current: number;
  longest: number;
  freezeCount: number;
  doneToday: boolean;
  firstDay: string | null;
  days: StreakDay[];
};

type Listener = () => void;
const listeners = new Set<Listener>();

export function onStreakChanged(fn: Listener) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export const notifyStreakChanged = () => listeners.forEach((fn) => fn());

export const streakApi = {
  get: (month?: string) =>
    api<Streak>(`/me/streak${month ? `?month=${month}` : ""}`),
  noSpend: async () => {
    const res = await api<Streak>("/me/streak/no-spend", { method: "POST" });
    notifyStreakChanged();
    return res;
  },
};
