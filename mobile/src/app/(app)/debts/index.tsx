import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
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

/** Tanggal jatuh tempo mengikuti bahasa aktif. */
function formatDue(iso: string, lang: string) {
  const d = new Date(iso);
  return d.toLocaleDateString(lang.startsWith("id") ? "id-ID" : "en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** Label jenis mengikuti bahasa aktif; fallback ke label bawaan. */
function useTypeLabel() {
  const { t } = useTranslation();
  return (type: Debt["type"]) =>
    t(`debts.type.${type}`, { defaultValue: DEBT_TYPE_LABEL[type] });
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
  const { t, i18n } = useTranslation();
  const typeLabel = useTypeLabel();
  const c = useColors();
  const styles = useThemedStyles(createStyles);
  const isDebt = debt.type === "DEBT";
  const done = debt.status === "PAID" || debt.status === "FORGIVEN";
  const overdue = debt.status === "OVERDUE";
  const pct = Math.round(debt.ratio * 100);
  const color = overdue ? c.error : c.primary;
  const nameOpts = {
    name: debt.counterpartyName,
    interpolation: { escapeValue: false },
  };

  const statusText =
    debt.status === "PAID"
      ? t("debts.status.paid")
      : debt.status === "FORGIVEN"
        ? t("debts.status.forgiven")
        : overdue
          ? t("debts.status.overdue")
          : debt.dueDate
            ? t("debts.status.due", {
                date: formatDue(debt.dueDate, i18n.language ?? "id"),
              })
            : t("debts.status.active");

  return (
    <View
      style={styles.card}
      accessible
      accessibilityLabel={t("debts.cardA11y", {
        ...nameOpts,
        type: typeLabel(debt.type),
        pct,
      })}
    >
      <View style={styles.top}>
        <View style={styles.iconBox}>
          <MaterialCommunityIcons
            name={isDebt ? "arrow-up" : "arrow-down"}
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
            {typeLabel(debt.type)} - {statusText}
          </Text>
        </View>
        {canManage ? (
          <Pressable
            hitSlop={8}
            disabled={deleting}
            onPress={onDelete}
            accessibilityRole="button"
            accessibilityLabel={t("debts.deleteA11y", nameOpts)}
            style={({ pressed }) => [
              styles.iconBtn,
              pressed && { opacity: 0.6 },
            ]}
          >
            {deleting ? (
              <ActivityIndicator size="small" color={c.muted} />
            ) : (
              <MaterialCommunityIcons
                name="trash-can-outline"
                size={18}
                color={c.muted}
              />
            )}
          </Pressable>
        ) : null}
      </View>

      <View style={styles.amountRow}>
        <Text style={styles.remaining} numberOfLines={1} adjustsFontSizeToFit>
          {formatMoney(debt.remaining)}
        </Text>
        <Text style={styles.limit} numberOfLines={1}>
          {t("debts.remainingOf", { amount: formatMoney(debt.principal) })}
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
          {isDebt
            ? t("debts.progressPaid", { pct })
            : t("debts.progressReceived", { pct })}
        </Text>
        {debt.installmentAmount ? (
          <Text style={styles.foot}>
            {t("debts.installment", {
              amount: formatMoney(debt.installmentAmount),
            })}
          </Text>
        ) : null}
      </View>

      {canManage && !done ? (
        <Pressable
          onPress={onPay}
          accessibilityRole="button"
          accessibilityLabel={
            isDebt
              ? t("debts.payA11y", nameOpts)
              : t("debts.receiveA11y", nameOpts)
          }
          style={({ pressed }) => [
            styles.actionBtn,
            pressed && { opacity: 0.8 },
          ]}
        >
          <MaterialCommunityIcons name="cash" size={16} color={c.primary} />
          <Text style={styles.actionText}>
            {isDebt ? t("debts.payButton") : t("debts.receiveButton")}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export default function DebtsScreen() {
  const { t } = useTranslation();
  const typeLabel = useTypeLabel();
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

    if (!walletId) return setPayError(t("debts.errWallet"));
    if (amount <= 0) return setPayError(t("debts.errAmount"));
    if (interestPart >= amount) {
      return setPayError(t("debts.errInterest"));
    }
    if (amount - interestPart > target.remaining) {
      return setPayError(t("debts.errExceeds"));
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
      t("debts.confirmTitle", { type: typeLabel(d.type).toLowerCase() }),
      t("debts.confirmBody", {
        name: d.counterpartyName,
        interpolation: { escapeValue: false },
      }),
      t("debts.confirmAction"),
    );
    if (!ok) return;
    setDeleting(d.id);
    try {
      await financeApi.deleteDebt(spaceId, d.id);
      reload();
    } catch (e) {
      showMessage(t("debts.failTitle"), formErrorMessage(e));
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
            title={t("debts.add")}
            onPress={() => router.push("/debts/new")}
          />
        ) : undefined
      }
    >
      <ScreenHeader title={t("debts.title")} subtitle={active?.name} />

      {loading ? (
        <Loading />
      ) : error && !data ? (
        <InlineState
          icon="cloud-off-outline"
          title={t("debts.loadError")}
          body={error.message}
          action={{
            label: t("common.retry"),
            onPress: retry,
            variant: "ghost",
          }}
        />
      ) : items.length === 0 ? (
        <InlineState
          icon="swap-horizontal"
          title={t("debts.empty.title")}
          body={t("debts.empty.body")}
        />
      ) : (
        <>
          <View style={styles.summary}>
            <View style={styles.stat}>
              <Text style={styles.statLabel}>{t("debts.totalDebt")}</Text>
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
              <Text style={styles.statLabel}>{t("debts.totalReceivable")}</Text>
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
        title={isDebtTarget ? t("debts.payTitle") : t("debts.receiveTitle")}
        subtitle={
          target
            ? t("debts.sheetSubtitle", {
                name: target.counterpartyName,
                amount: formatMoney(target.remaining),
                interpolation: { escapeValue: false },
              })
            : undefined
        }
      >
        <Text style={styles.sheetLabel}>
          {isDebtTarget ? t("debts.fromWallet") : t("debts.toWallet")}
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
                <MaterialCommunityIcons
                  name={selected ? "check-circle" : "circle-outline"}
                  size={22}
                  color={selected ? c.primary : c.line}
                />
              </Pressable>
            );
          })}
        </View>

        <InputField
          label={t("debts.amount")}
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
          label={t("debts.interest")}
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
          title={t("common.save")}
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
