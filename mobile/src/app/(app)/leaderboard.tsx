import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Avatar } from "../../components/Avatar";
import {
  ErrorState,
  Loading,
  Screen,
  ScreenHeader,
} from "../../components/SpaceUI";
import { AVATAR_KEYS } from "../../lib/avatars";
import { groupThousands } from "../../lib/format";
import { leaderboardApi, type LeaderboardRow } from "../../lib/leaderboard";
import { useSpaces } from "../../lib/SpaceContext";
import { useColors, useThemedStyles, type Colors } from "../../lib/theme";
import { useLoad } from "../../lib/useLoad";
import { router } from "expo-router";

const R = 6;
const GOLD = "#F5B301";
const SILVER = "#9AA3AF";
const BRONZE = "#C77D3A";

type Kind = "income" | "expense";
type Period = "month" | "all";

const rp = (n: number) => "Rp" + groupThousands(String(Math.round(n)));

function monthRange() {
  const now = new Date();
  return {
    from: new Date(now.getFullYear(), now.getMonth(), 1),
    to: new Date(now.getFullYear(), now.getMonth() + 1, 1),
  };
}

export default function LeaderboardScreen() {
  const { t } = useTranslation();
  const { active, loading } = useSpaces();

  if (loading || !active) {
    return (
      <Screen>
        <ScreenHeader title={t("leaderboard.title")} />
        <Loading />
      </Screen>
    );
  }
  // key: ganti space = layar baru
  return <Board key={active.id} spaceId={active.id} name={active.name} />;
}

// Tab utama: jenis (pemasukan / pengeluaran)
function Segment<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.segment} accessibilityRole="radiogroup">
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            style={({ pressed }) => [
              styles.segItem,
              selected && styles.segItemActive,
              pressed && !selected && { opacity: 0.7 },
            ]}
          >
            <Text style={[styles.segText, selected && styles.segTextActive]}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// Filter periode: teks kecil dengan garis bawah, supaya tidak terlihat
// seperti tab kedua yang bersaing dengan tab utama
function PeriodFilter<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.periodRow} accessibilityRole="radiogroup">
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            hitSlop={8}
            style={[styles.periodItem, selected && styles.periodItemActive]}
          >
            <Text
              style={[styles.periodText, selected && styles.periodTextActive]}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const medalColor = (rank: number) =>
  rank === 1 ? GOLD : rank === 2 ? SILVER : rank === 3 ? BRONZE : undefined;

function Rank({ rank }: { rank: number }) {
  const styles = useThemedStyles(makeStyles);
  const medal = medalColor(rank);
  return (
    <View style={styles.rankBox}>
      <Text style={[styles.rankText, medal && { color: medal }]}>{rank}</Text>
    </View>
  );
}

function Row({ row, kind }: { row: LeaderboardRow; kind: Kind }) {
  const { t } = useTranslation();
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  const tint = kind === "income" ? colors.primary : colors.error;
  const medal = medalColor(row.rank);
  return (
    <View style={styles.row}>
      <Rank rank={row.rank} />
      <View>
        <Pressable
          onPress={() =>
            router.push({
              pathname: "/users/[userId]",
              params: { userId: row.userId },
            })
          }
          accessibilityRole="button"
          accessibilityLabel={row.name}
          style={({ pressed }) => pressed && { opacity: 0.85 }}
        >
          <Avatar
            circle
            avatarKey={row.avatarKey ?? AVATAR_KEYS[0]}
            name={row.name}
            size={36}
          />
        </Pressable>

        {medal ? (
          <View style={[styles.medal, { backgroundColor: medal }]}>
            <MaterialCommunityIcons name="trophy" size={10} color="#FFFFFF" />
          </View>
        ) : null}
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <Text
          style={[styles.name, row.isMe && { color: colors.primary }]}
          numberOfLines={1}
        >
          {row.name}
          {row.isMe ? ` ${t("leaderboard.you")}` : ""}
        </Text>
        <View style={styles.track}>
          <View
            style={[
              styles.fill,
              { width: `${row.percent}%`, backgroundColor: tint },
            ]}
          />
        </View>
        <Text style={styles.sub}>
          {t("leaderboard.rowSub", { count: row.count, percent: row.percent })}
        </Text>
      </View>
      <Text style={[styles.amount, { color: tint }]}>{rp(row.amount)}</Text>
    </View>
  );
}

function Board({ spaceId, name }: { spaceId: string; name: string }) {
  const { t } = useTranslation();
  const styles = useThemedStyles(makeStyles);
  const [kind, setKind] = useState<Kind>("income");
  const [period, setPeriod] = useState<Period>("month");

  // Dua periode diambil sekaligus, jadi pindah tab tidak perlu memuat ulang
  const data = useLoad(async () => {
    const [month, all] = await Promise.all([
      leaderboardApi.get(spaceId, monthRange()),
      leaderboardApi.get(spaceId),
    ]);
    return { month, all };
  });

  if (data.loading) {
    return (
      <Screen>
        <ScreenHeader title={t("leaderboard.title")} />
        <Loading />
      </Screen>
    );
  }
  if (!data.data) {
    return (
      <Screen>
        <ScreenHeader title={t("leaderboard.title")} />
        <ErrorState
          message={data.error?.message ?? t("common.loadError")}
          onRetry={data.retry}
        />
      </Screen>
    );
  }

  const rows = data.data[period][kind];
  const hasData = rows.some((r) => r.amount > 0);

  return (
    <Screen refreshing={data.refreshing} onRefresh={data.refresh}>
      <ScreenHeader
        title={t("leaderboard.title")}
        subtitle={t("leaderboard.subtitle", {
          name,
          interpolation: { escapeValue: false },
        })}
      />

      <Segment<Kind>
        value={kind}
        onChange={setKind}
        options={[
          { value: "income", label: t("leaderboard.income") },
          { value: "expense", label: t("leaderboard.expense") },
        ]}
      />
      <PeriodFilter<Period>
        value={period}
        onChange={setPeriod}
        options={[
          { value: "month", label: t("leaderboard.thisMonth") },
          { value: "all", label: t("leaderboard.allTime") },
        ]}
      />

      {hasData ? (
        <View style={styles.list}>
          {rows.map((r) => (
            <Row key={r.userId} row={r} kind={kind} />
          ))}
        </View>
      ) : (
        <Text style={styles.empty}>{t("leaderboard.empty")}</Text>
      )}

      <Text style={styles.note}>{t("leaderboard.note")}</Text>
    </Screen>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    segment: {
      flexDirection: "row",
      gap: 2,
      padding: 4,
      borderRadius: R,
      borderWidth: 1.5,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    segItem: {
      flex: 1,
      minHeight: 32,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: R - 2,
    },
    segItemActive: { backgroundColor: c.primary },
    segText: { fontSize: 12, fontWeight: "500", color: c.muted },
    segTextActive: { color: "#FFFFFF", fontWeight: "600" },

    periodRow: { flexDirection: "row", gap: 16 },
    periodItem: {
      paddingVertical: 4,
      borderBottomWidth: 2,
      borderBottomColor: "transparent",
    },
    periodItemActive: { borderBottomColor: c.primary },
    periodText: { fontSize: 13, fontWeight: "500", color: c.muted },
    periodTextActive: { color: c.ink, fontWeight: "600" },

    list: { gap: 8 },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingVertical: 12,
      paddingHorizontal: 12,
      borderRadius: R,
      backgroundColor: c.surface,
    },
    medal: {
      position: "absolute",
      top: -4,
      right: -4,
      width: 18,
      height: 18,
      borderRadius: 9,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1.5,
      borderColor: c.surface,
    },
    rankBox: { width: 24, alignItems: "center" },
    rankText: { fontSize: 14, fontWeight: "700", color: c.muted },
    name: { fontSize: 14, fontWeight: "600", color: c.ink },
    sub: { fontSize: 11, color: c.muted },
    amount: { fontSize: 14, fontWeight: "700" },
    track: {
      height: 6,
      borderRadius: 3,
      overflow: "hidden",
      backgroundColor: c.track,
    },
    fill: { height: 6, borderRadius: 3 },

    empty: { fontSize: 13, color: c.muted, textAlign: "center", padding: 24 },
    note: { fontSize: 12, lineHeight: 17, color: c.muted },
  });
