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
import { WalletGlyph } from "../../../components/CategoryGlyph";
import { InputField, SaveButton } from "../../../components/FormKit";
import { InlineState } from "../../../components/InlineState";
import {
  confirmAction,
  Loading,
  Screen,
  ScreenHeader,
  showMessage,
} from "../../../components/SpaceUI";
import { useAuth } from "../../../lib/auth";
import { DEBT_TYPE_LABEL, financeApi, type Debt } from "../../../lib/finance";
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

function formatDue(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function DebtCard({
  debt,
  canManage,
  deleting,
  onPay,
  onDelete,
}: {
  debt: Debt;
  canManage: boolean;
  deleting: boolean;
  onPay: () => void;
  onDelete: () => void;
}) {
  const c = useColors();
  const styles = useThemedStyles(createStyles);
  const isDebt = debt.type === "DEBT";
  const done = debt.status === "PAID" || debt.status === "FORGIVEN";
  const overdue = debt.status === "OVERDUE";
  const pct = Math.round(debt.ratio * 100);
  const color = overdue ? c.error : c.primary;

  const statusText =
    debt.status === "PAID"
      ? "Lunas"
      : debt.status === "FORGIVEN"
        ? "Dihapuskan"
        : overdue
          ? "Lewat jatuh tempo"
          : debt.dueDate
            ? `Jatuh tempo ${formatDue(debt.dueDate)}`
            : "Berjalan";

  return (
    <View
      style={styles.card}
      accessible
      accessibilityLabel={`${DEBT_TYPE_LABEL[debt.type]} ${debt.counterpartyName}, terbayar ${pct} persen`}
    >
      <View style={styles.top}>
        <View style={styles.iconBox}>
          <Ionicons
            name={isDebt ? "arrow-up-outline" : "arrow-down-outline"}
            size={18}
            color={c.primary}
          />
        </View>
        <View style={styles.body}>
          <Text style={styles.name} numberOfLines={1}>
            {debt.counterpartyName}
          </Text>
          <Text
            style={[styles.meta, overdue && { color: c.error }]}
            numberOfLines={1}
          >
            {DEBT_TYPE_LABEL[debt.type]} · {statusText}
          </Text>
        </View>
        {canManage ? (
          <Pressable
            hitSlop={8}
            disabled={deleting}
            onPress={onDelete}
            accessibilityRole="button"
            accessibilityLabel={`Hapus ${debt.counterpartyName}`}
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
        <Text style={styles.remaining} numberOfLines={1} adjustsFontSizeToFit>
          {formatMoney(debt.remaining)}
        </Text>
        <Text style={styles.limit} numberOfLines={1}>
          sisa dari {formatMoney(debt.principal)}
        </Text>
      </View>

      <View style={styles.track}>
        <View
          style={[
            styles.fill,
            { width: `${debt.ratio * 100}%`, backgroundColor: color },
          ]}
        />
      </View>

      <View style={styles.footRow}>
        <Text style={[styles.foot, { color }]}>
          {pct}% {isDebt ? "terbayar" : "diterima"}
        </Text>
        {debt.installmentAmount ? (
          <Text style={styles.foot}>
            Cicilan {formatMoney(debt.installmentAmount)}
          </Text>
        ) : null}
      </View>

      {canManage && !done ? (
        <Pressable
          onPress={onPay}
          accessibilityRole="button"
          accessibilityLabel={`${isDebt ? "Bayar" : "Terima"} ${debt.counterpartyName}`}
          style={({ pressed }) => [
            styles.actionBtn,
            pressed && { opacity: 0.8 },
          ]}
        >
          <Ionicons name="cash-outline" size={16} color={c.primary} />
          <Text style={styles.actionText}>
            {isDebt ? "Bayar" : "Terima pembayaran"}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export default function DebtsScreen() {
  const c = useColors();
  const styles = useThemedStyles(createStyles);
  const { active } = useSpaces();
  const { user } = useAuth();
  const spaceId = active?.id ?? null;

  const { data, error, loading, refreshing, refresh, reload, retry } = useLoad(
    () => (spaceId ? financeApi.debts(spaceId) : Promise.resolve(null)),
    [spaceId],
  );
  const wallets = useLoad(
    () => (spaceId ? financeApi.wallets(spaceId) : Promise.resolve(null)),
    [spaceId],
  );

  const [deleting, setDeleting] = useState<string | null>(null);
  const [target, setTarget] = useState<Debt | null>(null);
  const [walletId, setWalletId] = useState<string | null>(null);
  const [amountText, setAmountText] = useState("");
  const [interestText, setInterestText] = useState("");
  const [payError, setPayError] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);

  const canCreate = !!active && hasRole(active.role, "MEMBER");
  const isAdmin = !!active && hasRole(active.role, "ADMIN");
  const items = data?.items ?? [];
  const summary = data?.summary;
  const walletList = wallets.data ?? [];

  function openPay(d: Debt) {
    setTarget(d);
    setWalletId(walletList[0]?.id ?? null);
    setAmountText(
      d.installmentAmount
        ? String(Math.min(d.installmentAmount, d.remaining))
        : "",
    );
    setInterestText("");
    setPayError(undefined);
  }

  function closeSheet() {
    setTarget(null);
    setPayError(undefined);
  }

  async function submitPayment() {
    if (!spaceId || !target || submitting) return;
    const amount = Number(digitsOnly(amountText)) || 0;
    const interestPart = Number(digitsOnly(interestText)) || 0;

    if (!walletId) return setPayError("Pilih dompet");
    if (amount <= 0) return setPayError("Masukkan nominal");
    if (interestPart >= amount) {
      return setPayError("Bunga harus lebih kecil dari nominal");
    }
    if (amount - interestPart > target.remaining) {
      return setPayError("Melebihi sisa");
    }

    setSubmitting(true);
    try {
      await financeApi.payDebt(spaceId, target.id, {
        walletId,
        amount,
        interestPart: interestPart || undefined,
      });
      closeSheet();
      reload();
      wallets.reload();
    } catch (e) {
      setPayError(formErrorMessage(e));
    } finally {
      setSubmitting(false);
    }
  }

  async function remove(d: Debt) {
    if (!spaceId) return;
    const ok = await confirmAction(
      `Hapus ${DEBT_TYPE_LABEL[d.type].toLowerCase()}?`,
      `Catatan ${d.counterpartyName} dihapus. Transaksi pembayaran yang sudah tercatat tidak terpengaruh.`,
      "Hapus",
    );
    if (!ok) return;
    setDeleting(d.id);
    try {
      await financeApi.deleteDebt(spaceId, d.id);
      reload();
    } catch (e) {
      showMessage("Gagal menghapus", formErrorMessage(e));
    } finally {
      setDeleting(null);
    }
  }

  const isDebtTarget = target?.type === "DEBT";

  return (
    <Screen
      refreshing={refreshing}
      onRefresh={refresh}
      footer={
        canCreate ? (
          <SaveButton
            title="Tambah catatan"
            onPress={() => router.push("/debts/new")}
          />
        ) : undefined
      }
    >
      <ScreenHeader title="Utang & Piutang" subtitle={active?.name} />

      {loading ? (
        <Loading />
      ) : error && !data ? (
        <InlineState
          icon="cloud-offline-outline"
          title="Gagal memuat data"
          body={error.message}
          action={{ label: "Coba lagi", onPress: retry, variant: "ghost" }}
        />
      ) : items.length === 0 ? (
        <InlineState
          icon="swap-horizontal-outline"
          title="Belum ada catatan"
          body="Catat utang yang harus dibayar atau piutang yang akan diterima, lalu cicil dan pantau sisanya."
        />
      ) : (
        <>
          <View style={styles.summary}>
            <View style={styles.stat}>
              <Text style={styles.statLabel}>Total utang</Text>
              <Text
                style={[styles.statValue, { color: c.error }]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {formatMoney(summary?.totalDebt ?? 0)}
              </Text>
            </View>
            <View style={styles.statLine} />
            <View style={styles.stat}>
              <Text style={styles.statLabel}>Total piutang</Text>
              <Text
                style={styles.statValue}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {formatMoney(summary?.totalReceivable ?? 0)}
              </Text>
            </View>
          </View>

          <View style={styles.stack}>
            {items.map((d) => (
              <DebtCard
                key={d.id}
                debt={d}
                canManage={d.createdById === user?.id || isAdmin}
                deleting={deleting === d.id}
                onPay={() => openPay(d)}
                onDelete={() => remove(d)}
              />
            ))}
          </View>
        </>
      )}

      <BottomSheet
        visible={!!target}
        onClose={closeSheet}
        title={isDebtTarget ? "Bayar utang" : "Terima pembayaran"}
        subtitle={
          target
            ? `${target.counterpartyName} · sisa ${formatMoney(target.remaining)}`
            : undefined
        }
      >
        <Text style={styles.sheetLabel}>
          {isDebtTarget ? "Bayar dari dompet" : "Masuk ke dompet"}
        </Text>
        <View style={styles.walletList} accessibilityRole="radiogroup">
          {walletList.map((w) => {
            const selected = w.id === walletId;
            return (
              <Pressable
                key={w.id}
                onPress={() => {
                  setWalletId(w.id);
                  setPayError(undefined);
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                style={({ pressed }) => [
                  styles.walletRow,
                  selected && styles.walletRowActive,
                  pressed && { opacity: 0.8 },
                ]}
              >
                <WalletGlyph type={w.type} size={28} />
                <View style={{ flex: 1 }}>
                  <Text
                    style={[
                      styles.walletName,
                      selected && { color: c.primary },
                    ]}
                    numberOfLines={1}
                  >
                    {w.name}
                  </Text>
                  <Text style={styles.walletBalance} numberOfLines={1}>
                    {formatMoney(w.balance)}
                  </Text>
                </View>
                <Ionicons
                  name={selected ? "checkmark-circle" : "ellipse-outline"}
                  size={22}
                  color={selected ? c.primary : c.line}
                />
              </Pressable>
            );
          })}
        </View>

        <InputField
          label="Nominal"
          prefix="Rp"
          placeholder="0"
          value={groupThousands(digitsOnly(amountText))}
          onChangeText={(v) => {
            setAmountText(digitsOnly(v));
            setPayError(undefined);
          }}
          error={payError}
          keyboardType="number-pad"
          inputMode="numeric"
          maxLength={16}
        />
        <InputField
          label="Termasuk bunga (opsional)"
          prefix="Rp"
          placeholder="0"
          value={groupThousands(digitsOnly(interestText))}
          onChangeText={(v) => {
            setInterestText(digitsOnly(v));
            setPayError(undefined);
          }}
          keyboardType="number-pad"
          inputMode="numeric"
          maxLength={16}
        />
        <SaveButton
          title="Simpan"
          onPress={submitPayment}
          loading={submitting}
        />
      </BottomSheet>
    </Screen>
  );
}

const createStyles = (c: Colors) =>
  StyleSheet.create({
    stack: { gap: space.sm + 4 },
    summary: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: space.md,
      paddingHorizontal: space.sm,
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    stat: { flex: 1, alignItems: "center", gap: 2, paddingHorizontal: 4 },
    statLabel: { fontSize: 11, color: c.muted },
    statValue: { fontSize: 14, fontWeight: "700", color: c.ink },
    statLine: {
      width: StyleSheet.hairlineWidth,
      alignSelf: "stretch",
      backgroundColor: c.line,
    },
    card: {
      padding: space.md,
      gap: space.sm + 2,
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    top: { flexDirection: "row", alignItems: "center", gap: space.md - 2 },
    iconBox: {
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
    remaining: {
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
    actionBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      minHeight: 36,
      borderRadius: R,
      borderWidth: 1.5,
      borderColor: c.primary,
      backgroundColor: c.paper,
    },
    actionText: { fontSize: 13, fontWeight: "600", color: c.primary },

    sheetLabel: { fontSize: 14, fontWeight: "600", color: c.ink },
    walletList: { gap: space.sm },
    walletRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: space.sm + 2,
      padding: space.sm + 2,
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    walletRowActive: { borderColor: c.primary, backgroundColor: c.paper },
    walletName: { fontSize: 14, fontWeight: "600", color: c.ink },
    walletBalance: { fontSize: 12, color: c.muted },
  });
