import { Image, StyleSheet, Text, View } from "react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { LevelCard } from "../../components/LevelCard";
import { QuestCard, formatRp } from "../../components/QuestCard";
import {
  ErrorState,
  Loading,
  Screen,
  ScreenHeader,
  SectionTitle,
} from "../../components/SpaceUI";
import { BADGE_IMAGES, levelColor } from "../../lib/levelAssets";
import {
  space,
  useColors,
  useThemedStyles,
  type Colors,
} from "../../lib/theme";
import {
  useExpHistory,
  useProgress,
  useQuests,
  type BadgeInfo,
  type ExpEvent,
} from "../../lib/progress";

const R = 6;

function fmtDate(key: string, lang: string, long = false) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(
    lang === "id" ? "id-ID" : "en-US",
    long
      ? { month: "long", year: "numeric", timeZone: "UTC" }
      : { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" },
  );
}

function periodLabel(e: ExpEvent, t: TFunction, lang: string) {
  const isMonth = e.source === "MONTHLY_QUEST";
  // periodKey bulanan formatnya "YYYY-MM", tambahkan "-01" agar bisa diparse
  const date = fmtDate(
    isMonth ? `${e.periodKey}-01` : e.periodKey,
    lang,
    isMonth,
  );
  return t(`progress.history.${e.source}`, { date });
}

function eventDetail(e: ExpEvent, t: TFunction) {
  if (e.source === "WEEKLY_LOG")
    return t("progress.detail.days", { count: e.count });
  if (e.source === "DAILY_LOG_1" || e.source === "DAILY_LOG_3")
    return t("progress.detail.tx", { count: e.count });
  return t("progress.detail.saved", {
    current: formatRp(e.currentSpend),
    previous: formatRp(e.previousSpend),
  });
}

function BadgeCell({ badge }: { badge: BadgeInfo }) {
  const { t } = useTranslation();
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const color = levelColor(badge.level);
  const image = BADGE_IMAGES[badge.level];

  return (
    <View style={styles.badgeCell}>
      <View
        style={[
          styles.badgeCard,
          badge.earned && { backgroundColor: color + "14" },
        ]}
      >
        <View
          style={[
            styles.badgeIcon,
            { backgroundColor: badge.earned ? color + "26" : colors.surface },
          ]}
        >
          {image ? (
            <Image
              source={image}
              style={{
                width: 40,
                height: 40,
                opacity: badge.earned ? 1 : 0.25,
              }}
              resizeMode="contain"
            />
          ) : (
            <Text style={{ fontSize: 26, opacity: badge.earned ? 1 : 0.25 }}>
              {badge.emoji}
            </Text>
          )}
        </View>

        <Text
          style={[
            styles.badgeName,
            !badge.earned && { color: colors.placeholder },
          ]}
          numberOfLines={2}
        >
          {badge.name}
        </Text>

        <Text
          style={[
            styles.badgeMeta,
            badge.earned && { color, fontWeight: "600" },
          ]}
        >
          {badge.earned
            ? t("progress.level", { level: badge.level })
            : `${badge.minExp.toLocaleString("id-ID")} EXP`}
        </Text>
      </View>
    </View>
  );
}

export default function ProgressScreen() {
  const { t, i18n } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const progress = useProgress();
  const quests = useQuests();
  const history = useExpHistory(30);
  const [refreshing, setRefreshing] = useState(false);

  async function onRefresh() {
    setRefreshing(true);
    await Promise.all([progress.reload(), quests.reload(), history.reload()]);
    setRefreshing(false);
  }

  if (progress.loading && !progress.data) {
    return (
      <Screen padH={15}>
        <ScreenHeader title={t("progress.title")} />
        <Loading />
      </Screen>
    );
  }

  return (
    <Screen padH={15} refreshing={refreshing} onRefresh={onRefresh}>
      <ScreenHeader title={t("progress.title")} />

      {progress.error && !progress.data ? (
        <ErrorState
          message={t("progress.errorRetry", { error: progress.error })}
        />
      ) : null}

      {progress.data ? <LevelCard progress={progress.data} /> : null}

      {quests.data ? (
        <View style={styles.section}>
          <SectionTitle>{t("progress.questTitle")}</SectionTitle>
          {quests.data.map((q) => (
            <QuestCard key={q.id} quest={q} />
          ))}
        </View>
      ) : null}

      {progress.data ? (
        <View style={styles.section}>
          <SectionTitle>{t("progress.badgesTitle")}</SectionTitle>
          <Text style={styles.badgeSummary}>
            {t("progress.badgeSummary", {
              earned: progress.data.badges.filter((b) => b.earned).length,
              total: progress.data.badges.length,
            })}
          </Text>
          <View style={styles.badgeGrid}>
            {progress.data.badges.map((b) => (
              <BadgeCell key={b.level} badge={b} />
            ))}
          </View>
        </View>
      ) : null}

      <View style={styles.section}>
        <SectionTitle>{t("progress.historyTitle")}</SectionTitle>
        {history.data && history.data.length === 0 ? (
          <Text style={styles.empty}>{t("progress.emptyHistory")}</Text>
        ) : null}
        <View style={styles.list}>
          {history.data?.map((e) => (
            <View key={e.id} style={styles.histRow}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.histTitle} numberOfLines={1}>
                  {periodLabel(e, t, i18n.language)}
                </Text>
                <Text style={styles.histMeta} numberOfLines={2}>
                  {eventDetail(e, t)}
                </Text>
              </View>
              <View style={styles.expChip}>
                <Text style={styles.expText}>+{e.exp} EXP</Text>
              </View>
            </View>
          ))}
        </View>
      </View>
    </Screen>
  );
}

const createStyles = (c: Colors) =>
  StyleSheet.create({
    section: { gap: 8 },
    list: { gap: 6 },
    empty: { fontSize: 13, lineHeight: 19, color: c.muted },

    badgeSummary: { fontSize: 12, color: c.muted },
    badgeGrid: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -4 },
    badgeCell: { width: "33.333%", padding: 4 },
    badgeCard: {
      alignItems: "center",
      gap: 6,
      paddingVertical: 14,
      paddingHorizontal: 8,
      borderRadius: R,
      backgroundColor: c.paper,
    },
    badgeIcon: {
      width: 60,
      height: 60,
      borderRadius: 30,
      alignItems: "center",
      justifyContent: "center",
    },
    badgeName: {
      fontSize: 12,
      fontWeight: "600",
      textAlign: "center",
      color: c.ink,
    },
    badgeMeta: { fontSize: 11, color: c.muted },

    histRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: space.md,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: R,
      backgroundColor: c.paper,
    },
    histTitle: { fontSize: 13, fontWeight: "600", color: c.ink },
    histMeta: { fontSize: 12, color: c.muted },
    expChip: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: R - 2,
      backgroundColor: c.primarySoft,
    },
    expText: { fontSize: 11, fontWeight: "600", color: c.primary },
  });
