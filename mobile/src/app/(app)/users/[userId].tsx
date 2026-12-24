import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import { Avatar } from "../../../components/Avatar";
import { AvatarFrame } from "../../../components/AvatarFrame";
import { LevelPill } from "../../../components/FinanceUI";
import { SettingsRow, SettingsSection } from "../../../components/SettingsList";
import {
  ErrorState,
  Loading,
  Screen,
  ScreenHeader,
  SectionTitle,
  SpaceEmoji,
} from "../../../components/SpaceUI";
import { AVATAR_KEYS } from "../../../lib/avatars";
import { api, ApiError } from "../../../lib/api";
import { TYPE_LABEL } from "../../../lib/spaces";
import { useColors, useThemedStyles, type Colors } from "../../../lib/theme";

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

  if (status === "loading") {
    return (
      <Screen padH={15}>
        <ScreenHeader title={t("publicProfile.title")} />
        <Loading />
      </Screen>
    );
  }

  if (status !== "ok" || !data) {
    return (
      <Screen padH={15}>
        <ScreenHeader title={t("publicProfile.title")} />
        <ErrorState
          message={
            status === "notfound"
              ? t("publicProfile.notFound")
              : t("publicProfile.loadFailed")
          }
          onRetry={status === "notfound" ? undefined : load}
        />
      </Screen>
    );
  }

  const displayName = data.name ?? data.username;
  const joined = new Date(data.joinedAt).toLocaleDateString(
    i18n.language?.startsWith("id") ? "id-ID" : "en-US",
    { month: "long", year: "numeric" },
  );

  return (
    <Screen padH={15}>
      <ScreenHeader title={t("publicProfile.title")} />

      <View style={styles.hero}>
        <AvatarFrame size={96} bordered={false}>
          <Avatar
            circle
            avatarKey={data.avatarKey ?? AVATAR_KEYS[0]}
            name={displayName}
            size={96}
          />
        </AvatarFrame>

        <Text style={styles.name} numberOfLines={1}>
          {displayName}
        </Text>
        <Text style={styles.handle} numberOfLines={1}>
          @{data.username}
        </Text>
        <View style={styles.levelChip}>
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
          <Text style={styles.editText}>{t("publicProfile.editProfile")}</Text>
        </Pressable>
      ) : null}

      {data.badges.length > 0 ? (
        <View style={styles.section}>
          <SectionTitle>{t("publicProfile.badges")}</SectionTitle>
          <View style={styles.badgesRow}>
            {data.badges.map((b) => (
              <LevelPill key={b.level} level={b.level} />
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
    </Screen>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    section: { gap: 8 },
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
    badgesRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  });
