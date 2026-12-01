import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  Card,
  confirmAction,
  ErrorState,
  Loading,
  RoleBadge,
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
  spacesApi,
  SpaceDetail,
  TYPE_LABEL,
} from "../../../../lib/spaces";
import { colors, space, withAlpha } from "../../../../lib/theme";
import { useLoad } from "../../../../lib/useLoad";
import { formErrorMessage } from "../../../../lib/validation";

// Sama dengan /wallets/new
const R = 6;
const BTN_H = 40;
const SMALL_H = 32;
const webNoOutline = Platform.select({
  web: { outlineStyle: "none" } as object,
});

type IconName = keyof typeof Ionicons.glyphMap;

const TYPE_ICON: Record<string, IconName> = {
  PERSONAL: "person-outline",
  COUPLE: "heart-outline",
  FAMILY: "home-outline",
  CUSTOM: "people-outline",
};

/* ---------- Tombol ---------- */
function ActionButton({
  title,
  onPress,
  variant = "primary",
}: {
  title: string;
  onPress: () => void;
  variant?: "primary" | "secondary";
}) {
  const primary = variant === "primary";
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.actionBtn,
        primary ? styles.actionPrimary : styles.actionSecondary,
        pressed && { opacity: 0.7 },
      ]}
    >
      <Text
        style={[styles.actionText, !primary && { color: colors.ink }]}
        numberOfLines={1}
      >
        {title}
      </Text>
    </Pressable>
  );
}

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
  const inactive = !!(loading || disabled);
  const fg =
    tone === "primary"
      ? "#FFFFFF"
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
          {icon ? <Ionicons name={icon} size={14} color={fg} /> : null}
          <Text style={[styles.smallText, { color: fg }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

function DangerAction({
  title,
  icon,
  onPress,
  loading,
}: {
  title: string;
  icon: IconName;
  onPress: () => void;
  loading?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={loading}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.dangerBtn,
        (pressed || loading) && { opacity: 0.6 },
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={colors.error} />
      ) : (
        <>
          <Ionicons name={icon} size={16} color={colors.error} />
          <Text style={styles.dangerText}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

/* ---------- Glyph space & anggota (pengganti emoji) ---------- */
function SpaceGlyph({ type, size }: { type: string; size: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: R,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: colors.paper,
      }}
    >
      <Ionicons
        name={TYPE_ICON[type] ?? "people-outline"}
        size={Math.round(size * 0.5)}
        color={colors.primary}
      />
    </View>
  );
}

function Initial({ name }: { name: string }) {
  return (
    <View style={styles.initial}>
      <Text style={styles.initialText}>
        {(name.trim()[0] ?? "?").toUpperCase()}
      </Text>
    </View>
  );
}

/* ---------- Field teks ---------- */
function InputField({
  label,
  hint,
  value,
  onChangeText,
  maxLength,
  error,
}: {
  label: string;
  hint?: string;
  value: string;
  onChangeText: (v: string) => void;
  maxLength?: number;
  error?: string;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View
        style={[
          styles.fieldBox,
          focused && { borderColor: colors.primary },
          !!error && { borderColor: colors.error },
        ]}
      >
        <TextInput
          style={styles.fieldInput}
          value={value}
          onChangeText={onChangeText}
          maxLength={maxLength}
          placeholderTextColor={colors.muted}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          accessibilityLabel={label}
        />
      </View>
      {error ? (
        <Text style={styles.fieldError}>{error}</Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}

/* ---------- Layar ---------- */
export default function SpaceDetailScreen() {
  const { spaceId } = useLocalSearchParams<{ spaceId: string }>();
  const { data, error, loading, refreshing, refresh, reload, retry } = useLoad(
    () => spacesApi.get(spaceId),
  );
  const [busy, setBusy] = useState<"leave" | "archive" | null>(null);

  if (loading) {
    return (
      <Screen>
        <ScreenHeader title="Space" />
        <Loading />
      </Screen>
    );
  }

  if (!data) {
    return (
      <Screen>
        <ScreenHeader title="Space" />
        <ErrorState
          message={
            error?.status === 404
              ? "Space tidak ditemukan atau sudah diarsipkan."
              : (error?.message ?? "Gagal memuat space.")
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

  async function onLeave() {
    const ok = await confirmAction(
      "Keluar dari space?",
      `Anda tidak akan bisa melihat ${s.name} lagi sampai diundang kembali.`,
      "Keluar",
    );
    if (!ok) return;
    setBusy("leave");
    try {
      await spacesApi.leave(s.id);
      router.replace("/");
    } catch (e) {
      showMessage("Gagal keluar", formErrorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  async function onArchive() {
    const ok = await confirmAction(
      "Arsipkan space?",
      `${s.name} akan disembunyikan dari semua anggota.`,
      "Arsipkan",
    );
    if (!ok) return;
    setBusy("archive");
    try {
      await spacesApi.archive(s.id);
      router.replace("/");
    } catch (e) {
      showMessage("Gagal mengarsipkan", formErrorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <ScreenHeader title={s.name} subtitle={s.description ?? undefined} />

      {/* Info singkat */}
      <Card style={[styles.metaCard, { borderRadius: R }]}>
        <SpaceGlyph type={s.type} size={44} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={styles.metaText}>
            {TYPE_LABEL[s.type]} · {s.currency}
          </Text>
          <View style={{ alignSelf: "flex-start" }}>
            <RoleBadge role={s.myRole} />
          </View>
        </View>
      </Card>

      {isAdmin ? (
        <View style={styles.actions}>
          {!isPersonal ? (
            <ActionButton
              title="Undang anggota"
              onPress={() =>
                router.push({
                  pathname: "/spaces/[spaceId]/invite",
                  params: { spaceId: s.id },
                })
              }
            />
          ) : null}
          <ActionButton
            title="Ubah info"
            variant="secondary"
            onPress={() =>
              router.push({
                pathname: "/spaces/[spaceId]/edit",
                params: { spaceId: s.id },
              })
            }
          />
        </View>
      ) : null}

      <View style={styles.section}>
        <SectionTitle>Anggota ({s.members.length})</SectionTitle>
        {s.members.map((m) => (
          <MemberCard key={m.id} space={s} member={m} onChanged={reload} />
        ))}
      </View>

      {!isPersonal ? (
        <View style={styles.danger}>
          {isOwner ? (
            <DangerAction
              title="Arsipkan space"
              icon="archive-outline"
              onPress={onArchive}
              loading={busy === "archive"}
            />
          ) : (
            <DangerAction
              title="Keluar dari space"
              icon="log-out-outline"
              onPress={onLeave}
              loading={busy === "leave"}
            />
          )}
          {isOwner ? (
            <Text style={styles.note}>
              Pemilik tidak bisa keluar. Arsipkan space jika sudah tidak
              dipakai.
            </Text>
          ) : null}
        </View>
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
      "Keluarkan anggota?",
      `${displayName} tidak akan bisa mengakses space ini lagi.`,
      "Keluarkan",
    );
    if (!ok) return;
    setRemoving(true);
    try {
      await spacesApi.removeMember(s.id, m.id);
      onChanged();
    } catch (e) {
      showMessage("Gagal mengeluarkan", formErrorMessage(e));
    } finally {
      setRemoving(false);
    }
  }

  return (
    <Card style={{ gap: space.sm + 4, borderRadius: R }}>
      <View style={styles.memberTop}>
        <Initial name={displayName} />
        <View style={{ flex: 1, gap: 1 }}>
          <Text style={styles.memberName} numberOfLines={1}>
            {displayName}
            {isSelf ? " (Anda)" : ""}
          </Text>
          <Text style={styles.metaText}>@{m.username}</Text>
        </View>
        <RoleBadge role={m.role} />
      </View>

      {mode === null && (canNickname || canChangeRole || canRemove) ? (
        <View style={styles.memberActions}>
          {canNickname ? (
            <SmallBtn title="Panggilan" onPress={() => setMode("nickname")} />
          ) : null}
          {canChangeRole ? (
            <SmallBtn
              title="Peran"
              icon="shield-checkmark-outline"
              onPress={() => setMode("role")}
            />
          ) : null}
          {canRemove ? (
            <SmallBtn
              title="Keluarkan"
              icon="person-remove-outline"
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
            label="Panggilan"
            hint="Kosongkan untuk menghapus panggilan"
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
          <Text style={styles.fieldLabel}>Peran</Text>
          <View style={{ gap: space.sm }} accessibilityRole="radiogroup">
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
                      {ROLE_LABEL[r]}
                    </Text>
                    <Text style={styles.hint}>{ROLE_HINT[r]}</Text>
                  </View>
                  <Ionicons
                    name={selected ? "checkmark-circle" : "ellipse-outline"}
                    size={22}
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
    </Card>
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
  return (
    <View style={styles.memberActions}>
      <SmallBtn
        title="Simpan"
        icon="checkmark"
        tone="primary"
        onPress={onSave}
        loading={saving}
      />
      <SmallBtn title="Batal" onPress={onCancel} disabled={saving} />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.sm },

  /* info */
  metaCard: { flexDirection: "row", alignItems: "center", gap: space.md },
  metaText: { fontSize: 13, color: colors.muted },

  /* tombol aksi */
  actions: { flexDirection: "row", gap: space.sm },
  actionBtn: {
    flex: 1,
    minHeight: BTN_H,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: space.md,
    borderRadius: R,
  },
  actionPrimary: { backgroundColor: colors.primary },
  actionSecondary: {
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  actionText: { fontSize: 14, fontWeight: "500", color: "#FFFFFF" },

  /* anggota */
  memberTop: { flexDirection: "row", alignItems: "center", gap: space.sm + 4 },
  memberName: { fontSize: 15, fontWeight: "600", color: colors.ink },
  initial: {
    width: 36,
    height: 36,
    borderRadius: R,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.paper,
  },
  initialText: { fontSize: 15, fontWeight: "700", color: colors.primary },
  memberActions: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  smallBtn: {
    minHeight: SMALL_H,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingHorizontal: 10,
    borderRadius: R,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  smallPrimary: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  smallDanger: {
    borderColor: withAlpha(colors.error, 0.35),
    backgroundColor: withAlpha(colors.error, 0.05),
  },
  smallText: { fontSize: 12, fontWeight: "500" },

  /* edit anggota */
  edit: {
    gap: space.sm + 2,
    paddingTop: space.sm + 2,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  fieldLabel: { fontSize: 14, fontWeight: "600", color: colors.ink },
  fieldBox: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 40,
    paddingHorizontal: space.md,
    borderRadius: R,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    overflow: "hidden",
  },
  fieldInput: {
    flex: 1,
    minWidth: 0,
    fontSize: 14,
    color: colors.ink,
    paddingVertical: 0,
    ...webNoOutline,
  },
  fieldError: { fontSize: 12, color: colors.error },
  hint: { fontSize: 12, lineHeight: 17, color: colors.muted },
  roleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm + 2,
    padding: space.sm + 2,
    borderRadius: R,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  roleRowActive: { borderColor: colors.primary, backgroundColor: colors.paper },
  roleLabel: { fontSize: 14, fontWeight: "600", color: colors.ink },

  /* zona bahaya */
  danger: { marginTop: space.sm, gap: space.sm },
  dangerBtn: {
    minHeight: BTN_H,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: space.md,
    borderRadius: R,
    borderWidth: 1.5,
    borderColor: withAlpha(colors.error, 0.4),
    backgroundColor: withAlpha(colors.error, 0.05),
  },
  dangerText: { fontSize: 14, fontWeight: "500", color: colors.error },
  note: { fontSize: 12, lineHeight: 17, color: colors.muted },
});
