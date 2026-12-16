import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  Platform,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { Avatar } from "../../../components/Avatar";
import { Card, ScreenHeader } from "../../../components/SpaceUI";
import { AVATAR_KEYS } from "../../../lib/avatars";
import { api } from "../../../lib/api";
import { useLayout } from "../../../lib/layout";
import {
  radius,
  space,
  useColors,
  useThemedStyles,
  type Colors,
} from "../../../lib/theme";

type Hit = {
  id: string;
  username: string;
  name: string | null;
  avatarKey: string | null;
  level: number;
};

const webNoOutline = Platform.select({
  web: { outlineStyle: "none" } as object,
});

export default function SearchUsersScreen() {
  const { t } = useTranslation();
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  const { contentMax, padH } = useLayout();

  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();

  const q = query.trim().toLowerCase().replace(/^@/, "");
  const tooShort = q.length < 3;

  useEffect(() => {
    if (tooShort) {
      setHits([]);
      setError(undefined);
      setLoading(false);
      return;
    }
    let off = false;
    setLoading(true);
    const id = setTimeout(async () => {
      try {
        const r = await api<Hit[]>(`/users/search?q=${encodeURIComponent(q)}`);
        if (!off) {
          setHits(r);
          setError(undefined);
        }
      } catch (e) {
        if (!off) setError(e instanceof Error ? e.message : String(e));
      } finally {
        if (!off) setLoading(false);
      }
    }, 400);
    return () => {
      off = true;
      clearTimeout(id);
    };
  }, [q, tooShort]);

  const column = { maxWidth: contentMax, paddingHorizontal: padH };

  const emptyIcon = error
    ? "alert-circle-outline"
    : tooShort
      ? "magnify"
      : "account-outline";

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      {/* Topbar sticky, gaya sama dengan ScreenHeader di spaceui */}
      <View style={styles.sticky}>
        <View style={[styles.column, styles.stickyColumn, column]}>
          <ScreenHeader title={t("searchUsers.title", "Cari pengguna")} />

          <View style={styles.inputWrap}>
            <MaterialCommunityIcons name="magnify" size={16} color={colors.placeholder} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              underlineColorAndroid="transparent"
              placeholder={t("searchUsers.placeholder")}
              placeholderTextColor={colors.placeholder}
              autoFocus
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={21}
              selectionColor={colors.primary}
              style={styles.input}
              returnKeyType="search"
            />
            {loading ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : query.length > 0 ? (
              <Pressable
                onPress={() => setQuery("")}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Hapus"
              >
                <MaterialCommunityIcons
                  name="close-circle"
                  size={18}
                  color={colors.placeholder}
                />
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>

      <FlatList
        data={hits}
        keyExtractor={(h) => h.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={[styles.list, column]}
        renderItem={({ item }) => (
          <Card
            style={styles.row}
            onPress={() =>
              router.push({
                pathname: "/users/[userId]",
                params: { userId: item.id },
              })
            }
          >
            <Avatar
              circle
              avatarKey={item.avatarKey ?? AVATAR_KEYS[0]}
              name={item.name ?? item.username}
              size={40}
            />
            <View style={styles.rowText}>
              <Text style={styles.name} numberOfLines={1}>
                {item.name ?? item.username}
              </Text>
              <Text style={styles.handle} numberOfLines={1}>
                @{item.username}
              </Text>
            </View>
            <View style={styles.levelBadge}>
              <Text style={styles.level}>
                {t("publicProfile.level", { level: item.level })}
              </Text>
            </View>
          </Card>
        )}
        ListEmptyComponent={
          loading && !tooShort ? null : (
            <View style={styles.emptyWrap}>
              <MaterialCommunityIcons name={emptyIcon} size={36} color={colors.muted} />
              <Text style={styles.empty}>
                {error
                  ? error
                  : tooShort
                    ? t("searchUsers.hint")
                    : t("searchUsers.empty")}
              </Text>
            </View>
          )
        }
      />
    </SafeAreaView>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.surface },
    sticky: { backgroundColor: c.surface },
    column: { width: "100%", alignSelf: "center" },
    stickyColumn: { paddingVertical: 18, gap: space.md },
    inputWrap: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: 12,
      marginTop: 4,
      height: 44,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.paper,
    },
    input: {
      flex: 1,
      minWidth: 0,
      fontSize: 15,
      color: c.ink,
      paddingVertical: 0,
      paddingHorizontal: 0,
      borderWidth: 0,
      backgroundColor: "transparent",
      ...(Platform.OS === "android" ? { includeFontPadding: false } : null),
      ...webNoOutline,
    },
    list: {
      flexGrow: 1,
      gap: space.sm,
      paddingBottom: space.xl,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: space.md,
    },
    rowText: { flex: 1, minWidth: 0 },
    name: { fontSize: 15, fontWeight: "600", color: c.ink },
    handle: { marginTop: 2, fontSize: 12, color: c.muted },
    levelBadge: {
      paddingHorizontal: 10,
      paddingVertical: 2,
      borderRadius: 999,
      backgroundColor: c.paper,
      borderWidth: 1,
      borderColor: c.line,
    },
    level: { fontSize: 11, fontWeight: "600", color: c.primary },
    emptyWrap: {
      alignItems: "center",
      justifyContent: "center",
      gap: 12,
      paddingTop: 64,
      paddingHorizontal: 32,
    },
    empty: { fontSize: 13, color: c.muted, textAlign: "center" },
  });
