import { StyleSheet, Text, View } from "react-native";
import type { Quest, QuestState } from "../lib/progress";
import { colors, withAlpha } from "../lib/theme";
const R = 6;
export const formatRp = (n: number) =>
  "Rp" + Math.round(n).toLocaleString("id-ID");

export const TYPE_LABEL = {
  DAILY: "Harian",
  WEEKLY: "Mingguan",
  MONTHLY: "Bulanan",
} as const;

const SETTLE_NOTE = {
  DAILY: "Status sementara. EXP dihitung setelah tengah malam.",
  WEEKLY: "Status sementara. EXP dihitung saat minggu berakhir (Senin 00:00).",
  MONTHLY: "Status sementara. EXP dihitung saat pergantian bulan.",
} as const;

function message(q: Quest): string {
  if (q.kind === "LOG") {
    if (q.state === "DONE")
      return q.type === "WEEKLY"
        ? "Target minggu ini sudah tercapai. EXP masuk saat minggu berakhir."
        : "Mantap, target hari ini tercapai. EXP masuk setelah tengah malam.";
    if (q.state === "MISSED")
      return "Hari tercatat minggu ini tidak akan cukup lagi. Coba lagi minggu depan.";
    return q.type === "WEEKLY"
      ? `Tercatat ${q.progress} dari ${q.goal} hari. Sisa ${q.daysLeft} hari minggu ini.`
      : `Tinggal ${q.goal - q.progress} transaksi lagi.`;
  }

  const daily = q.type === "DAILY";
  const base = daily ? "kemarin" : "bulan lalu";

  switch (q.state) {
    case "NO_BASELINE":
      return daily
        ? "Kemarin belum ada catatan, jadi belum ada pembanding. Catat transaksi harianmu mulai sekarang."
        : `Catatan bulan lalu kurang dari ${q.requiredDays} hari, jadi belum ada pembanding bulan ini.`;
    case "NEEDS_LOG":
      return daily
        ? `Catat transaksi hari ini supaya quest terhitung. Usahakan pengeluaran di bawah ${formatRp(q.target ?? 0)}.`
        : `Hari tercatat bulan ini tidak akan mencapai ${q.requiredDays} hari, jadi EXP bulan ini tidak bisa didapat. Bulan depan coba lagi.`;
    case "ON_TRACK":
      return `Bagus! Masih di bawah ${base}. Sisa ruang ${formatRp((q.target ?? 0) - q.spent)}.`;
    default:
      return `Pengeluaran sudah menyamai atau melebihi ${base}. ${daily ? "Besok coba lagi." : "Tahan sisa bulan ini supaya tidak bertambah."}`;
  }
}
const SOLID = {
  color: "#FFFFFF",
  bg: colors.primary,
  border: colors.primary,
  bar: colors.primary,
};
const OUTLINE = {
  color: colors.primary,
  bg: "transparent",
  border: withAlpha(colors.primary, 0.35),
  bar: colors.primary,
};
const DANGER = {
  color: colors.error,
  bg: withAlpha(colors.error, 0.08),
  border: "transparent",
  bar: colors.error,
};
const MUTED = {
  color: colors.muted,
  bg: colors.paper,
  border: colors.line,
  bar: colors.muted,
};

export const STATE_STYLE: Record<
  QuestState,
  { color: string; bg: string; border: string; bar: string; label: string }
> = {
  DONE: { ...SOLID, label: "Tercapai" },
  ON_TRACK: { ...OUTLINE, label: "Sedang hemat" },
  IN_PROGRESS: { ...OUTLINE, label: "Berjalan" },
  OVER: { ...DANGER, label: "Melebihi" },
  NEEDS_LOG: { ...MUTED, label: "Perlu dicatat" },
  NO_BASELINE: { ...MUTED, label: "Belum ada pembanding" },
  MISSED: { ...MUTED, label: "Terlewat" },
};

export function QuestCard({ quest }: { quest: Quest }) {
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

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.title}>{quest.title}</Text>
          <Text style={styles.sub}>
            {TYPE_LABEL[quest.type]} · {quest.subtitle}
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
                  {quest.type === "WEEKLY" ? "hari" : "transaksi"}
                </Text>
              </>
            ) : (
              <>
                <Text style={styles.barStrong}>{formatRp(quest.spent)}</Text>
                <Text style={styles.barSoft}>
                  batas {formatRp(quest.target!)}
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
        <Text style={[styles.badgeText, { color: st.color }]}>{st.label}</Text>
      </View>

      <Text style={styles.message}>{message(quest)}</Text>

      {quest.type === "MONTHLY" && quest.loggedDays !== undefined && (
        <Text style={styles.sub}>
          Hari tercatat: {quest.loggedDays}/{quest.requiredDays} · sisa{" "}
          {quest.daysLeft} hari
        </Text>
      )}

      <Text style={styles.note}>{SETTLE_NOTE[quest.type]}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 14,
    gap: 10,
    borderRadius: R,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  head: { flexDirection: "row", alignItems: "center", gap: 12 },
  title: { fontSize: 15, fontWeight: "600", color: colors.ink },
  sub: { fontSize: 12, color: colors.muted },
  expChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: R - 2,
    backgroundColor: colors.primarySoft,
  },
  expText: { fontSize: 11, fontWeight: "600", color: colors.primary },

  barLabels: { flexDirection: "row", justifyContent: "space-between" },
  barStrong: { fontSize: 13, fontWeight: "600", color: colors.ink },
  barSoft: { fontSize: 12, color: colors.muted },
  track: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.track,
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

  message: { fontSize: 13, lineHeight: 19, color: colors.ink },
  note: { fontSize: 11, color: colors.placeholder },
});
