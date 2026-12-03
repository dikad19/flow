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

  return (
    <View style={styles.card}>
      <AvatarWithBorder
        avatarKey={user?.avatarKey}
        avatarUrl={user?.avatarUrl}
        name={user?.name ?? user?.username}
        level={progress.level}
        size={56}
        showLevel
      />
      <View style={styles.body}>
        <Text style={styles.level}>Level {progress.level}</Text>
        <Text style={styles.name} numberOfLines={1}>
          {progress.levelName}
        </Text>
        <View style={styles.track}>
          <View
            style={[styles.fill, { width: `${pct}%`, backgroundColor: color }]}
          />
        </View>
        <Text style={styles.exp}>
          {isMax
            ? `${progress.totalExp.toLocaleString("id-ID")} EXP · Level maksimum`
            : `${progress.totalExp.toLocaleString("id-ID")} / ${progress.nextLevelExp!.toLocaleString("id-ID")} EXP`}
        </Text>
      </View>
    </View>
  );
}

const createStyles = (c: Colors) =>
  StyleSheet.create({
    card: {
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      padding: 14,
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    body: { flex: 1, gap: 2 },
    level: { fontSize: 12, color: c.muted },
    name: { fontSize: 16, fontWeight: "600", color: c.ink },
    track: {
      height: 6,
      borderRadius: 3,
      marginTop: 8,
      backgroundColor: c.track,
      overflow: "hidden",
    },
    fill: { height: 6, borderRadius: 3 },
    exp: { marginTop: 4, fontSize: 11, color: c.muted },
  });
