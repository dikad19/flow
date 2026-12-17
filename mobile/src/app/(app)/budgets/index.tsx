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
import {
  categoryLabel,
  CategoryIconName,
  Glyph,
} from "../../../components/CategoryGlyph";
import { SaveButton } from "../../../components/FormKit";
import { InlineState } from "../../../components/InlineState";
import {
  confirmAction,
  Loading,
  Screen,
  ScreenHeader,
  showMessage,
} from "../../../components/SpaceUI";
import {
  BUDGET_PERIOD_LABEL,
  financeApi,
  type Budget,
  type BudgetStatus,
} from "../../../lib/finance";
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
import { usePrivacy } from "../../../lib/privacy";
// Sama dengan layar Dompet
const R = 4;
const WARN = "#F79009";

function BudgetCard({
  budget,
  canManage,
  deleting,
  onDelete,
}: {
  budget: Budget;
  canManage: boolean;
  deleting: boolean;
  onDelete: () => void;
}) {
  const { t } = useTranslation();
  const c = useColors();
  const styles = useThemedStyles(createStyles);

  const tone: Record<BudgetStatus, string> = {
    OK: c.primary,
    WARNING: WARN,
    OVER: c.error,
  };
  const { money } = usePrivacy();
  const color = tone[budget.status];
  const pct = Math.round(budget.ratio * 100);
  const over = budget.remaining < 0;
  const title = budget.category
    ? categoryLabel(budget.category.name)
    : budget.nonEssentialOnly
      ? t("budgets.nonEssential")
      : t("budgets.allExpenses");
  // Label periode mengikuti bahasa aktif; fallback ke label bawaan
  const periodLabel = t(`budgets.period.${budget.period}`, {
    defaultValue: BUDGET_PERIOD_LABEL[budget.period],
  });
  return (
    <View
      style={styles.card}
      accessible
      accessibilityLabel={t("budgets.cardA11y", {
        title,
        pct,
        interpolation: { escapeValue: false },
      })}
    >
      <View style={styles.top}>
        <Glyph
          name={
            budget.category
              ? CategoryIconName(budget.category.icon)
              : budget.nonEssentialOnly
                ? "shopping-outline"
                : "chart-donut"
          }
          size={40}
        />
        <View style={styles.body}>
          <Text style={styles.name} numberOfLines={1}>
            {title}
          </Text>
          <Text style={styles.meta} numberOfLines={1}>
            {periodLabel}
          </Text>
        </View>
        {canManage ? (
          <Pressable
            hitSlop={8}
            disabled={deleting}
            onPress={onDelete}
            accessibilityRole="button"
            accessibilityLabel={t("budgets.deleteA11y", {
              title,
              interpolation: { escapeValue: false },
            })}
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
        <Text style={styles.spent} numberOfLines={1} adjustsFontSizeToFit>
          {money(budget.spent)}
        </Text>
        <Text style={styles.limit} numberOfLines={1}>
          {t("budgets.ofAmount", { amount: money(budget.amount) })}
        </Text>
      </View>

      <View style={styles.track}>
        <View
          style={[
            styles.fill,
            {
              width: `${Math.min(1, budget.ratio) * 100}%`,
              backgroundColor: color,
            },
          ]}
        />
      </View>

      <View style={styles.footRow}>
        <Text style={[styles.foot, { color }]}>
          {t("budgets.used", { pct })}
        </Text>
        <Text style={[styles.foot, over && { color: c.error }]}>
          {over
            ? t("budgets.overBy", { amount: money(-budget.remaining) })
            : t("budgets.remaining", {
                amount: money(budget.remaining),
              })}
        </Text>
      </View>
    </View>
  );
}

export default function BudgetsScreen() {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const { active } = useSpaces();
  const spaceId = active?.id ?? null;
  const [deleting, setDeleting] = useState<string | null>(null);

  const { data, error, loading, refreshing, refresh, reload, retry } = useLoad(
    () => (spaceId ? financeApi.budgets(spaceId) : Promise.resolve(null)),
    [spaceId],
  );

  const canManage = !!active && hasRole(active.role, "ADMIN");
  const budgets = data ?? [];

  async function remove(b: Budget) {
    if (!spaceId) return;
    const ok = await confirmAction(
      t("budgets.confirmTitle"),
      t("budgets.confirmBody", {
        name: b.name,
        interpolation: { escapeValue: false },
      }),
      t("budgets.confirmAction"),
    );
    if (!ok) return;
    setDeleting(b.id);
    try {
      await financeApi.deleteBudget(spaceId, b.id);
      reload();
    } catch (e) {
      showMessage(t("budgets.failTitle"), formErrorMessage(e));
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
            title={t("budgets.add")}
            onPress={() => router.push("/budgets/new")}
          />
        ) : undefined
      }
    >
      <ScreenHeader title={t("budgets.title")} subtitle={active?.name} />

      {loading ? (
        <Loading />
      ) : error && !data ? (
        <InlineState
          icon="cloud-off-outline"
          title={t("budgets.loadError")}
          body={error.message}
          action={{
            label: t("common.retry"),
            onPress: retry,
            variant: "ghost",
          }}
        />
      ) : budgets.length === 0 ? (
        <InlineState
          icon="chart-pie-outline"
          title={t("budgets.empty.title")}
          body={
            canManage
              ? t("budgets.empty.bodyManage")
              : t("budgets.empty.bodyView")
          }
        />
      ) : (
        <View style={styles.stack}>
          {budgets.map((b) => (
            <BudgetCard
              key={b.id}
              budget={b}
              canManage={canManage}
              deleting={deleting === b.id}
              onDelete={() => remove(b)}
            />
          ))}
        </View>
      )}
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
    amountRow: {
      flexDirection: "row",
      alignItems: "baseline",
      gap: 6,
    },
    spent: {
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
  });
