import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";
import { Button } from "../../../../components/Button";
import { InputField } from "../../../../components/FormKit";
import { AvatarFrame } from "../../../../components/AvatarFrame";
import {
  confirmAction,
  ErrorState,
  Loading,
  Screen,
  ScreenHeader,
  SectionTitle,
  showMessage,
} from "../../../../components/SpaceUI";
import { useAuth } from "../../../../lib/auth";
import {
  AssignableRole,
  hasRole,
  Member,
  outranks,
  ROLE_HINT,
  ROLE_LABEL,
  Role,
  spacesApi,
  SpaceDetail,
  TYPE_LABEL,
} from "../../../../lib/spaces";
import {
  space,
  useColors,
  useThemedStyles,
  withAlpha,
  type Colors,
} from "../../../../lib/theme";
import { useLoad } from "../../../../lib/useLoad";
import { formErrorMessage } from "../../../../lib/validation";
import {
  SettingsRow,
  SettingsSection,
} from "../../../../components/SettingsList";
import { useSpaces } from "../../../../lib/SpaceContext";
import { Avatar } from "../../../../components/Avatar";
import { AVATAR_KEYS } from "../../../../lib/avatars";

const R = 6;
const SMALL_H = 32;

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

type FinancePath =
  | "/goals"
  | "/budgets"
  | "/debts"
  | "/settlements"
  | "/leaderboard";

const TYPE_ICON: Record<string, IconName> = {
  PERSONAL: "account-outline",
  COUPLE: "heart-outline",
  FAMILY: "home-outline",
  CUSTOM: "account-group-outline",
};

function useSpaceLabels() {
  const { t } = useTranslation();
  return {
    roleLabel: (role: string) =>
      t(`spaces.roles.${role}`, {
        defaultValue: (ROLE_LABEL as Record<string, string>)[role],
      }),
    roleHint: (role: string) =>
      t(`spaces.roleHints.${role}`, {
        defaultValue: (ROLE_HINT as Record<string, string>)[role],
      }),
    typeLabel: (type: string) =>
      t(`spaces.types.${type}`, {
        defaultValue: (TYPE_LABEL as Record<string, string>)[type],
      }),
  };
}

/* ---------- Chip peran ---------- */
function RoleChip({ role }: { role: Role }) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const { roleLabel } = useSpaceLabels();
  const owner = role === "OWNER";
  return (
    <View style={[styles.roleChip, owner && styles.roleChipOwner]}>
      <Text style={[styles.roleChipText, owner && { color: colors.onPrimary }]}>
        {roleLabel(role)}
      </Text>
    </View>
  );
}

/* ---------- Tombol kecil ---------- */
function SmallBtn({
  title,
  icon,
  tone = "default",
  onPress,
  loading,
  disabled,
}: {
  title: string;
  icon?: IconName;
  tone?: "default" | "primary" | "danger";
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const inactive = !!(loading || disabled);
  const fg =
    tone === "primary"
      ? colors.onPrimary
      : tone === "danger"
        ? colors.error
        : colors.ink;
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.smallBtn,
        tone === "primary" && styles.smallPrimary,
        tone === "danger" && styles.smallDanger,
        (pressed || inactive) && { opacity: 0.6 },
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={fg} />
      ) : (
        <>
          {icon ? (
            <MaterialCommunityIcons name={icon} size={14} color={fg} />
          ) : null}
          <Text style={[styles.smallText, { color: fg }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

/* ---------- Glyph space & anggota ---------- */
function SpaceGlyph({ type, size }: { type: string; size: number }) {
  const colors = useColors();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: R,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: colors.primarySoft,
      }}
    >
      <MaterialCommunityIcons
        name={TYPE_ICON[type] ?? "account-group-outline"}
        size={Math.round(size * 0.5)}
        color={colors.primary}
      />
    </View>
  );
}

export default function SpaceDetailScreen() {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const { typeLabel } = useSpaceLabels();
  const { spaceId } = useLocalSearchParams<{ spaceId: string }>();
  const { data, error, loading, refreshing, refresh, reload, retry } = useLoad(
    () => spacesApi.get(spaceId),
  );
  const [busy, setBusy] = useState<"leave" | "archive" | null>(null);
  const { setActiveId } = useSpaces();

  function openFinance(path: FinancePath) {
    setActiveId(spaceId);
    router.push(path);
  }

  if (loading) {
    return (
      <Screen padH={15}>
        <ScreenHeader title={t("spaceDetail.title")} />
        <Loading />
      </Screen>
    );
  }

  if (!data) {
    return (
      <Screen padH={15}>
        <ScreenHeader title={t("spaceDetail.title")} />
        <ErrorState
          message={
            error?.status === 404
              ? t("spaceDetail.notFound")
              : (error?.message ?? t("spaceDetail.loadFailed"))
          }
          onRetry={error?.status === 404 ? undefined : retry}
        />
      </Screen>
    );
  }

  const s: SpaceDetail = data;
  const isPersonal = s.type === "PERSONAL";
  const isOwner = s.myRole === "OWNER";
  const isAdmin = hasRole(s.myRole, "ADMIN");
  const noEscape = { interpolation: { escapeValue: false } };

  async function onLeave() {
    const ok = await confirmAction(
      t("spaceDetail.leave.confirmTitle"),
      t("spaceDetail.leave.confirmBody", { name: s.name, ...noEscape }),
      t("spaceDetail.leave.confirmAction"),
    );
    if (!ok) return;
    setBusy("leave");
    try {
      await spacesApi.leave(s.id);
      router.replace("/");
    } catch (e) {
      showMessage(t("spaceDetail.leave.failTitle"), formErrorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  async function onArchive() {
    const ok = await confirmAction(
      t("spaceDetail.archive.confirmTitle"),
      t("spaceDetail.archive.confirmBody", { name: s.name, ...noEscape }),
      t("spaceDetail.archive.confirmAction"),
    );
    if (!ok) return;
    setBusy("archive");
    try {
      await spacesApi.archive(s.id);
      router.replace("/");
    } catch (e) {
      showMessage(t("spaceDetail.archive.failTitle"), formErrorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Screen
      padH={15}
      refreshing={refreshing}
      onRefresh={refresh}
      footer={
        !isPersonal ? (
          <Button
            variant="danger"
            title={
              isOwner
                ? t("spaceDetail.archive.button")
                : t("spaceDetail.leave.button")
            }
            onPress={isOwner ? onArchive : onLeave}
            loading={busy === (isOwner ? "archive" : "leave")}
          />
        ) : undefined
      }
    >
      <ScreenHeader title={s.name} subtitle={s.description ?? undefined} />

      {/* Info singkat: blok lembut tanpa border */}
      <View style={styles.meta}>
        <SpaceGlyph type={s.type} size={44} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={styles.metaTitle}>
            {typeLabel(s.type)} · {s.currency}
          </Text>
          <View style={{ alignSelf: "flex-start" }}>
            <RoleChip role={s.myRole} />
          </View>
        </View>
      </View>

      {isAdmin ? (
        <View style={styles.actions}>
          {!isPersonal ? (
            <View style={{ flex: 1 }}>
              <Button
                title={t("spaceDetail.invite")}
                onPress={() =>
                  router.push({
                    pathname: "/spaces/[spaceId]/invite",
                    params: { spaceId: s.id },
                  })
                }
              />
            </View>
          ) : null}
          <View style={{ flex: 1 }}>
            <Button
              title={t("spaceDetail.editInfo")}
              variant="secondary"
              onPress={() =>
                router.push({
                  pathname: "/spaces/[spaceId]/edit",
                  params: { spaceId: s.id },
                })
              }
            />
          </View>
        </View>
      ) : null}

      <SettingsSection title={t("spaceDetail.finance.title")}>
        <SettingsRow
          icon="flag-outline"
          title={t("spaceDetail.finance.goals.title")}
          subtitle={t("spaceDetail.finance.goals.subtitle")}
          onPress={() => openFinance("/goals")}
        />
        <SettingsRow
          icon="chart-pie-outline"
          title={t("spaceDetail.finance.budgets.title")}
          subtitle={t("spaceDetail.finance.budgets.subtitle")}
          onPress={() => openFinance("/budgets")}
        />
        <SettingsRow
          icon="swap-horizontal"
          title={t("spaceDetail.finance.debts.title")}
          subtitle={t("spaceDetail.finance.debts.subtitle")}
          onPress={() => openFinance("/debts")}
        />
        {!isPersonal ? (
          <SettingsRow
            icon="receipt-outline"
            title={t("spaceDetail.finance.settlements.title")}
            subtitle={t("spaceDetail.finance.settlements.subtitle")}
            onPress={() => openFinance("/settlements")}
          />
        ) : null}
        {!isPersonal ? (
          <SettingsRow
            icon="trophy-outline"
            title={t("spaceDetail.finance.leaderboard.title")}
            subtitle={t("spaceDetail.finance.leaderboard.subtitle")}
            onPress={() => openFinance("/leaderboard")}
          />
        ) : null}
      </SettingsSection>

      <View style={styles.section}>
        <SectionTitle>
          {t("spaceDetail.members", { total: s.members.length })}
        </SectionTitle>
        <View style={styles.list}>
          {s.members.map((m) => (
            <MemberCard key={m.id} space={s} member={m} onChanged={reload} />
          ))}
        </View>
      </View>

      {isOwner && !isPersonal ? (
        <Text style={styles.note}>{t("spaceDetail.ownerNote")}</Text>
      ) : null}
    </Screen>
  );
}

function MemberCard({
  space: s,
  member: m,
  onChanged,
}: {
  space: SpaceDetail;
  member: Member;
  onChanged: () => void;
}) {
  const { t } = useTranslation();
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const { roleLabel, roleHint } = useSpaceLabels();
  const [mode, setMode] = useState<"nickname" | "role" | null>(null);
  const [nickname, setNickname] = useState(m.nickname ?? "");
  const [role, setRole] = useState<AssignableRole>(
    m.role === "OWNER" ? "MEMBER" : (m.role as AssignableRole),
  );
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const { user } = useAuth();
  const me = s.myRole;
  const isSelf = m.userId === user?.id;
  const displayName = m.nickname || m.name || m.username;
  const openProfile = () =>
    router.push({
      pathname: "/users/[userId]",
      params: { userId: m.userId },
    });
  const canNickname = isSelf || hasRole(me, "ADMIN");
  const canChangeRole = me === "OWNER" && m.role !== "OWNER" && !isSelf;
  const canRemove =
    hasRole(me, "ADMIN") &&
    !isSelf &&
    m.role !== "OWNER" &&
    outranks(me, m.role);

  async function save() {
    setSaving(true);
    setFormError(null);
    try {
      if (mode === "nickname") {
        await spacesApi.updateMember(s.id, m.id, {
          nickname: nickname.trim() || null,
        });
      } else if (mode === "role") {
        await spacesApi.updateMember(s.id, m.id, { role });
      }
      setMode(null);
      onChanged();
    } catch (e) {
      setFormError(formErrorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    const ok = await confirmAction(
      t("spaceDetail.member.removeConfirmTitle"),
      t("spaceDetail.member.removeConfirmBody", {
        name: displayName,
        interpolation: { escapeValue: false },
      }),
      t("spaceDetail.member.removeConfirmAction"),
    );
    if (!ok) return;
    setRemoving(true);
    try {
      await spacesApi.removeMember(s.id, m.id);
      onChanged();
    } catch (e) {
      showMessage(t("spaceDetail.member.removeFailTitle"), formErrorMessage(e));
    } finally {
      setRemoving(false);
    }
  }

  return (
    <View style={styles.member}>
      <Pressable
        onPress={openProfile}
        disabled={isSelf}
        accessibilityRole={isSelf ? undefined : "button"}
        accessibilityLabel={isSelf ? undefined : displayName}
        style={({ pressed }) => [
          styles.memberTop,
          pressed && !isSelf && { opacity: 0.8 },
        ]}
      >
        <AvatarFrame size={36} bordered={false}>
          <Avatar
            circle
            avatarKey={m.avatarKey ?? AVATAR_KEYS[0]}
            name={displayName}
            size={36}
          />
        </AvatarFrame>

        <View style={{ flex: 1, gap: 1 }}>
          <Text style={styles.memberName} numberOfLines={1}>
            {displayName}
            {isSelf ? t("spaceDetail.member.you") : ""}
          </Text>
          <Text style={styles.metaText}>@{m.username}</Text>
        </View>
        <RoleChip role={m.role} />
        {!isSelf ? (
          <MaterialCommunityIcons
            name="chevron-right"
            size={16}
            color={colors.placeholder}
          />
        ) : null}
      </Pressable>

      {mode === null && (canNickname || canChangeRole || canRemove) ? (
        <View style={styles.memberActions}>
          {canNickname ? (
            <SmallBtn
              title={t("spaceDetail.member.nickname")}
              onPress={() => setMode("nickname")}
            />
          ) : null}
          {canChangeRole ? (
            <SmallBtn
              title={t("spaceDetail.member.role")}
              icon="shield-check-outline"
              onPress={() => setMode("role")}
            />
          ) : null}
          {canRemove ? (
            <SmallBtn
              title={t("spaceDetail.member.remove")}
              icon="account-minus-outline"
              tone="danger"
              onPress={remove}
              loading={removing}
            />
          ) : null}
        </View>
      ) : null}

      {mode === "nickname" ? (
        <View style={styles.edit}>
          <InputField
            label={t("spaceDetail.member.nickname")}
            hint={t("spaceDetail.member.nicknameHint")}
            value={nickname}
            onChangeText={setNickname}
            maxLength={40}
            error={formError ?? undefined}
          />
          <EditButtons
            saving={saving}
            onSave={save}
            onCancel={() => setMode(null)}
          />
        </View>
      ) : null}

      {mode === "role" ? (
        <View style={styles.edit}>
          <Text style={styles.fieldLabel}>{t("spaceDetail.member.role")}</Text>
          <View style={{ gap: 6 }} accessibilityRole="radiogroup">
            {(["ADMIN", "MEMBER", "VIEWER"] as const).map((r) => {
              const selected = role === r;
              return (
                <Pressable
                  key={r}
                  onPress={() => setRole(r)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  style={({ pressed }) => [
                    styles.roleRow,
                    selected && styles.roleRowActive,
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <View style={{ flex: 1, gap: 1 }}>
                    <Text
                      style={[
                        styles.roleLabel,
                        selected && { color: colors.primary },
                      ]}
                    >
                      {roleLabel(r)}
                    </Text>
                    <Text style={styles.hint}>{roleHint(r)}</Text>
                  </View>
                  <MaterialCommunityIcons
                    name={selected ? "check-circle" : "circle-outline"}
                    size={20}
                    color={selected ? colors.primary : colors.line}
                  />
                </Pressable>
              );
            })}
          </View>
          {formError ? (
            <Text style={styles.fieldError}>{formError}</Text>
          ) : null}
          <EditButtons
            saving={saving}
            onSave={save}
            onCancel={() => setMode(null)}
          />
        </View>
      ) : null}
    </View>
  );
}

function EditButtons({
  saving,
  onSave,
  onCancel,
}: {
  saving: boolean;
  onSave: () => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.memberActions}>
      <SmallBtn
        title={t("common.save")}
        icon="check"
        tone="primary"
        onPress={onSave}
        loading={saving}
      />
      <SmallBtn
        title={t("common.cancel")}
        onPress={onCancel}
        disabled={saving}
      />
    </View>
  );
}

const createStyles = (c: Colors) =>
  StyleSheet.create({
    section: { gap: 8 },
    list: { gap: 6 },
    meta: {
      flexDirection: "row",
      alignItems: "center",
      gap: space.md,
      padding: 14,
      borderRadius: R,
      backgroundColor: c.paper,
    },
    metaTitle: { fontSize: 14, fontWeight: "500", color: c.ink },
    metaText: { fontSize: 12, color: c.muted },

    roleChip: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: R - 2,
      backgroundColor: c.primarySoft,
    },
    roleChipOwner: { backgroundColor: c.primary },
    roleChipText: { fontSize: 11, fontWeight: "600", color: c.primary },
    actions: { flexDirection: "row", gap: space.sm },
    member: {
      gap: 10,
      padding: 12,
      borderRadius: R,
      backgroundColor: c.paper,
    },
    memberTop: { flexDirection: "row", alignItems: "center", gap: 10 },
    memberName: { fontSize: 14, fontWeight: "600", color: c.ink },
    memberActions: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
    smallBtn: {
      minHeight: SMALL_H,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 5,
      paddingHorizontal: 10,
      borderRadius: R,
      backgroundColor: c.surface,
    },
    smallPrimary: { backgroundColor: c.primary },
    smallDanger: { backgroundColor: withAlpha(c.error, 0.08) },
    smallText: { fontSize: 12, fontWeight: "500" },

    /* edit anggota */
    edit: { gap: 10 },
    fieldLabel: { fontSize: 14, fontWeight: "600", color: c.ink },
    fieldError: { fontSize: 12, color: c.error },
    hint: { fontSize: 12, lineHeight: 17, color: c.muted },
    roleRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderRadius: R,
      borderWidth: 1.5,
      borderColor: "transparent",
      backgroundColor: c.surface,
    },
    roleRowActive: {
      borderColor: c.primary,
      backgroundColor: c.primarySoft,
    },
    roleLabel: { fontSize: 14, fontWeight: "600", color: c.ink },

    note: { fontSize: 12, lineHeight: 17, color: c.muted },
  });
