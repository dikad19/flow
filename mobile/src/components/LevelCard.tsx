import { StyleSheet, Text, View } from "react-native";
import { AvatarWithBorder } from "./AvatarWithBorder";
import { useAuth } from "../lib/auth";
import { levelColor } from "../lib/levelAssets";
import type { Progress } from "../lib/progress";
import { useThemedStyles, type Colors } from "../lib/theme";

const R = 6;

export function LevelCard({ progress }: { progress: Progress }) {
  const styles = useThemedStyles(createStyles);
  const { user } = useAuth();
  const color = levelColor(progress.level);
  const isMax = progress.nextLevelExp === null;
  const pct = Math.min(100, Math.max(isMax ? 100 : 2, progress.progressPct));
  const total = progress.totalExp.toLocaleString("id-ID");

  return (
    <View style={styles.card}>
      <AvatarWithBorder
        avatarKey={user?.avatarKey}
        avatarUrl={user?.avatarUrl}
        name={user?.name ?? user?.username}
        level={progress.level}
        size={70}
        showLevel
      />

      <Text style={styles.name} numberOfLines={1}>
        {progress.levelName}
      </Text>
      <View style={[styles.chip, { backgroundColor: color + "22" }]}>
        <Text style={[styles.chipText, { color }]}>Level {progress.level}</Text>
      </View>

      <View style={styles.progress}>
        <View style={styles.track}>
          <View
            style={[styles.fill, { width: `${pct}%`, backgroundColor: color }]}
          />
        </View>
        <View style={styles.expRow}>
          <Text style={styles.expMain}>{total} EXP</Text>
          <Text style={styles.expSub}>
            {isMax
              ? "Level maksimum"
              : `Target ${progress.nextLevelExp!.toLocaleString("id-ID")} EXP`}
          </Text>
        </View>
      </View>
    </View>
  );
}

const createStyles = (c: Colors) =>
  StyleSheet.create({
    card: {
      alignItems: "center",
      paddingHorizontal: 20,
      paddingTop: 8,
      paddingBottom: 20,
      borderRadius: R,
      backgroundColor: c.paper,
    },
    name: {
      marginTop: 0,
      fontSize: 18,
      fontWeight: "500",
      color: c.ink,
    },
    chip: {
      marginTop: 6,
      paddingHorizontal: 10,
      paddingVertical: 3,
      borderRadius: R - 2,
    },
    chipText: { fontSize: 12, fontWeight: "600" },
    progress: { alignSelf: "stretch", marginTop: 18, gap: 6 },
    track: {
      height: 8,
      borderRadius: 4,
      backgroundColor: c.track,
      overflow: "hidden",
    },
    fill: { height: 8, borderRadius: 4 },
    expRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    expMain: { fontSize: 12, fontWeight: "600", color: c.ink },
    expSub: { fontSize: 11, color: c.muted },
  });
