import { StyleSheet, Text, View } from "react-native";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import type { Quest, QuestState } from "../lib/progress";
import {
  useColors,
  useThemedStyles,
  withAlpha,
  type Colors,
} from "../lib/theme";

export function useStateStyles() {
  const colors = useColors();
  return useMemo(() => stateStyleFor(colors), [colors]);
}

const R = 6;
export const formatRp = (n: number) =>
  "Rp" + Math.round(n).toLocaleString("id-ID");

function message(q: Quest, t: TFunction): string {
  if (q.kind === "LOG") {
    if (q.state === "DONE")
      return q.type === "WEEKLY"
        ? t("quest.msg.weeklyDone")
        : t("quest.msg.dailyDone");
    if (q.state === "MISSED") return t("quest.msg.missed");
    return q.type === "WEEKLY"
      ? t("quest.msg.weeklyProgress", {
          progress: q.progress,
          goal: q.goal,
          left: q.daysLeft,
        })
      : t("quest.msg.logLeft", { count: q.goal - q.progress });
  }

  const daily = q.type === "DAILY";
  const base = t(daily ? "quest.base.yesterday" : "quest.base.lastMonth");

  switch (q.state) {
    case "NO_BASELINE":
      return daily
        ? t("quest.msg.noBaselineDaily")
        : t("quest.msg.noBaselineMonthly", { days: q.requiredDays });
    case "NEEDS_LOG":
      return daily
        ? t("quest.msg.needsLogDaily", { target: formatRp(q.target ?? 0) })
        : t("quest.msg.needsLogMonthly", { days: q.requiredDays });
    case "ON_TRACK":
      return t("quest.msg.onTrack", {
        base,
        room: formatRp((q.target ?? 0) - q.spent),
      });
    default:
      return t("quest.msg.over", {
        base,
        hint: t(daily ? "quest.msg.overDaily" : "quest.msg.overMonthly"),
      });
  }
}

export type StateStyle = {
  color: string;
  bg: string;
  border: string;
  bar: string;
};

/** Gaya per status quest, dihitung dari palet aktif supaya ikut tema. */
export function stateStyleFor(c: Colors): Record<QuestState, StateStyle> {
  const SOLID = {
    color: c.onPrimary,
    bg: c.primary,
    border: c.primary,
    bar: c.primary,
  };
  const OUTLINE = {
    color: c.primary,
    bg: "transparent",
    border: withAlpha(c.primary, 0.35),
    bar: c.primary,
  };
  const DANGER = {
    color: c.error,
    bg: withAlpha(c.error, 0.08),
    border: "transparent",
    bar: c.error,
  };
  const MUTED = {
    color: c.muted,
    bg: c.paper,
    border: c.line,
    bar: c.muted,
  };

  return {
    DONE: SOLID,
    ON_TRACK: OUTLINE,
    IN_PROGRESS: OUTLINE,
    OVER: DANGER,
    NEEDS_LOG: MUTED,
    NO_BASELINE: MUTED,
    MISSED: MUTED,
  };
}

export function QuestCard({ quest }: { quest: Quest }) {
  const { t } = useTranslation();
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const st = stateStyleFor(colors)[quest.state];
  const isLog = quest.kind === "LOG";
  const hasBar = isLog
    ? quest.goal > 0
    : quest.target !== null && quest.target > 0;
  const ratio = isLog
    ? Math.min(1, quest.progress / Math.max(1, quest.goal))
    : hasBar
      ? Math.min(1, quest.spent / quest.target!)
      : 0;

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.title}>{quest.title}</Text>
          <Text style={styles.sub}>
            {t(`quest.type.${quest.type}`)} · {quest.subtitle}
          </Text>
        </View>
        <View style={styles.expChip}>
          <Text style={styles.expText}>+{quest.exp} EXP</Text>
        </View>
      </View>

      {hasBar && (
        <View style={{ gap: 6 }}>
          <View style={styles.barLabels}>
            {isLog ? (
              <>
                <Text style={styles.barStrong}>
                  {quest.progress}/{quest.goal}
                </Text>
                <Text style={styles.barSoft}>
                  {quest.type === "WEEKLY"
                    ? t("quest.unit.days")
                    : t("quest.unit.tx")}
                </Text>
              </>
            ) : (
              <>
                <Text style={styles.barStrong}>{formatRp(quest.spent)}</Text>
                <Text style={styles.barSoft}>
                  {t("quest.limit", { amount: formatRp(quest.target!) })}
                </Text>
              </>
            )}
          </View>
          <View style={styles.track}>
            <View
              style={[
                styles.fill,
                { width: `${ratio * 100}%`, backgroundColor: st.bar },
              ]}
            />
          </View>
        </View>
      )}

      <View
        style={[
          styles.badge,
          { backgroundColor: st.bg, borderColor: st.border },
        ]}
      >
        <Text style={[styles.badgeText, { color: st.color }]}>
          {t(`quest.state.${quest.state}`)}
        </Text>
      </View>

      <Text style={styles.message}>{message(quest, t)}</Text>

      {quest.type === "MONTHLY" && quest.loggedDays !== undefined && (
        <Text style={styles.sub}>
          {t("quest.loggedDays", {
            logged: quest.loggedDays,
            required: quest.requiredDays,
            left: quest.daysLeft,
          })}
        </Text>
      )}

      <Text style={styles.note}>{t(`quest.settle.${quest.type}`)}</Text>
    </View>
  );
}

const createStyles = (c: Colors) =>
  StyleSheet.create({
    card: {
      padding: 14,
      gap: 10,
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    head: { flexDirection: "row", alignItems: "center", gap: 12 },
    title: { fontSize: 14, fontWeight: "600", color: c.ink },
    sub: { fontSize: 12, color: c.muted },
    expChip: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: R - 2,
      backgroundColor: c.primarySoft,
    },
    expText: { fontSize: 11, fontWeight: "600", color: c.primary },

    barLabels: { flexDirection: "row", justifyContent: "space-between" },
    barStrong: { fontSize: 13, fontWeight: "600", color: c.ink },
    barSoft: { fontSize: 12, color: c.muted },
    track: {
      height: 6,
      borderRadius: 3,
      backgroundColor: c.track,
      overflow: "hidden",
    },
    fill: { height: 6, borderRadius: 3 },

    badge: {
      alignSelf: "flex-start",
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: R - 2,
      borderWidth: 1,
    },
    badgeText: { fontSize: 11, fontWeight: "600" },

    message: { fontSize: 13, lineHeight: 19, color: c.ink },
    note: { fontSize: 11, color: c.placeholder },
  });
