import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { api } from "./api";
import { useTranslation } from "react-i18next";

export type BadgeInfo = {
  level: number;
  minExp: number;
  name: string;
  emoji: string;
  earned: boolean;
};

export type Progress = {
  totalExp: number;
  level: number;
  levelName: string;
  nextLevelExp: number | null; // null = level maksimum
  progressPct: number;
  badges: BadgeInfo[];
};

export type QuestState =
  | "NO_BASELINE"
  | "NEEDS_LOG"
  | "ON_TRACK"
  | "OVER"
  | "IN_PROGRESS"
  | "DONE"
  | "MISSED";

export type QuestId =
  | "DAILY_SAVE"
  | "DAILY_LOG_1"
  | "DAILY_LOG_3"
  | "WEEKLY_LOG"
  | "MONTHLY_SAVE";

export type Quest = {
  id: QuestId;
  type: "DAILY" | "WEEKLY" | "MONTHLY";
  kind: "SAVE" | "LOG";
  title: string;
  subtitle: string;
  exp: number;
  state: QuestState;
  periodKey: string;
  resolvesOn: string;
  spent: number;
  target: number | null;
  progress: number;
  goal: number;
  loggedDays?: number;
  requiredDays?: number;
  daysLeft?: number;
};

export type Quests = Quest[];

export type ExpEvent = {
  id: string;
  source:
    | "DAILY_QUEST"
    | "MONTHLY_QUEST"
    | "DAILY_LOG_1"
    | "DAILY_LOG_3"
    | "WEEKLY_LOG";
  periodKey: string;
  exp: number;
  currentSpend: number;
  previousSpend: number;
  count: number;
  createdAt: string;
};

function useApiData<T>(path: string) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      setData(await api<T>(path));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("common.loadError"));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, lang]);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  return { data, loading, error, reload };
}

export const useProgress = () => useApiData<Progress>("/me/progress");
export const useQuests = () => useApiData<Quests>("/me/quests");
export const useExpHistory = (limit = 30) =>
  useApiData<ExpEvent[]>(`/me/exp-history?limit=${limit}`);
