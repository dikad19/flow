import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import { Avatar } from "../../../components/Avatar";
import { SettingsRow, SettingsSection } from "../../../components/SettingsList";
import { SpaceEmoji } from "../../../components/SpaceUI";
import { AVATAR_KEYS } from "../../../lib/avatars";
import { api, ApiError } from "../../../lib/api";
import { TYPE_LABEL } from "../../../lib/spaces";
import {
  space,
  useColors,
  useThemedStyles,
  type Colors,
} from "../../../lib/theme";

type PublicProfile = {
  id: string;
  username: string;
  name: string | null;
  avatarKey: string | null;
  bio: string | null;
  joinedAt: string;
  level: number;
  badges: { level: number }[];
  sharedSpaces: { id: string; name: string; type: keyof typeof TYPE_LABEL }[];
  isSelf: boolean;
};

type Status = "loading" | "ok" | "notfound" | "error";

export default function UserProfileScreen() {
  const { t, i18n } = useTranslation();
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const { userId } = useLocalSearchParams<{ userId: string }>();

  const [data, setData] = useState<PublicProfile | null>(null);
  const [status, setStatus] = useState<Status>("loading");

  const load = useCallback(async () => {
    setStatus("loading");
    try {
      setData(await api<PublicProfile>(`/users/${userId}`));
      setStatus("ok");
    } catch (e) {
      setStatus(
        e instanceof ApiError && e.status === 404 ? "notfound" : "error",
      );
    }
  }, [userId]);

  useEffect(() => {
    load();
  }, [load]);

  const displayName = data?.name ?? data?.username ?? "";
  const joined = data
    ? new Date(data.joinedAt).toLocaleDateString(
        i18n.language?.startsWith("id") ? "id-ID" : "en-US",
        { month: "long", year: "numeric" },
      )
    : "";

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={t("common.back", { defaultValue: "Back" })}
        >
          <Ionicons name="chevron-back" size={24} color={colors.ink} />
        </Pressable>
        <Text style={styles.topTitle}>{t("publicProfile.title")}</Text>
        <View style={{ width: 24 }} />
      </View>

      {status === "loading" ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : status !== "ok" || !data ? (
        <View style={styles.center}>
          <Ionicons
            name={
              status === "notfound" ? "person-outline" : "cloud-offline-outline"
            }
            size={36}
            color={colors.placeholder}
          />
          <Text style={styles.emptyTitle}>
            {status === "notfound"
              ? t("publicProfile.notFound")
              : t("publicProfile.loadFailed")}
          </Text>
          {status === "error" ? (
            <Pressable onPress={load} accessibilityRole="button">
              <Text style={styles.link}>{t("publicProfile.retry")}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: insets.bottom + 24 },
          ]}
        >
          <View style={styles.hero}>
            <Avatar
              circle
              avatarKey={data.avatarKey ?? AVATAR_KEYS[0]}
              name={displayName}
              size={96}
            />
            <Text style={styles.name} numberOfLines={1}>
              {displayName}
            </Text>
            <Text style={styles.handle} numberOfLines={1}>
              @{data.username}
            </Text>
            <View style={styles.levelChip}>
              <Ionicons
                name="ribbon-outline"
                size={13}
                color={colors.primary}
              />
              <Text style={styles.levelText}>
                {t("publicProfile.level", { level: data.level })}
              </Text>
            </View>
            {data.bio ? <Text style={styles.bio}>{data.bio}</Text> : null}
            <Text style={styles.joined}>
              {t("publicProfile.joined", { date: joined })}
            </Text>
          </View>

          {data.isSelf ? (
            <Pressable
              onPress={() => router.push("/profile/edit")}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.editBtn,
                pressed && { opacity: 0.85 },
              ]}
            >
              <Text style={styles.editText}>
                {t("publicProfile.editProfile")}
              </Text>
            </Pressable>
          ) : null}

          {data.badges.length > 0 ? (
            <View style={styles.badgesBlock}>
              <Text style={styles.sectionTitle}>
                {t("publicProfile.badges")}
              </Text>
              <View style={styles.badgesRow}>
                {data.badges.map((b) => (
                  <View key={b.level} style={styles.badge}>
                    <Ionicons
                      name="medal-outline"
                      size={14}
                      color={colors.primary}
                    />
                    <Text style={styles.badgeText}>Lv {b.level}</Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          {data.sharedSpaces.length > 0 ? (
            <SettingsSection title={t("publicProfile.sharedSpaces")}>
              {data.sharedSpaces.map((s) => (
                <SettingsRow
                  key={s.id}
                  leading={<SpaceEmoji type={s.type} size={32} />}
                  title={s.name}
                  subtitle={t(`spaces.types.${s.type}`, {
                    defaultValue: TYPE_LABEL[s.type],
                  })}
                  onPress={() =>
                    router.push({
                      pathname: "/spaces/[spaceId]",
                      params: { spaceId: s.id },
                    })
                  }
                />
              ))}
            </SettingsSection>
          ) : null}
        </ScrollView>
      )}
    </View>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: c.paper },
    topBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 15,
      paddingVertical: 10,
    },
    topTitle: { fontSize: 16, fontWeight: "500", color: c.ink },
    center: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
    },
    emptyTitle: { fontSize: 14, color: c.muted },
    link: { fontSize: 13, fontWeight: "600", color: c.primary },
    content: { paddingHorizontal: 15, gap: space.md },
    hero: { alignItems: "center", gap: 4, paddingTop: 8 },
    name: { marginTop: 8, fontSize: 20, fontWeight: "600", color: c.ink },
    handle: { fontSize: 13, color: c.muted },
    levelChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      marginTop: 8,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 6,
      backgroundColor: c.primarySoft,
    },
    levelText: { fontSize: 12, fontWeight: "600", color: c.primary },
    bio: {
      marginTop: 10,
      fontSize: 13,
      lineHeight: 19,
      color: c.ink,
      textAlign: "center",
    },
    joined: { marginTop: 8, fontSize: 12, color: c.muted },
    editBtn: {
      alignSelf: "center",
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    editText: { fontSize: 13, fontWeight: "600", color: c.ink },
    badgesBlock: { gap: 6 },
    sectionTitle: {
      marginLeft: 6,
      fontSize: 11,
      fontWeight: "500",
      color: c.muted,
    },
    badgesRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    badge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 6,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.line,
    },
    badgeText: { fontSize: 12, fontWeight: "600", color: c.ink },
  });
