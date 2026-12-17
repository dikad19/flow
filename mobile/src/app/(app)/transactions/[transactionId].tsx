import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { categoryLabel } from "../../../components/CategoryGlyph";
import {
  confirmAction,
  DangerButton,
  ErrorState,
  Loading,
  Screen,
  ScreenHeader,
  showMessage,
} from "../../../components/SpaceUI";
import { useAuth } from "../../../lib/auth";
import { financeApi, TX_TYPE_LABEL } from "../../../lib/finance";
import { useSpaces } from "../../../lib/SpaceContext";
import { hasRole } from "../../../lib/spaces";
import {
  space,
  useColors,
  useThemedStyles,
  withAlpha,
  type Colors,
} from "../../../lib/theme";
import { useLoad } from "../../../lib/useLoad";
import { formErrorMessage } from "../../../lib/validation";
import { formatDateTime } from "../../../lib/format";
import { usePrivacy } from "../../../lib/privacy";

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>["name"];
// Sama dengan layar lain
const R = 6;
const TYPE_ICON: Record<string, IconName> = {
  INCOME: "arrow-down",
  EXPENSE: "arrow-up",
  TRANSFER: "swap-horizontal",
};

export default function TransactionDetailScreen() {
  const { t } = useTranslation();
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const { transactionId } = useLocalSearchParams<{ transactionId: string }>();
  const { active } = useSpaces();
  const spaceId = active?.id ?? null;
  const [deleting, setDeleting] = useState(false);
  const { user } = useAuth();
  const { money } = usePrivacy();

  const {
    data: tx,
    error,
    loading,
    retry,
  } = useLoad(
    () =>
      spaceId
        ? financeApi.transaction(spaceId, transactionId)
        : Promise.resolve(null),
    [spaceId, transactionId],
  );

  if (loading) {
    return (
      <Screen>
        <ScreenHeader title={t("txDetail.title")} />
        <Loading />
      </Screen>
    );
  }
  if (!tx || !spaceId) {
    return (
      <Screen>
        <ScreenHeader title={t("txDetail.title")} />
        <ErrorState
          message={
            error?.status === 404
              ? t("txDetail.notFound")
              : (error?.message ?? t("transactions.loadError"))
          }
          onRetry={error?.status === 404 ? undefined : retry}
        />
      </Screen>
    );
  }

  const txId = tx.id;
  const canDelete =
    !!active &&
    hasRole(active.role, "MEMBER") &&
    (tx.createdBy.id === user?.id || hasRole(active.role, "ADMIN"));
  const sign = tx.type === "EXPENSE" ? "-" : tx.type === "INCOME" ? "+" : "";
  const color =
    tx.type === "INCOME"
      ? colors.positive
      : tx.type === "EXPENSE"
        ? colors.ink
        : colors.muted;
  const isPrivate = tx.visibility === "PRIVATE";

  async function onDelete() {
    const ok = await confirmAction(
      t("txDetail.deleteTitle"),
      t("txDetail.deleteBody"),
      t("txDetail.deleteAction"),
    );
    if (!ok || !spaceId) return;
    setDeleting(true);
    try {
      await financeApi.deleteTransaction(spaceId, txId);
      router.back();
    } catch (e) {
      showMessage(t("txDetail.deleteFail"), formErrorMessage(e));
      setDeleting(false);
    }
  }

  const rows: [string, string][] = [];
  if (tx.category) {
    rows.push([t("addTx.category"), categoryLabel(tx.category.name)]);
  }
  rows.push([t("addTx.date"), formatDateTime(tx.date)]);
  if (tx.fee > 0) rows.push([t("txDetail.fee"), money(tx.fee)]);
  rows.push([
    t("txDetail.createdBy"),
    tx.createdBy.name ?? `@${tx.createdBy.username}`,
  ]);

  return (
    <Screen
      padH={15}
      footer={
        canDelete ? (
          <DangerButton
            title={t("txDetail.deleteButton")}
            onPress={onDelete}
            loading={deleting}
          />
        ) : undefined
      }
    >
      <ScreenHeader title={tx.title} />

      {/* Ringkasan: tanpa kartu */}
      <View style={styles.hero}>
        <View
          style={[styles.iconWrap, { backgroundColor: withAlpha(color, 0.1) }]}
        >
          <MaterialCommunityIcons
            name={TYPE_ICON[tx.type] ?? "swap-horizontal"}
            size={20}
            color={color}
          />
        </View>
        <Text style={styles.typeLabel}>
          {t(`addTx.types.${tx.type}`, {
            defaultValue: TX_TYPE_LABEL[tx.type],
          })}
        </Text>
        <Text
          style={[styles.amount, { color }]}
          accessibilityLabel={t("txDetail.amountA11y")}
        >
          {sign}
          {money(tx.amount)}
        </Text>

        <View style={styles.walletPill}>
          {tx.type === "TRANSFER" ? (
            <>
              <Text style={styles.walletName} numberOfLines={1}>
                {tx.wallet.name}
              </Text>
              <MaterialCommunityIcons
                name="arrow-right"
                size={12}
                color={colors.muted}
              />
              <Text style={styles.walletName} numberOfLines={1}>
                {tx.toWallet?.name ?? "?"}
              </Text>
            </>
          ) : (
            <Text style={styles.walletName} numberOfLines={1}>
              {tx.wallet.name}
            </Text>
          )}
        </View>
      </View>

      {/* Detail: satu baris satu latar lembut */}
      <View style={styles.list}>
        {rows.map(([label, value]) => (
          <View key={label} style={styles.row}>
            <Text style={styles.label}>{label}</Text>
            <Text style={styles.value} numberOfLines={2}>
              {value}
            </Text>
          </View>
        ))}

        <View style={styles.row}>
          <Text style={styles.label}>{t("txDetail.visibleTo")}</Text>
          <View style={styles.visibility}>
            <Text style={styles.value}>
              {isPrivate ? t("txDetail.onlyYou") : t("txDetail.allMembers")}
            </Text>
          </View>
        </View>

        {tx.note ? (
          <View style={styles.noteBlock}>
            <Text style={styles.label}>{t("txDetail.note")}</Text>
            <Text style={styles.note}>{tx.note}</Text>
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

const createStyles = (c: Colors) =>
  StyleSheet.create({
    hero: {
      alignItems: "center",
      gap: 4,
      paddingVertical: space.md,
    },
    iconWrap: {
      width: 44,
      height: 44,
      borderRadius: R,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 6,
    },
    typeLabel: { fontSize: 12, color: c.muted, fontWeight: "500" },
    amount: {
      fontSize: 24,
      lineHeight: 38,
      fontWeight: "700",
      letterSpacing: -0.5,
      textAlign: "center",
      fontVariant: ["tabular-nums"],
    },
    walletPill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginTop: 8,
      maxWidth: "100%",
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: R - 2,
      backgroundColor: c.paper,
    },
    walletName: { fontSize: 12, color: c.muted, flexShrink: 1 },

    list: { gap: 6 },
    row: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: space.md,
      minHeight: 48,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: R,
      backgroundColor: c.paper,
    },
    label: { fontSize: 13, color: c.muted },
    value: {
      fontSize: 13,
      color: c.ink,
      fontWeight: "500",
      flexShrink: 1,
      textAlign: "right",
    },
    visibility: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      flexShrink: 1,
    },

    noteBlock: {
      gap: 6,
      paddingHorizontal: 14,
      paddingVertical: 12,
      borderRadius: R,
      backgroundColor: c.paper,
    },
    note: { fontSize: 13, lineHeight: 20, color: c.ink },
  });
