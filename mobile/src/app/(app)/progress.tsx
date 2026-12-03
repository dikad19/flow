import { Image, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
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
import { useState } from "react";
// Sama dengan layar lain
const R = 6;
const BULAN = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

function periodLabel(e: ExpEvent) {
  const [y, m, d] = e.periodKey.split("-");
  const tgl = `${+d} ${BULAN[+m - 1]?.slice(0, 3)} ${y}`;
  switch (e.source) {
    case "MONTHLY_QUEST":
      return `Quest bulanan · ${BULAN[+m - 1]} ${y}`;
    case "WEEKLY_LOG":
      return `Konsisten seminggu · mulai ${tgl}`;
    case "DAILY_LOG_1":
      return `Catat transaksi · ${tgl}`;
    case "DAILY_LOG_3":
      return `Rajin mencatat · ${tgl}`;
    default:
      return `Quest harian · ${tgl}`;
  }
}

function eventDetail(e: ExpEvent) {
  if (e.source === "WEEKLY_LOG") return `${e.count} hari tercatat`;
  if (e.source === "DAILY_LOG_1" || e.source === "DAILY_LOG_3")
    return `${e.count} transaksi tercatat`;
  return `${formatRp(e.currentSpend)} lebih hemat dari ${formatRp(e.previousSpend)}`;
}
function BadgeCell({ badge }: { badge: BadgeInfo }) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const color = levelColor(badge.level);
  const image = BADGE_IMAGES[badge.level];

  return (
    <View style={styles.badgeCell}>
      <View
        style={[
          styles.badgeBox,
          badge.earned && { borderColor: color, backgroundColor: color + "14" },
        ]}
      >
        {image ? (
          <Image
            source={image}
            style={{
              width: 44,
              height: 44,
              marginBottom: 8,
              opacity: badge.earned ? 1 : 0.25,
            }}
            resizeMode="contain"
          />
        ) : (
          <Text style={{ fontSize: 28, opacity: badge.earned ? 1 : 0.25 }}>
            {badge.emoji}
          </Text>
        )}
        {!badge.earned && (
          <View style={styles.lock}>
            <Ionicons name="lock-closed" size={10} color={colors.surface} />
          </View>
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
      <Text style={styles.badgeMeta}>
        {badge.earned
          ? `Level ${badge.level}`
          : `${badge.minExp.toLocaleString("id-ID")} EXP`}
      </Text>
    </View>
  );
}

export default function ProgressScreen() {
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
        <ScreenHeader title="Pencapaian" />
        <Loading />
      </Screen>
    );
  }

  return (
    <Screen padH={15} refreshing={refreshing} onRefresh={onRefresh}>
      <ScreenHeader title="Pencapaian" />

      {progress.error && !progress.data ? (
        <ErrorState
          message={`${progress.error}. Tarik ke bawah untuk coba lagi.`}
        />
      ) : null}

      {progress.data ? <LevelCard progress={progress.data} /> : null}

      {quests.data ? (
        <View style={styles.section}>
          <SectionTitle>Quest</SectionTitle>
          {quests.data.map((q) => (
            <QuestCard key={q.id} quest={q} />
          ))}
        </View>
      ) : null}

      {progress.data ? (
        <View style={styles.section}>
          <SectionTitle>Koleksi badge</SectionTitle>
          <View style={styles.badgeGrid}>
            {progress.data.badges.map((b) => (
              <BadgeCell key={b.level} badge={b} />
            ))}
          </View>
        </View>
      ) : null}

      <View style={styles.section}>
        <SectionTitle>Riwayat EXP</SectionTitle>
        {history.data && history.data.length === 0 ? (
          <Text style={styles.empty}>
            Belum ada EXP. Catat transaksi dan hemat dari kemarin, EXP muncul
            setelah tengah malam.
          </Text>
        ) : null}
        <View style={styles.list}>
          {history.data?.map((e) => (
            <View key={e.id} style={styles.histRow}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.histTitle} numberOfLines={1}>
                  {periodLabel(e)}
                </Text>
                <Text style={styles.histMeta} numberOfLines={2}>
                  {eventDetail(e)}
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

    badgeGrid: { flexDirection: "row", flexWrap: "wrap", rowGap: 16 },
    badgeCell: { width: "33.333%", alignItems: "center", gap: 4 },
    badgeBox: {
      width: 64,
      height: 64,
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.paper,
      alignItems: "center",
      justifyContent: "center",
    },
    lock: {
      position: "absolute",
      right: -4,
      bottom: -4,
      width: 18,
      height: 18,
      borderRadius: R - 2,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.muted,
      borderWidth: 2,
      borderColor: c.surface,
    },
    badgeName: {
      marginTop: 2,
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
