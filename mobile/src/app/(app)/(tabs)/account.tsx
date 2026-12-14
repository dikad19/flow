import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Ionicons } from "@expo/vector-icons";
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
// ASUMSI: sesuaikan nama modul/fungsi dengan API notifikasi yang sudah ada.
// Harus mengembalikan jumlah notifikasi yang belum dibaca (number).
import { notificationsApi } from "../../../lib/notifications";
import { useSpaces } from "../../../lib/SpaceContext";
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

const R = 6;
type Lang = "en" | "id";
const LANGS: { key: Lang; label: string }[] = [
  { key: "en", label: "EN" },
  { key: "id", label: "ID" },
];
// Label tema diambil dari i18n: account.theme.<key>
const THEME_MODES: {
  key: ThemeMode;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { key: "light", icon: "sunny-outline" },
  { key: "dark", icon: "moon-outline" },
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
            <Ionicons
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
  // Gagal memuat notifikasi tidak boleh memblokir daftar space
  const notifs = useLoad(() => notificationsApi.unreadCount().catch(() => 0));
  // API bisa mengembalikan angka atau objek { count }: normalkan ke angka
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
              <Avatar
                circle
                avatarKey={user?.avatarKey ?? AVATAR_KEYS[0]}
                name={displayName}
                size={88}
              />
              <View style={styles.editBadge}>
                <Ionicons name="pencil" size={12} color={colors.onPrimary} />
              </View>
            </Pressable>
            <Text style={styles.name} numberOfLines={1}>
              {displayName}
            </Text>
            <Text style={styles.handle} numberOfLines={1}>
              @{user?.username}
            </Text>
          </View>

          {/* Statistik: kartu sama seperti di HeroSummary */}
          <View style={styles.statsCard}>
            <ProfileStat
              value={spaces.length}
              label={t("account.stats.spaces")}
            />
            <View style={styles.statLine} />
            <ProfileStat
              value={active?.memberCount ?? 0}
              label={t("account.stats.members")}
            />
            <View style={styles.statLine} />
            <ProfileStat value={unread} label={t("ui.notifications")} />
          </View>

          {/* Banner: space aktif */}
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
                <Ionicons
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
              <Ionicons
                name="chevron-forward"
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
            <Ionicons
              name="notifications-outline"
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
          <Ionicons
            name="chevron-forward"
            size={18}
            color={colors.placeholder}
          />
        </Pressable>
      ) : null}

      <SettingsSection title={t("account.mySpaces")}>
        {loading ? (
          <SpaceSkeleton />
        ) : error && spaces.length === 0 ? (
          <SettingsRow
            icon="cloud-offline-outline"
            title={t("account.loadSpacesFailed")}
            subtitle={error}
            onPress={reload}
          />
        ) : spaces.length === 0 ? (
          <SettingsRow
            icon="albums-outline"
            title={t("account.noSpacesTitle")}
            subtitle={t("account.noSpacesBody")}
          />
        ) : (
          spaces.map((s) => {
            const isActive = s.id === active?.id;
            return (
              <SettingsRow
                key={s.id}
                leading={<SpaceEmoji type={s.type} size={32} />}
                title={s.name}
                subtitle={`${typeLabel(s.type)} - ${t("account.members", {
                  count: s.memberCount,
                })} - ${roleLabel(s.role)}`}
                onPress={() =>
                  router.push({
                    pathname: "/spaces/[spaceId]",
                    params: { spaceId: s.id },
                  })
                }
                right={
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    {isActive ? (
                      <View style={styles.activeChip}>
                        <Text style={styles.activeChipText}>
                          {t("account.active")}
                        </Text>
                      </View>
                    ) : (
                      <Pressable
                        onPress={() => setActiveId(s.id)}
                        hitSlop={8}
                        accessibilityRole="button"
                        accessibilityLabel={t("account.useThisSpace")}
                        style={styles.useChip}
                      >
                        <Text style={styles.useChipText}>
                          {t("account.use")}
                        </Text>
                      </Pressable>
                    )}
                    <Pressable
                      onPress={() =>
                        router.push({
                          pathname: "/spaces/[spaceId]",
                          params: { spaceId: s.id },
                        })
                      }
                      hitSlop={8}
                      accessibilityRole="button"
                      accessibilityLabel={t("account.openSpaceDetail")}
                    >
                      <Ionicons
                        name="chevron-forward"
                        size={16}
                        color={colors.placeholder}
                      />
                    </Pressable>
                  </View>
                }
              />
            );
          })
        )}
        <SettingsRow
          icon="search-outline"
          title={t("searchUsers.title")}
          onPress={() => router.push("/users/search")}
        />
        <SettingsRow
          icon="add-circle-outline"
          title={t("account.createSpace")}
          onPress={() => router.push("/spaces/new")}
        />
        <SettingsRow
          icon="notifications-outline"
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
                icon="keypad-outline"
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
                  icon={bio.info.icon}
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
                    />
                  }
                />
              ) : null}
            </>
          ) : (
            <SettingsRow
              icon="lock-closed-outline"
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
            icon="pricetags-outline"
            title={t("categories.title", { defaultValue: "Kategori" })}
            subtitle={active.name}
            onPress={() => router.push("/categories")}
          />
        ) : null}
        <SettingsRow
          icon="language-outline"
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
            />
          }
        />
        <SettingsRow
          icon="contrast-outline"
          title={t("account.appearance")}
          right={<ThemeToggle value={theme.mode} onChange={theme.setMode} />}
        />
      </SettingsSection>

      <SettingsSection>
        <SettingsRow
          icon="log-out-outline"
          title={t("account.logout")}
          danger
          onPress={onLogout}
        />
        <SettingsRow
          icon="trash-outline"
          title={t("account.deleteAccount")}
          danger
          onPress={() => router.push("/profile/delete")}
        />
      </SettingsSection>
    </Screen>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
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
      borderColor: c.paper, // menyatu dengan latar header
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

    themeBtnActive: { backgroundColor: c.primary },
    name: {
      marginTop: 8,
      fontSize: 20,
      fontWeight: "600",
      letterSpacing: -0.3,
      color: c.ink,
    },
    handle: { fontSize: 13, color: c.muted, maxWidth: "100%" },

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
