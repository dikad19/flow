import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import {
  authenticateBiometric,
  BiometricInfo,
  getBiometricInfo,
  isBiometricEnabled,
  LOCK_SUPPORTED,
  setBiometricEnabled,
} from "../../../components/AppLock";
import { AuthTabs } from "../../../components/AuthTabs";
import { Avatar } from "../../../components/Avatar";
import { Pulse } from "../../../components/Pulse";
import { SettingsRow, SettingsSection } from "../../../components/SettingsList";
import { confirmAction, Screen, SpaceEmoji } from "../../../components/SpaceUI";
import { AVATAR_KEYS } from "../../../lib/avatars";
import { useAuth } from "../../../lib/auth";
import { notificationsApi } from "../../../lib/notifications";
import { useSpaces } from "../../../lib/SpaceContext";
import { ShareProfileSheet } from "../../../components/ShareProfileSheet";
import { ROLE_LABEL, TYPE_LABEL } from "../../../lib/spaces";
import {
  space,
  useColors,
  useThemedStyles,
  withAlpha,
  type Colors,
} from "../../../lib/theme";
import { useThemeMode, type ThemeMode } from "../../../lib/themeMode";
import { useLoad } from "../../../lib/useLoad";
import { setLanguage } from "../../../i18n";
import { HeroHeader } from "../../../components/HeroCard";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { usePrivacy } from "../../../lib/privacy";
import { useProgress } from "../../../lib/progress";

const R = 6;
type Lang = "en" | "id";
const LANGS: { key: Lang; label: string }[] = [
  { key: "en", label: "EN" },
  { key: "id", label: "ID" },
];
// Label tema diambil dari i18n: account.theme.<key>
const THEME_MODES: {
  key: ThemeMode;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
}[] = [
  { key: "light", icon: "weather-sunny" },
  { key: "dark", icon: "weather-night" },
];

function useBiometricSetting() {
  const [info, setInfo] = useState<BiometricInfo>();
  const [enabled, setEnabled] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let off = false;
      (async () => {
        const i = await getBiometricInfo();
        const on = await isBiometricEnabled();
        if (!off) {
          setInfo(i);
          setEnabled(on);
        }
      })();
      return () => {
        off = true;
      };
    }, []),
  );

  const toggle = async (on: boolean) => {
    if (!info?.available) return;
    if (on) {
      // aktifkan hanya kalau verifikasi biometrik berhasil
      if (await authenticateBiometric(info.label)) {
        await setBiometricEnabled(true);
        setEnabled(true);
      }
    } else {
      await setBiometricEnabled(false);
      setEnabled(false);
    }
  };

  return { info, enabled, toggle };
}

function ProfileStat({ value, label }: { value: number; label: string }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.pStat}>
      <Text style={styles.pStatValue}>{value}</Text>
      <Text style={styles.pStatLabel}>{label}</Text>
    </View>
  );
}

function SpaceSkeleton() {
  const styles = useThemedStyles(makeStyles);
  return (
    <Pulse>
      {[0, 1].map((i) => (
        <View key={i} style={styles.skelRow}>
          <View style={styles.skelAvatar} />
          <View style={styles.skelTexts}>
            <View style={[styles.skelBar, { width: "50%" }]} />
            <View style={[styles.skelBar, { width: "70%", height: 10 }]} />
          </View>
        </View>
      ))}
    </Pulse>
  );
}

const TOGGLE_W = 36;
const TOGGLE_H = 28;
const TOGGLE_PAD = 2;

function ThemeToggle({
  value,
  onChange,
}: {
  value: ThemeMode;
  onChange: (m: ThemeMode) => void;
}) {
  const { t } = useTranslation();
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  const index = Math.max(
    0,
    THEME_MODES.findIndex((m) => m.key === value),
  );
  const x = useSharedValue(index * TOGGLE_W);

  useEffect(() => {
    x.value = withTiming(index * TOGGLE_W, {
      duration: 220,
      easing: Easing.inOut(Easing.quad),
    });
  }, [index, x]);

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }],
  }));

  return (
    <View style={styles.themeSwitch} accessibilityRole="radiogroup">
      <Animated.View style={[styles.themeThumb, thumbStyle]} />
      {THEME_MODES.map((m) => {
        const selected = m.key === value;
        return (
          <Pressable
            key={m.key}
            onPress={() => onChange(m.key)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={t(`account.theme.${m.key}`)}
            style={styles.themeBtn}
          >
            <MaterialCommunityIcons
              name={m.icon}
              size={16}
              color={selected ? colors.onPrimary : colors.muted}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

export default function AccountScreen() {
  const { t, i18n } = useTranslation();
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  const theme = useThemeMode();
  const { user, logout } = useAuth();
  const { spaces, active, setActiveId, loading, error, reload } = useSpaces();
  const notifs = useLoad(() => notificationsApi.unreadCount().catch(() => 0));
  const [shareOpen, setShareOpen] = useState(false);
  const { data: progress } = useProgress();
  const rawUnread = notifs.data as
    | number
    | { count: number }
    | null
    | undefined;
  const unread =
    typeof rawUnread === "number" ? rawUnread : (rawUnread?.count ?? 0);
  const bio = useBiometricSetting();

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );
  const privacy = usePrivacy();
  const displayName = user?.name ?? user?.username ?? "";
  const lang: Lang = i18n.language?.startsWith("id") ? "id" : "en";

  const roleLabel = (role: keyof typeof ROLE_LABEL) =>
    t(`spaces.roles.${role}`, { defaultValue: ROLE_LABEL[role] });
  const typeLabel = (type: keyof typeof TYPE_LABEL) =>
    t(`spaces.types.${type}`, { defaultValue: TYPE_LABEL[type] });

  async function onLogout() {
    const ok = await confirmAction(
      t("account.logoutConfirmTitle"),
      t("account.logoutConfirmBody"),
      t("account.logout"),
    );
    if (ok) await logout();
  }

  async function onChangePin() {
    const ok = await confirmAction(
      t("account.changePinConfirmTitle"),
      t("account.changePinConfirmBody"),
      t("account.changePinConfirmCta"),
    );
    if (ok) router.push("/onboarding/reset-pin");
  }

  return (
    <Screen
      edges={[]}
      padH={15}
      refreshing={notifs.refreshing}
      onRefresh={() => {
        reload();
        return notifs.refresh();
      }}
      header={
        <HeroHeader>
          <Text style={styles.screenTitle} accessibilityRole="header">
            {t("account.title")}
          </Text>

          {/* Avatar, nama, handle */}
          <View style={styles.hero}>
            <Pressable
              onPress={() => router.push("/profile/edit")}
              accessibilityRole="button"
              accessibilityLabel={t("account.editProfile")}
              style={({ pressed }) => pressed && { opacity: 0.85 }}
            >
              <View style={styles.avatarRing}>
                <View style={styles.avatarClip}>
                  <View style={styles.avatarZoom}>
                    <Avatar
                      circle
                      avatarKey={user?.avatarKey ?? AVATAR_KEYS[0]}
                      name={displayName}
                      size={88}
                    />
                  </View>
                </View>
              </View>
              <View style={styles.editBadge}>
                <MaterialCommunityIcons
                  name="pencil"
                  size={12}
                  color={colors.onPrimary}
                />
              </View>
            </Pressable>
            <Text style={styles.name} numberOfLines={1}>
              {displayName}
            </Text>
            <Text style={styles.handle} numberOfLines={1}>
              @{user?.username}
            </Text>
            {active ? (
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: "/spaces/[spaceId]",
                    params: { spaceId: active.id },
                  })
                }
                accessibilityRole="button"
                hitSlop={8}
                style={({ pressed }) => [
                  styles.spacePill,
                  pressed && { opacity: 0.7 },
                ]}
              >
                <MaterialCommunityIcons
                  name="wallet-outline"
                  size={14}
                  color={colors.primary}
                />
                <Text style={styles.spacePillText} numberOfLines={1}>
                  {active.name} - {roleLabel(active.role)}
                </Text>
              </Pressable>
            ) : null}
          </View>

          {active ? (
            <Pressable
              onPress={() =>
                router.push({
                  pathname: "/spaces/[spaceId]",
                  params: { spaceId: active.id },
                })
              }
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.dark,
                pressed && { opacity: 0.9 },
              ]}
            >
              <View style={styles.darkIcon}>
                <MaterialCommunityIcons
                  name="wallet-outline"
                  size={18}
                  color={colors.onPrimary}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.darkTitle} numberOfLines={1}>
                  {active.name}
                </Text>
                <Text style={styles.darkSub} numberOfLines={1}>
                  {t("account.activeSpaceRole", {
                    role: roleLabel(active.role),
                  })}
                </Text>
              </View>
              <MaterialCommunityIcons
                name="chevron-right"
                size={16}
                color={withAlpha(colors.onPrimary, 0.7)}
              />
            </Pressable>
          ) : null}
        </HeroHeader>
      }
    >
      {unread > 0 ? (
        <Pressable
          onPress={() => router.push("/notifications")}
          accessibilityRole="button"
          style={({ pressed }) => [styles.banner, pressed && { opacity: 0.85 }]}
        >
          <View style={styles.bannerIcon}>
            <MaterialCommunityIcons
              name="bell-outline"
              size={20}
              color={colors.primary}
            />
          </View>
          <View style={styles.bannerText}>
            <Text style={styles.bannerTitle}>
              {t("notifications.unread", { total: unread })}
            </Text>
            <Text style={styles.bannerHint}>
              {t("account.pendingInvitesHint")}
            </Text>
          </View>
          <MaterialCommunityIcons
            name="chevron-right"
            size={18}
            color={colors.placeholder}
          />
        </Pressable>
      ) : null}

      <SettingsSection title={t("account.mySpaces")}>
        <SettingsRow
          icon="share-variant-outline"
          title="Share profile"
          onPress={() => setShareOpen(true)}
        />
        <SettingsRow
          icon="layers-outline"
          title={t("account.manageSpaces")}
          subtitle={error && spaces.length === 0 ? error : undefined}
          value={loading ? "…" : String(spaces.length)}
          onPress={
            error && spaces.length === 0 ? reload : () => router.push("/spaces")
          }
        />
        <SettingsRow
          icon="account-search-outline"
          title={t("searchUsers.title")}
          onPress={() => router.push("/users/search")}
        />
        <SettingsRow
          icon="plus-circle-outline"
          title={t("account.createSpace")}
          onPress={() => router.push("/spaces/new")}
        />
        <SettingsRow
          icon="bell-outline"
          title={t("notifications.title")}
          badge={unread}
          onPress={() => router.push("/notifications")}
        />
      </SettingsSection>

      <SettingsSection title={t("account.security")}>
        <SettingsRow
          icon="key-outline"
          title={t("account.changePassword")}
          onPress={() => router.push("/profile/password")}
        />
        {LOCK_SUPPORTED ? (
          user?.hasPin ? (
            <>
              <SettingsRow
                icon="dialpad"
                title={t("account.changePin")}
                onPress={onChangePin}
              />
              <SettingsRow
                icon="lock-open-outline"
                title={t("account.disablePin")}
                onPress={() => router.push("/pin/disable")}
              />
              {bio.info?.available ? (
                <SettingsRow
                  icon={
                    String(bio.info.icon).includes("finger")
                      ? "fingerprint"
                      : "face-recognition"
                  }
                  title={t("account.biometricUnlock", {
                    label: bio.info.label,
                    interpolation: { escapeValue: false },
                  })}
                  right={
                    <Switch
                      value={bio.enabled}
                      onValueChange={bio.toggle}
                      trackColor={{ false: colors.line, true: colors.primary }}
                      thumbColor="#FFFFFF"
                      ios_backgroundColor={colors.line}
                      {...{ activeThumbColor: "#FFFFFF" }}
                    />
                  }
                />
              ) : null}
            </>
          ) : (
            <SettingsRow
              icon="lock-outline"
              title={t("account.enablePin")}
              subtitle={t("account.enablePinHint")}
              onPress={() => router.push("/pin/setup")}
            />
          )
        ) : null}
      </SettingsSection>

      <SettingsSection title={t("account.preferences")}>
        {active ? (
          <SettingsRow
            icon="tag-multiple-outline"
            title={t("categories.title", { defaultValue: "Kategori" })}
            subtitle={active.name}
            onPress={() => router.push("/categories")}
          />
        ) : null}
        <SettingsRow
          icon="translate"
          title={t("account.language")}
          right={
            <View style={styles.langTabs}>
              <AuthTabs
                compact
                tabs={LANGS}
                value={lang}
                onChange={(code) => setLanguage(code)}
              />
            </View>
          }
        />
        <SettingsRow
          icon="eye-off-outline"
          title={t("account.hideBalances")}
          subtitle={t("account.hideBalancesHint")}
          right={
            <Switch
              value={privacy.hidden}
              onValueChange={privacy.toggle}
              trackColor={{ false: colors.line, true: colors.primary }}
              thumbColor="#FFFFFF"
              ios_backgroundColor={colors.line}
              {...{ activeThumbColor: "#FFFFFF" }}
            />
          }
        />
        <SettingsRow
          icon="theme-light-dark"
          title={t("account.appearance")}
          right={<ThemeToggle value={theme.mode} onChange={theme.setMode} />}
        />
      </SettingsSection>

      <SettingsSection title={t("account.about")}>
        <SettingsRow
          icon="file-document-outline"
          title={t("account.terms")}
          onPress={() => router.push("/terms")}
        />
        <SettingsRow
          icon="shield-check-outline"
          title={t("account.privacy")}
          onPress={() => router.push("/privacy")}
        />
      </SettingsSection>

      <SettingsSection>
        <SettingsRow
          icon="logout"
          title={t("account.logout")}
          danger
          onPress={onLogout}
        />
      </SettingsSection>

      <Pressable
        onPress={() => router.push("/profile/delete")}
        accessibilityRole="button"
        hitSlop={8}
        style={styles.deleteLink}
      >
        <Text style={styles.deleteText}>{t("account.deleteAccount")}</Text>
      </Pressable>
      <ShareProfileSheet
        visible={shareOpen}
        onClose={() => setShareOpen(false)}
        username={user?.username ?? ""}
        displayName={displayName}
        avatarKey={user?.avatarKey ?? AVATAR_KEYS[0]}
      />
    </Screen>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    deleteLink: { alignSelf: "center", paddingVertical: 8, marginBottom: 20 },
    deleteText: { fontSize: 12, color: c.error },
    screenTitle: {
      fontSize: 16,
      lineHeight: 28,
      fontWeight: "500",
      letterSpacing: -0.3,
      color: c.ink,
    },
    themeSwitch: {
      flexDirection: "row",
      padding: TOGGLE_PAD,
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    avatarRing: {
      borderRadius: 999,
      borderWidth: 2,
      borderColor: c.primary,
    },
    avatarClip: {
      width: 88,
      height: 88,
      borderRadius: 44,
      overflow: "hidden",
    },
    avatarZoom: { transform: [{ scale: 1.01 }] },
    themeThumb: {
      position: "absolute",
      top: TOGGLE_PAD,
      left: TOGGLE_PAD,
      width: TOGGLE_W,
      height: TOGGLE_H,
      borderRadius: R - 2,
      backgroundColor: c.primary,
    },
    themeBtn: {
      width: TOGGLE_W,
      height: TOGGLE_H,
      alignItems: "center",
      justifyContent: "center",
    },
    hero: { alignItems: "center", gap: 4, paddingTop: 8 },
    editBadge: {
      position: "absolute",
      right: 0,
      bottom: 0,
      width: 26,
      height: 26,
      borderRadius: 13,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.primary,
      borderWidth: 2,
      borderColor: c.paper,
    },
    statsCard: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 14,
      marginTop: space.sm,
      borderRadius: R,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.line,
    },
    spaceMeta: { flexDirection: "row", alignItems: "center", gap: 6 },
    countChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: R - 2,
      backgroundColor: c.track,
    },
    countChipText: { fontSize: 11, fontWeight: "600", color: c.muted },
    themeBtnActive: { backgroundColor: c.primary },
    name: {
      marginTop: 8,
      fontSize: 20,
      fontWeight: "600",
      letterSpacing: -0.3,
      color: c.ink,
    },
    handle: { fontSize: 13, color: c.muted, maxWidth: "100%" },
    spacePill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      maxWidth: "100%",
      marginTop: 8,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    spacePillText: {
      flexShrink: 1,
      fontSize: 12,
      fontWeight: "500",
      color: c.ink,
    },
    statLine: {
      width: StyleSheet.hairlineWidth,
      alignSelf: "stretch",
      backgroundColor: c.line,
    },
    useChip: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: R - 2,
      backgroundColor: c.track,
    },
    pStat: { flex: 1, alignItems: "center", gap: 2 },
    pStatValue: { fontSize: 18, fontWeight: "700", color: c.ink },
    pStatLabel: { fontSize: 12, color: c.muted },

    dark: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      padding: 10,
      borderRadius: R,
      backgroundColor: c.primary,
    },
    darkIcon: {
      width: 36,
      height: 36,
      borderRadius: R - 2,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: withAlpha(c.onPrimary, 0.14),
    },
    darkTitle: { fontSize: 14, fontWeight: "600", color: c.onPrimary },
    darkSub: { marginTop: 1, fontSize: 12, color: withAlpha(c.onPrimary, 0.7) },

    banner: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      padding: 12,
      borderRadius: R,
      borderWidth: 1,
      borderColor: withAlpha(c.primary, 0.2),
      backgroundColor: c.primarySoft,
    },
    bannerIcon: {
      width: 32,
      height: 32,
      borderRadius: R - 2,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.surface,
    },
    bannerText: { flex: 1 },
    bannerTitle: { fontSize: 14, fontWeight: "600", color: c.ink },
    bannerHint: { marginTop: 2, fontSize: 12, color: c.muted },

    activeChip: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: R - 2,
      backgroundColor: c.primarySoft,
    },
    activeChipText: { fontSize: 11, fontWeight: "600", color: c.primary },

    useChipText: { fontSize: 11, fontWeight: "600", color: c.ink },

    langTabs: { width: 104 },
    themeTabs: { width: 190 },

    skelRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 14,
      paddingVertical: 12,
    },
    skelAvatar: {
      width: 32,
      height: 32,
      borderRadius: R - 2,
      backgroundColor: c.track,
    },
    skelTexts: { flex: 1, gap: 8 },
    skelBar: { height: 12, borderRadius: 4, backgroundColor: c.track },
  });
