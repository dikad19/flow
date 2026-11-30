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
import { useSpaces } from "../../../lib/SpaceContext";
import { invitationsApi, ROLE_LABEL, TYPE_LABEL } from "../../../lib/spaces";
import { colors, withAlpha } from "../../../lib/theme";
import { useLoad } from "../../../lib/useLoad";
import { setLanguage } from "../../../i18n";

type Lang = "en" | "id";
const LANGS: { key: Lang; label: string }[] = [
  { key: "en", label: "EN" },
  { key: "id", label: "ID" },
];

/** Status biometrik: tersedia di perangkat atau tidak, dan sudah diaktifkan atau belum. */
function useBiometricSetting() {
  const [info, setInfo] = useState<BiometricInfo>();
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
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
  }, []);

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

function SpaceSkeleton() {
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

export default function AccountScreen() {
  const { t, i18n } = useTranslation();
  const { user, logout } = useAuth();
  const { spaces, active, setActiveId, loading, error, reload } = useSpaces();
  // Failing to load invitations must not block the space list
  const invites = useLoad(() => invitationsApi.inbox().catch(() => []));
  const pending = invites.data?.length ?? 0;
  const bio = useBiometricSetting();

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  const displayName = user?.name ?? user?.username ?? "";
  const lang: Lang = i18n.language?.startsWith("id") ? "id" : "en";

  async function onLogout() {
    const ok = await confirmAction(
      t("account.logoutConfirmTitle", { defaultValue: "Keluar dari akun?" }),
      t("account.logoutConfirmBody", {
        defaultValue: "Anda perlu masuk lagi untuk mengakses data Anda.",
      }),
      t("account.logout"),
    );
    if (ok) await logout();
  }

  return (
    <Screen
      edges={["top"]}
      padH={20}
      refreshing={invites.refreshing}
      onRefresh={() => {
        reload();
        return invites.refresh();
      }}
    >
      <Text style={styles.screenTitle} accessibilityRole="header">
        {t("account.title", { defaultValue: "Akun" })}
      </Text>

      {/* Kartu profil: ketuk untuk edit */}
      <Pressable
        onPress={() => router.push("/profile/edit")}
        accessibilityRole="button"
        accessibilityLabel={t("account.editProfile", {
          defaultValue: "Edit profil",
        })}
        style={({ pressed }) => [styles.profile, pressed && { opacity: 0.85 }]}
      >
        <View>
          <Avatar
            avatarKey={user?.avatarKey ?? AVATAR_KEYS[0]}
            name={displayName}
            size={72}
          />
          <View style={styles.editBadge}>
            <Ionicons name="pencil" size={12} color="#FFFFFF" />
          </View>
        </View>
        <View style={styles.profileText}>
          <Text style={styles.name} numberOfLines={1}>
            {displayName}
          </Text>
          <Text style={styles.username} numberOfLines={1}>
            @{user?.username}
          </Text>
          <Text style={styles.email} numberOfLines={1}>
            {user?.email}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.placeholder} />
      </Pressable>

      {pending > 0 ? (
        <Pressable
          onPress={() => router.push("/invitations")}
          accessibilityRole="button"
          style={({ pressed }) => [styles.banner, pressed && { opacity: 0.85 }]}
        >
          <View style={styles.bannerIcon}>
            <Ionicons
              name="mail-unread-outline"
              size={20}
              color={colors.primary}
            />
          </View>
          <View style={styles.bannerText}>
            <Text style={styles.bannerTitle}>
              {t("account.pendingInvites", { count: pending })}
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
            title={t("account.loadSpacesFailed", {
              defaultValue: "Gagal memuat space",
            })}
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
                leading={<SpaceEmoji emoji={s.emoji} size={40} />}
                title={s.name}
                subtitle={`${t(`spaces.types.${s.type}`, {
                  defaultValue: TYPE_LABEL[s.type],
                })} · ${t("account.members", { count: s.memberCount })} · ${
                  ROLE_LABEL[s.role]
                }`}
                onPress={() =>
                  router.push({
                    pathname: "/spaces/[spaceId]",
                    params: { spaceId: s.id },
                  })
                }
                right={
                  isActive ? (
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
                        {t("account.use", { defaultValue: "Pakai" })}
                      </Text>
                    </Pressable>
                  )
                }
              />
            );
          })
        )}
        <SettingsRow
          icon="add-circle-outline"
          title={t("account.createSpace")}
          onPress={() => router.push("/spaces/new")}
        />
        <SettingsRow
          icon="mail-outline"
          title={t("account.myInvites")}
          badge={pending}
          onPress={() => router.push("/invitations")}
        />
      </SettingsSection>

      <SettingsSection
        title={t("account.security", { defaultValue: "Keamanan" })}
      >
        <SettingsRow
          icon="key-outline"
          title={t("account.changePassword", {
            defaultValue: "Ubah password",
          })}
          onPress={() => router.push("/profile/password")}
        />
        {LOCK_SUPPORTED ? (
          <SettingsRow
            icon="keypad-outline"
            title={t("account.changePin", { defaultValue: "Ubah PIN" })}
            onPress={() => router.push("/onboarding/reset-pin")}
          />
        ) : null}
        {bio.info?.available ? (
          <SettingsRow
            icon={bio.info.icon}
            title={t("account.biometricUnlock", {
              label: bio.info.label,
              defaultValue: "Buka dengan {{label}}",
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
      </SettingsSection>

      <SettingsSection
        title={t("account.preferences", { defaultValue: "Preferensi" })}
      >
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
      </SettingsSection>

      <SettingsSection>
        <SettingsRow
          icon="log-out-outline"
          title={t("account.logout")}
          danger
          onPress={onLogout}
        />
      </SettingsSection>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenTitle: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: "800",
    letterSpacing: -0.5,
    color: colors.ink,
  },

  profile: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  editBadge: {
    position: "absolute",
    right: -2,
    bottom: -2,
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.surface,
  },
  profileText: { flex: 1, gap: 2 },
  name: {
    fontSize: 20,
    lineHeight: 26,
    fontWeight: "800",
    letterSpacing: -0.3,
    color: colors.ink,
  },
  username: { fontSize: 14, color: colors.muted },
  email: { fontSize: 13, color: colors.placeholder },

  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: withAlpha(colors.primary, 0.2),
    backgroundColor: colors.primarySoft,
  },
  bannerIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
  },
  bannerText: { flex: 1 },
  bannerTitle: { fontSize: 15, fontWeight: "700", color: colors.ink },
  bannerHint: { marginTop: 2, fontSize: 12.5, color: colors.muted },

  activeChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: colors.primarySoft,
  },
  activeChipText: { fontSize: 12, fontWeight: "700", color: colors.primary },
  useChip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  useChipText: { fontSize: 12, fontWeight: "700", color: colors.ink },

  langTabs: { width: 116 },

  skelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  skelAvatar: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: colors.track,
  },
  skelTexts: { flex: 1, gap: 8 },
  skelBar: { height: 12, borderRadius: 6, backgroundColor: colors.track },
});
