import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Button } from "../../../../components/Button";
import { InlineState } from "../../../../components/InlineState";
import {
  confirmAction,
  ErrorState,
  Loading,
  Screen,
  ScreenHeader,
  SectionTitle,
  showMessage,
} from "../../../../components/SpaceUI";
import { FormError, TextField } from "../../../../components/TextField";
import {
  AssignableRole,
  daysLeft,
  hasRole,
  invitationsApi,
  ROLE_HINT,
  ROLE_LABEL,
  spacesApi,
} from "../../../../lib/spaces";
import {
  space,
  useColors,
  useThemedStyles,
  type Colors,
} from "../../../../lib/theme";
import { useLoad } from "../../../../lib/useLoad";
import { formErrorMessage } from "../../../../lib/validation";

// Sama dengan layar lain
const R = 6;
const USERNAME_RE = /^[a-z0-9_]{3,20}$/;

/* ---------- Pilihan peran: baris radio ---------- */
function RolePicker({
  value,
  options,
  onChange,
}: {
  value: AssignableRole;
  options: AssignableRole[];
  onChange: (r: AssignableRole) => void;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.roleWrap}>
      <Text style={styles.fieldLabel}>Peran</Text>
      <View style={styles.roleList} accessibilityRole="radiogroup">
        {options.map((r) => {
          const selected = r === value;
          return (
            <Pressable
              key={r}
              onPress={() => onChange(r)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              style={({ pressed }) => [
                styles.roleRow,
                selected && styles.roleRowActive,
                pressed && { opacity: 0.8 },
              ]}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text
                  style={[
                    styles.roleName,
                    selected && { color: colors.primary },
                  ]}
                >
                  {ROLE_LABEL[r]}
                </Text>
                <Text style={styles.roleHint}>{ROLE_HINT[r]}</Text>
              </View>
              <Ionicons
                name={selected ? "checkmark-circle" : "ellipse-outline"}
                size={20}
                color={selected ? colors.primary : colors.line}
              />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function InviteScreen() {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const { spaceId } = useLocalSearchParams<{ spaceId: string }>();

  const detail = useLoad(() => spacesApi.get(spaceId));
  const pending = useLoad(() =>
    // 403 untuk non-admin ditangani lewat cek peran di bawah
    invitationsApi.listForSpace(spaceId).catch(() => null),
  );

  const [username, setUsername] = useState("");
  const [role, setRole] = useState<AssignableRole>("MEMBER");
  const [message, setMessage] = useState("");
  const [usernameError, setUsernameError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | undefined>();
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [cancelling, setCancelling] = useState<string | null>(null);

  if (detail.loading) {
    return (
      <Screen padH={15}>
        <ScreenHeader title="Undang anggota" />
        <Loading />
      </Screen>
    );
  }
  if (!detail.data) {
    return (
      <Screen padH={15}>
        <ScreenHeader title="Undang anggota" />
        <ErrorState
          message={detail.error?.message ?? "Gagal memuat space."}
          onRetry={detail.retry}
        />
      </Screen>
    );
  }

  const s = detail.data;
  if (s.type === "PERSONAL") {
    return (
      <Screen padH={15}>
        <ScreenHeader title="Undang anggota" />
        <ErrorState message="Space pribadi tidak bisa memiliki anggota lain." />
      </Screen>
    );
  }
  if (!hasRole(s.myRole, "ADMIN")) {
    return (
      <Screen padH={15}>
        <ScreenHeader title="Undang anggota" />
        <ErrorState message="Hanya pemilik dan admin yang bisa mengundang anggota." />
      </Screen>
    );
  }

  const roleOptions: AssignableRole[] =
    s.myRole === "OWNER" ? ["ADMIN", "MEMBER", "VIEWER"] : ["MEMBER", "VIEWER"];

  async function onSubmit() {
    if (submitting) return;
    setSuccess(null);
    setFormError(undefined);

    const clean = username.trim().replace(/^@/, "").toLowerCase();
    if (!USERNAME_RE.test(clean)) {
      return setUsernameError(
        "Username 3–20 karakter: huruf kecil, angka, atau garis bawah",
      );
    }
    setUsernameError(undefined);

    setSubmitting(true);
    try {
      await invitationsApi.send(spaceId, {
        username: clean,
        role,
        ...(message.trim() ? { message: message.trim() } : {}),
      });
      setSuccess(`Undangan untuk @${clean} sudah dikirim. Berlaku 7 hari.`);
      setUsername("");
      setMessage("");
      pending.reload();
    } catch (e) {
      setFormError(formErrorMessage(e));
    } finally {
      setSubmitting(false);
    }
  }

  async function onCancel(id: string, who: string) {
    const ok = await confirmAction(
      "Batalkan undangan?",
      `Undangan untuk @${who} akan dibatalkan.`,
      "Batalkan",
    );
    if (!ok) return;
    setCancelling(id);
    try {
      await invitationsApi.cancel(spaceId, id);
    } catch (e) {
      showMessage("Gagal membatalkan", formErrorMessage(e));
    } finally {
      setCancelling(null);
      pending.reload();
    }
  }

  return (
    <Screen
      padH={15}
      refreshing={pending.refreshing}
      onRefresh={pending.refresh}
      footer={
        <Button
          title="Kirim undangan"
          onPress={onSubmit}
          loading={submitting}
        />
      }
    >
      <ScreenHeader title="Undang anggota" subtitle={`Ke ${s.name}`} />

      {success ? (
        <View style={styles.success} accessibilityLiveRegion="polite">
          <Ionicons name="checkmark-circle" size={18} color={colors.primary} />
          <Text style={styles.successText}>{success}</Text>
        </View>
      ) : null}
      <FormError message={formError} />

      <TextField
        label="Username"
        placeholder="username"
        value={username}
        onChangeText={(v) => {
          setUsername(v);
          setUsernameError(undefined);
          setSuccess(null);
          setFormError(undefined);
        }}
        error={usernameError}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="next"
      />

      <RolePicker value={role} options={roleOptions} onChange={setRole} />

      <TextField
        label="Pesan (opsional)"
        placeholder="Tulis pesan singkat untuk penerima"
        value={message}
        onChangeText={setMessage}
        maxLength={200}
      />

      <View style={styles.section}>
        <SectionTitle>Menunggu jawaban</SectionTitle>
        {pending.loading ? (
          <Loading />
        ) : !pending.data || pending.data.length === 0 ? (
          <InlineState
            icon="mail-outline"
            title="Belum ada undangan"
            body="Undangan yang belum dijawab akan muncul di sini."
          />
        ) : (
          <View style={styles.list}>
            {pending.data.map((i) => (
              <View key={i.id} style={styles.inviteRow}>
                <View style={styles.inviteIcon}>
                  <Ionicons
                    name="person-outline"
                    size={16}
                    color={colors.primary}
                  />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.name} numberOfLines={1}>
                    {i.inviteeName ?? `@${i.inviteeUsername}`}
                  </Text>
                  <Text style={styles.meta} numberOfLines={1}>
                    @{i.inviteeUsername} · {ROLE_LABEL[i.role]} · sisa{" "}
                    {daysLeft(i.expiresAt)} hari
                  </Text>
                  {i.message ? (
                    <Text style={styles.meta} numberOfLines={2}>
                      “{i.message}”
                    </Text>
                  ) : null}
                </View>
                <Pressable
                  onPress={() => onCancel(i.id, i.inviteeUsername)}
                  disabled={cancelling === i.id}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={`Batalkan undangan @${i.inviteeUsername}`}
                  style={({ pressed }) => [
                    styles.cancelBtn,
                    pressed && { opacity: 0.6 },
                  ]}
                >
                  {cancelling === i.id ? (
                    <ActivityIndicator size="small" color={colors.error} />
                  ) : (
                    <Text style={styles.cancelText}>Batalkan</Text>
                  )}
                </Pressable>
              </View>
            ))}
          </View>
        )}
      </View>
    </Screen>
  );
}

const createStyles = (c: Colors) =>
  StyleSheet.create({
    section: { gap: 8 },
    list: { gap: 6 },

    success: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      padding: 12,
      borderRadius: R,
      backgroundColor: c.primarySoft,
    },
    successText: { flex: 1, fontSize: 13, lineHeight: 19, color: c.ink },

    fieldLabel: { fontSize: 14, fontWeight: "600", color: c.ink },
    roleWrap: { gap: 6 },
    roleList: { gap: 6 },
    roleRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: space.sm + 2,
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderRadius: R,
      borderWidth: 1.5,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    roleRowActive: {
      borderColor: c.primary,
      backgroundColor: c.primarySoft,
    },
    roleName: { fontSize: 14, fontWeight: "600", color: c.ink },
    roleHint: { fontSize: 12, lineHeight: 17, color: c.muted },

    inviteRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderRadius: R,
      backgroundColor: c.paper,
    },
    inviteIcon: {
      width: 32,
      height: 32,
      borderRadius: R - 2,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.primarySoft,
    },
    name: { fontSize: 14, fontWeight: "600", color: c.ink },
    meta: { fontSize: 12, color: c.muted },
    cancelBtn: { minWidth: 56, alignItems: "flex-end", paddingVertical: 4 },
    cancelText: { fontSize: 12, fontWeight: "600", color: c.error },
  });
