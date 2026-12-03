import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { BADGE_IMAGES, levelColor } from "../lib/levelAssets";
import {
  space,
  useColors,
  useThemedStyles,
  withAlpha,
  type Colors,
} from "../lib/theme";
import type { Progress, Quest, Quests } from "../lib/progress";
import { useStateStyles, TYPE_LABEL, formatRp } from "./QuestCard";

// Sama dengan /wallets/new
const R = 6;

const MAX_VISIBLE = 3;
const SETTLED = new Set(["DONE", "OVER", "NO_BASELINE", "MISSED"]);

// Quest yang masih bisa dikerjakan tampil dulu, sisanya mengisi kekosongan
function pickQuests(all: Quest[]) {
  const active = all.filter((q) => !SETTLED.has(q.state));
  const rest = all.filter((q) => SETTLED.has(q.state));
  return [...active, ...rest].slice(0, MAX_VISIBLE);
}

/* ---------- Satu quest = satu kartu ---------- */
function QuestRow({ quest }: { quest: Quest }) {
  const s = useThemedStyles(createStyles);
  const STATE_STYLE = useStateStyles();
  const st = STATE_STYLE[quest.state];
  const isLog = quest.kind === "LOG";
  const hasBar = isLog
    ? quest.goal > 0
    : quest.target !== null && quest.target > 0;
  const ratio = isLog
    ? Math.min(1, quest.progress / Math.max(1, quest.goal))
    : hasBar
      ? Math.min(1, quest.spent / quest.target!)
      : 0;
  const detail = isLog
    ? `${quest.progress}/${quest.goal}`
    : hasBar
      ? `${formatRp(quest.spent)} dari ${formatRp(quest.target!)}`
      : null;

  return (
    <View style={s.questCard}>
      <View style={s.questTop}>
        <Text style={s.questTitle} numberOfLines={1}>
          {quest.title}
        </Text>
        <View style={s.expChip}>
          <Text style={s.expText}>+{quest.exp} EXP</Text>
        </View>
      </View>

      {hasBar ? (
        <View style={s.track}>
          <View
            style={[
              s.fill,
              { width: `${ratio * 100}%`, backgroundColor: st.color },
            ]}
          />
        </View>
      ) : null}

      <View style={s.questBottom}>
        <Text style={s.questMeta} numberOfLines={1}>
          {TYPE_LABEL[quest.type]}
          {detail ? ` · ${detail}` : ""}
        </Text>
        <Text style={[s.questState, { color: st.color }]}>{st.label}</Text>
      </View>
    </View>
  );
}

export function QuestWidget({
  progress,
  quests,
  onPress,
}: {
  progress: Progress | null;
  quests: Quests | null;
  onPress: () => void;
}) {
  // Hook harus dipanggil sebelum early return
  const c = useColors();
  const s = useThemedStyles(createStyles);

  if (!progress && !quests) return null;

  const color = levelColor(progress?.level ?? 1);
  const image = progress ? BADGE_IMAGES[progress.level] : undefined;
  const pct = Math.max(0, Math.min(100, progress?.progressPct ?? 0));

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Buka progres dan quest"
      style={({ pressed }) => [s.card, pressed && { opacity: 0.85 }]}
    >
      {progress ? (
        <View style={s.levelRow}>
          <View style={[s.badge, { backgroundColor: withAlpha(color, 0.14) }]}>
            {image ? (
              <Image source={image} style={s.badgeImg} resizeMode="contain" />
            ) : (
              <Ionicons name="ribbon" size={24} color={color} />
            )}
          </View>

          <View style={s.levelBody}>
            <View style={s.levelTop}>
              <Text style={s.levelName} numberOfLines={1}>
                {progress.levelName}
              </Text>
              <View
                style={[
                  s.levelPill,
                  { backgroundColor: withAlpha(color, 0.14) },
                ]}
              >
                <Text style={[s.levelPillText, { color }]}>
                  Lv {progress.level}
                </Text>
              </View>
            </View>

            <View style={s.track}>
              <View
                style={[s.fill, { width: `${pct}%`, backgroundColor: color }]}
              />
            </View>

            <View style={s.levelMetaRow}>
              <Text style={s.levelMeta}>
                <Text style={s.levelMetaStrong}>
                  {progress.totalExp.toLocaleString("id-ID")}
                </Text>{" "}
                EXP
              </Text>
              <Text style={s.levelMeta}>
                {progress.nextLevelExp !== null
                  ? `${progress.nextLevelExp.toLocaleString("id-ID")} berikutnya`
                  : "Level maksimum"}
              </Text>
            </View>
          </View>

          <Ionicons name="chevron-forward" size={16} color={c.placeholder} />
        </View>
      ) : null}

      {quests && quests.length > 0 ? (
        <View style={s.questList}>
          {pickQuests(quests).map((q) => (
            <QuestRow key={q.id} quest={q} />
          ))}
        </View>
      ) : null}
    </Pressable>
  );
}

/** Didefinisikan di level module supaya useThemedStyles (useMemo) stabil. */
const createStyles = (c: Colors) =>
  StyleSheet.create({
    card: {
      padding: space.md - 2,
      gap: space.sm + 4,
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },

    levelRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      marginBottom: 6,
    },
    badge: {
      width: 48,
      height: 48,
      borderRadius: 8,
      alignItems: "center",
      justifyContent: "center",
    },
    badgeImg: { width: 32, height: 32, marginBottom: 5 },
    levelBody: { flex: 1, gap: 6 },
    levelTop: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 8,
    },
    levelName: {
      flexShrink: 1,
      fontSize: 15,
      fontWeight: "700",
      color: c.ink,
    },
    levelPill: {
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: 999,
    },
    levelPillText: { fontSize: 11, fontWeight: "700" },
    levelMetaRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      gap: 8,
    },
    levelMeta: { fontSize: 11, color: c.muted },
    levelMetaStrong: { fontWeight: "600", color: c.ink },

    /* bar progres */
    track: {
      height: 6,
      borderRadius: 3,
      backgroundColor: c.track,
      overflow: "hidden",
    },
    fill: { height: 6, borderRadius: 3 },

    levelNum: { fontSize: 12, color: c.muted },

    /* daftar quest */
    questList: { gap: 8 },
    questCard: {
      padding: space.sm + 4,
      gap: 8,
      borderRadius: R,
      backgroundColor: c.paper,
    },
    questTop: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
    },
    questTitle: {
      flex: 1,
      fontSize: 13,
      fontWeight: "600",
      color: c.ink,
    },
    expChip: {
      paddingVertical: 2,
      paddingHorizontal: 6,
      borderRadius: R - 2,
      backgroundColor: c.primarySoft,
    },
    expText: { fontSize: 11, fontWeight: "600", color: c.primary },
    questBottom: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
    },
    questMeta: { flex: 1, fontSize: 11, color: c.muted },
    questState: { fontSize: 11, fontWeight: "600" },
  });
