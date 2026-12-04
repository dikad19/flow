import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import type { ComponentProps } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  Divider,
  MonthStepper,
  SpaceSwitcher,
  TxRow,
} from "../../../components/FinanceUI";
import { InlineState } from "../../../components/InlineState";
import { MonthSummary } from "../../../components/MonthSummary";
import { Screen } from "../../../components/SpaceUI";
import { TxSkeleton } from "../../../components/TxSkeleton";
import { financeApi, Tx, TxType } from "../../../lib/finance";
import { dayKey, dayLabel, formatMoney, monthRange } from "../../../lib/format";
import { useSpaces } from "../../../lib/SpaceContext";
import { hasRole } from "../../../lib/spaces";
import {
  space,
  useColors,
  useThemedStyles,
  type Colors,
} from "../../../lib/theme";
import { useLoad } from "../../../lib/useLoad";

const R = 6;
const BTN_H = 32;
const RETRY_H = 36;

type IconName = ComponentProps<typeof Ionicons>["name"];
type Filter = "ALL" | TxType;

// Label diambil dari i18n: transactions.filters.<key>
const FILTERS: { key: Filter; icon: IconName }[] = [
  { key: "ALL", icon: "apps-outline" },
  { key: "EXPENSE", icon: "arrow-up-outline" },
  { key: "INCOME", icon: "arrow-down-outline" },
  { key: "TRANSFER", icon: "swap-horizontal-outline" },
];

function FilterBar({
  value,
  onChange,
}: {
  value: Filter;
  onChange: (f: Filter) => void;
}) {
  const { t } = useTranslation();
  const c = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View
      style={styles.filterBar}
      accessibilityRole="radiogroup"
      accessibilityLabel={t("transactions.filterA11y")}
    >
      {FILTERS.map((f) => {
        const selected = f.key === value;
        const label = t(`transactions.filters.${f.key}`);
        return (
          <Pressable
            key={f.key}
            onPress={() => onChange(f.key)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={label}
            style={({ pressed }) => [
              styles.filterItem,
              selected && styles.filterItemActive,
              pressed && !selected && { opacity: 0.7 },
            ]}
          >
            <Ionicons
              name={f.icon}
              size={14}
              color={selected ? c.onPrimary : c.muted}
            />
            <Text
              style={[styles.filterLabel, selected && styles.filterLabelActive]}
              numberOfLines={1}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function AddButton({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  const c = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t("addTx.title")}
      hitSlop={6}
      style={({ pressed }) => [styles.addBtn, pressed && { opacity: 0.7 }]}
    >
      <Ionicons name="add" size={18} color={c.onPrimary} />
    </Pressable>
  );
}

function RetryButton({
  title,
  onPress,
}: {
  title: string;
  onPress: () => void;
}) {
  const c = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.retryBtn, pressed && { opacity: 0.7 }]}
    >
      <Ionicons name="refresh-outline" size={16} color={c.ink} />
      <Text style={styles.retryText}>{title}</Text>
    </Pressable>
  );
}

export default function TransactionsScreen() {
  const { t } = useTranslation();
  const c = useColors();
  const styles = useThemedStyles(createStyles);

  const { active } = useSpaces();
  const [offset, setOffset] = useState(0);
  const [filter, setFilter] = useState<Filter>("ALL");
  const { from, to } = monthRange(offset);
  const spaceId = active?.id ?? null;
  const type = filter === "ALL" ? undefined : filter;

  const { data, error, loading, refreshing, refresh, retry } = useLoad(
    () =>
      spaceId
        ? financeApi.transactions(spaceId, { from, to, type })
        : Promise.resolve(null),
    [spaceId, offset, filter],
  );

  const summary = useLoad(
    () =>
      spaceId ? financeApi.dashboard(spaceId, from, to) : Promise.resolve(null),
    [spaceId, offset],
  );

  const [more, setMore] = useState<Tx[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState(false);
  const busy = useRef(false);

  useEffect(() => {
    setMore([]);
    setCursor(data?.nextCursor ?? null);
    setMoreError(false);
  }, [data]);

  async function loadMore() {
    if (!spaceId || !cursor || busy.current) return;
    busy.current = true;
    setLoadingMore(true);
    setMoreError(false);
    try {
      const page = await financeApi.transactions(spaceId, {
        from,
        to,
        type,
        cursor,
      });
      setMore((prev) => [...prev, ...page.items]);
      setCursor(page.nextCursor);
    } catch {
      setMoreError(true);
    } finally {
      busy.current = false;
      setLoadingMore(false);
    }
  }

  function onScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    if (!cursor || moreError) return;
    const { contentOffset, layoutMeasurement, contentSize } = e.nativeEvent;
    if (
      contentOffset.y + layoutMeasurement.height >=
      contentSize.height - 320
    ) {
      loadMore();
    }
  }

  const groups = useMemo(() => {
    const items = [...(data?.items ?? []), ...more];
    const map = new Map<string, Tx[]>();
    for (const tx of items) {
      const key = dayKey(new Date(tx.date));
      map.set(key, [...(map.get(key) ?? []), tx]);
    }
    return [...map.entries()].map(([key, txs]) => ({
      key,
      txs,
      net: txs.reduce(
        (sum, t) =>
          sum +
          (t.type === "INCOME"
            ? t.amount
            : t.type === "EXPENSE"
              ? -t.amount
              : 0),
        0,
      ),
      hasFlow: txs.some((t) => t.type !== "TRANSFER"),
    }));
  }, [data, more]);

  const currency = summary.data?.currency ?? "IDR";
  const showAuthor = !!active && active.type !== "PERSONAL";
  const canAdd = !!active && hasRole(active.role, "MEMBER");
  const filtered = filter !== "ALL";
  const reachedEnd = groups.length > 0 && !cursor && !loadingMore && !moreError;

  return (
    <Screen
      edges={["top"]}
      refreshing={refreshing || summary.refreshing}
      onRefresh={() => {
        refresh();
        summary.refresh();
      }}
      onScroll={onScroll}
      stickyHeader={
        <View style={styles.headerRow}>
          <Text style={styles.title} accessibilityRole="header">
            {t("transactions.title")}
          </Text>
          <View style={styles.headerActions}>
            <SpaceSwitcher variant="pill" />
            {canAdd ? <AddButton onPress={() => router.push("/add")} /> : null}
          </View>
        </View>
      }
    >
      <MonthStepper from={from} offset={offset} onChange={setOffset} />
      <MonthSummary data={summary.data} loading={summary.loading} />

      <View style={styles.list}>
        <FilterBar value={filter} onChange={setFilter} />

        {loading ? (
          <TxSkeleton />
        ) : error && !data ? (
          <InlineState
            icon="cloud-offline-outline"
            title={t("transactions.loadError")}
            body={error.message}
            action={{
              label: t("common.retry"),
              onPress: retry,
              variant: "ghost",
            }}
          />
        ) : groups.length === 0 ? (
          <InlineState
            icon={filtered ? "funnel-outline" : "receipt-outline"}
            title={
              filtered
                ? t("transactions.empty.filteredTitle")
                : t("transactions.empty.title")
            }
            body={
              filtered
                ? t("transactions.empty.filteredBody")
                : t("transactions.empty.body")
            }
            action={
              filtered
                ? {
                    label: t("transactions.empty.showAll"),
                    onPress: () => setFilter("ALL"),
                    variant: "ghost",
                  }
                : canAdd
                  ? {
                      label: t("addTx.title"),
                      onPress: () => router.push("/add"),
                    }
                  : undefined
            }
          />
        ) : (
          <>
            {groups.map((g, i) => {
              const partial = i === groups.length - 1 && !!cursor;
              const showTotal = g.hasFlow && !partial;
              const sign = g.net > 0 ? "+" : g.net < 0 ? "-" : "";
              return (
                <View key={g.key} style={styles.group}>
                  <View style={styles.groupHeader}>
                    <View style={styles.dayWrap}>
                      <Text style={styles.day} numberOfLines={1}>
                        {dayLabel(g.key)}
                      </Text>
                    </View>
                    {showTotal ? (
                      <Text
                        style={[
                          styles.dayTotal,
                          g.net > 0 && { color: c.primary },
                        ]}
                      >
                        {sign}
                        {formatMoney(Math.abs(g.net), currency)}
                      </Text>
                    ) : null}
                  </View>
                  <View style={styles.txList}>
                    {g.txs.map((tx) => (
                      <View key={tx.id} style={styles.txCard}>
                        <TxRow
                          tx={tx}
                          currency={currency}
                          showAuthor={showAuthor}
                          onPress={() =>
                            router.push({
                              pathname: "/transactions/[transactionId]",
                              params: { transactionId: tx.id },
                            })
                          }
                        />
                      </View>
                    ))}
                  </View>
                </View>
              );
            })}

            {loadingMore ? (
              <View style={styles.footer}>
                <ActivityIndicator color={c.primary} />
              </View>
            ) : moreError ? (
              <RetryButton
                title={t("transactions.moreError")}
                onPress={loadMore}
              />
            ) : reachedEnd ? (
              <View style={styles.footer}>
                <Text style={styles.endText}>{t("transactions.allShown")}</Text>
              </View>
            ) : null}
          </>
        )}
      </View>
    </Screen>
  );
}

/** Didefinisikan di level module supaya useThemedStyles (useMemo) stabil. */
const createStyles = (c: Colors) =>
  StyleSheet.create({
    headerRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: space.sm + 2,
    },
    headerActions: {
      flexDirection: "row",
      alignItems: "center",
      gap: space.sm,
    },
    title: {
      fontSize: 16,
      lineHeight: 28,
      fontWeight: "500",
      letterSpacing: -0.3,
      color: c.ink,
    },
    addBtn: {
      width: 28,
      height: 28,
      borderRadius: 4,
      backgroundColor: c.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    list: { gap: space.md },
    filterBar: {
      flexDirection: "row",
      gap: 2,
      padding: 4,
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    txList: { gap: 6 },
    txCard: {
      paddingHorizontal: space.md,
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
      overflow: "hidden",
    },
    filterItem: {
      flex: 1,
      minHeight: BTN_H - 0,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 4,
      paddingHorizontal: 4,
      borderRadius: R - 2,
    },
    filterItemActive: { backgroundColor: c.primary },
    filterLabel: { fontSize: 12, fontWeight: "500", color: c.muted },
    filterLabelActive: { color: c.onPrimary, fontWeight: "600" },
    group: { gap: space.sm },
    groupHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: space.sm,
      paddingHorizontal: 2,
    },
    dayWrap: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    day: { flexShrink: 1, fontSize: 14, fontWeight: "600", color: c.ink },
    dayTotal: { fontSize: 12, fontWeight: "600", color: c.muted },
    card: {
      paddingHorizontal: space.md,
      paddingVertical: 2,
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    footer: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingVertical: space.md,
    },
    endText: { fontSize: 12, color: c.muted },
    retryBtn: {
      minHeight: RETRY_H,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
      paddingHorizontal: space.md,
    },
    retryText: { fontSize: 13, fontWeight: "500", color: c.ink },
  });
