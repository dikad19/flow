import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { BottomSheet } from "../../../components/BottomSheet";
import { InputField, SaveButton } from "../../../components/FormKit";
import { InlineState } from "../../../components/InlineState";
import {
  confirmAction,
  Loading,
  Screen,
  ScreenHeader,
  showMessage,
} from "../../../components/SpaceUI";
import { financeApi, type Goal } from "../../../lib/finance";
import { digitsOnly, formatMoney, groupThousands } from "../../../lib/format";
import { useSpaces } from "../../../lib/SpaceContext";
import { hasRole } from "../../../lib/spaces";
import {
  space,
  useColors,
  useThemedStyles,
  type Colors,
} from "../../../lib/theme";
import { useLoad } from "../../../lib/useLoad";
import { formErrorMessage } from "../../../lib/validation";

const R = 4;

function GoalCard({
  goal,
  canSave,
  canManage,
  deleting,
  onSave,
  onDelete,
}: {
  goal: Goal;
  canSave: boolean;
  canManage: boolean;
  deleting: boolean;
  onSave: () => void;
  onDelete: () => void;
}) {
  const c = useColors();
  const styles = useThemedStyles(createStyles);
  const pct = Math.round(goal.ratio * 100);
  const done = goal.status === "ACHIEVED";

  return (
    <View
      style={styles.card}
      accessible
      accessibilityLabel={`${goal.name}, terkumpul ${pct} persen`}
    >
      <View style={styles.top}>
        <View style={styles.emojiBox}>
          <Text style={{ fontSize: 22 }}>{goal.emoji || "🎯"}</Text>
        </View>
        <View style={styles.body}>
          <Text style={styles.name} numberOfLines={1}>
            {goal.name}
          </Text>
          <Text style={styles.meta} numberOfLines={1}>
            {done
              ? "Tercapai 🎉"
              : goal.status === "PAUSED"
                ? "Dijeda"
                : "Sedang berjalan"}
          </Text>
        </View>
        {canManage ? (
          <Pressable
            hitSlop={8}
            disabled={deleting}
            onPress={onDelete}
            accessibilityRole="button"
            accessibilityLabel={`Hapus target ${goal.name}`}
            style={({ pressed }) => [
              styles.iconBtn,
              pressed && { opacity: 0.6 },
            ]}
          >
            {deleting ? (
              <ActivityIndicator size="small" color={c.muted} />
            ) : (
              <Ionicons name="trash-outline" size={18} color={c.muted} />
            )}
          </Pressable>
        ) : null}
      </View>

      <View style={styles.amountRow}>
        <Text style={styles.saved} numberOfLines={1} adjustsFontSizeToFit>
          {formatMoney(goal.currentAmount)}
        </Text>
        <Text style={styles.limit} numberOfLines={1}>
          dari {formatMoney(goal.targetAmount)}
        </Text>
      </View>

      <View style={styles.track}>
        <View
          style={[
            styles.fill,
            { width: `${goal.ratio * 100}%`, backgroundColor: c.primary },
          ]}
        />
      </View>

      <View style={styles.footRow}>
        <Text style={[styles.foot, { color: c.primary }]}>
          {pct}% terkumpul
        </Text>
        <Text style={styles.foot}>
          {done ? "Selesai" : `Kurang ${formatMoney(goal.remaining)}`}
        </Text>
      </View>

      {canSave && goal.status !== "CANCELLED" ? (
        <Pressable
          onPress={onSave}
          accessibilityRole="button"
          accessibilityLabel={`Tabung ke ${goal.name}`}
          style={({ pressed }) => [styles.saveBtn, pressed && { opacity: 0.8 }]}
        >
          <Ionicons name="add" size={16} color={c.primary} />
          <Text style={styles.saveBtnText}>Tabung</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export default function GoalsScreen() {
  const styles = useThemedStyles(createStyles);
  const { active } = useSpaces();
  const spaceId = active?.id ?? null;

  const { data, error, loading, refreshing, refresh, reload, retry } = useLoad(
    () => (spaceId ? financeApi.goals(spaceId) : Promise.resolve(null)),
    [spaceId],
  );

  const [deleting, setDeleting] = useState<string | null>(null);
  const [target, setTarget] = useState<Goal | null>(null);
  const [amountText, setAmountText] = useState("");
  const [amountError, setAmountError] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);

  const canManage = !!active && hasRole(active.role, "ADMIN");
  const canSave = !!active && hasRole(active.role, "MEMBER");
  const goals = data ?? [];

  function closeSheet() {
    setTarget(null);
    setAmountText("");
    setAmountError(undefined);
  }

  async function submitContribution() {
    if (!spaceId || !target || submitting) return;
    const amount = Number(digitsOnly(amountText)) || 0;
    if (amount <= 0) return setAmountError("Masukkan nominal tabungan");

    setSubmitting(true);
    try {
      await financeApi.contribute(spaceId, target.id, { amount });
      closeSheet();
      reload();
    } catch (e) {
      setAmountError(formErrorMessage(e));
    } finally {
      setSubmitting(false);
    }
  }

  async function remove(g: Goal) {
    if (!spaceId) return;
    const ok = await confirmAction(
      "Hapus target?",
      `Target ${g.name} beserta riwayat tabungannya akan dihapus. Transaksi tidak terpengaruh.`,
      "Hapus",
    );
    if (!ok) return;
    setDeleting(g.id);
    try {
      await financeApi.deleteGoal(spaceId, g.id);
      reload();
    } catch (e) {
      showMessage("Gagal menghapus", formErrorMessage(e));
    } finally {
      setDeleting(null);
    }
  }

  return (
    <Screen
      refreshing={refreshing}
      onRefresh={refresh}
      footer={
        canManage ? (
          <SaveButton
            title="Tambah target"
            onPress={() => router.push("/goals/new")}
          />
        ) : undefined
      }
    >
      <ScreenHeader title="Target tabungan" subtitle={active?.name} />

      {loading ? (
        <Loading />
      ) : error && !data ? (
        <InlineState
          icon="cloud-offline-outline"
          title="Gagal memuat target"
          body={error.message}
          action={{ label: "Coba lagi", onPress: retry, variant: "ghost" }}
        />
      ) : goals.length === 0 ? (
        <InlineState
          icon="flag-outline"
          title="Belum ada target"
          body={
            canManage
              ? "Buat target seperti dana darurat atau liburan, lalu cicil sedikit demi sedikit."
              : "Pemilik atau admin space ini belum membuat target tabungan."
          }
        />
      ) : (
        <View style={styles.stack}>
          {goals.map((g) => (
            <GoalCard
              key={g.id}
              goal={g}
              canSave={canSave}
              canManage={canManage}
              deleting={deleting === g.id}
              onSave={() => setTarget(g)}
              onDelete={() => remove(g)}
            />
          ))}
        </View>
      )}

      <BottomSheet
        visible={!!target}
        onClose={closeSheet}
        title="Tabung"
        subtitle={target?.name}
      >
        <InputField
          label="Nominal"
          prefix="Rp"
          placeholder="0"
          value={groupThousands(digitsOnly(amountText))}
          onChangeText={(v) => {
            setAmountText(digitsOnly(v));
            setAmountError(undefined);
          }}
          error={amountError}
          keyboardType="number-pad"
          inputMode="numeric"
          maxLength={16}
        />
        <SaveButton
          title="Simpan"
          onPress={submitContribution}
          loading={submitting}
        />
      </BottomSheet>
    </Screen>
  );
}

const createStyles = (c: Colors) =>
  StyleSheet.create({
    stack: { gap: space.sm + 4 },
    card: {
      padding: space.md,
      gap: space.sm + 2,
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    top: { flexDirection: "row", alignItems: "center", gap: space.md - 2 },
    emojiBox: {
      width: 40,
      height: 40,
      borderRadius: 6,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.paper,
    },
    body: { flex: 1, gap: 2, minWidth: 0 },
    name: { fontSize: 15, fontWeight: "600", color: c.ink },
    meta: { fontSize: 12, color: c.muted },
    iconBtn: {
      width: 28,
      height: 28,
      marginRight: -6,
      alignItems: "center",
      justifyContent: "center",
    },
    amountRow: { flexDirection: "row", alignItems: "baseline", gap: 6 },
    saved: {
      flexShrink: 1,
      fontSize: 17,
      fontWeight: "600",
      letterSpacing: -0.3,
      color: c.ink,
    },
    limit: { fontSize: 12, color: c.muted },
    track: {
      height: 6,
      borderRadius: 3,
      backgroundColor: c.track,
      overflow: "hidden",
    },
    fill: { height: 6, borderRadius: 3 },
    footRow: { flexDirection: "row", justifyContent: "space-between" },
    foot: { fontSize: 11, fontWeight: "500", color: c.muted },
    saveBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 4,
      minHeight: 36,
      borderRadius: R,
      borderWidth: 1.5,
      borderColor: c.primary,
      backgroundColor: c.paper,
    },
    saveBtnText: { fontSize: 13, fontWeight: "600", color: c.primary },
  });
