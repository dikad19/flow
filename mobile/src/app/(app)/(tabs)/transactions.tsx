import { MaterialCommunityIcons } from "@expo/vector-icons";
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
  TextInput,
  View,
} from "react-native";
import { SpaceSwitcher, TxRow } from "../../../components/FinanceUI";
import { MonthPicker } from "../../../components/MonthPicker";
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
import { useDebounced } from "../../../lib/useDebounced";
import { useLoad } from "../../../lib/useLoad";
import { BottomSheet } from "../../../components/BottomSheet";
import { usePrivacy } from "../../../lib/privacy";
import { PrivacyToggle } from "../../../components/PrivacyToggle";
import Animated, { FadeInDown } from "react-native-reanimated";

const R = 6;
const BTN_H = 32;
const RETRY_H = 36;

type IconName = ComponentProps<typeof MaterialCommunityIcons>["name"];
type Filter = "ALL" | TxType;

const FILTERS: { key: Filter; icon: IconName }[] = [
  { key: "ALL", icon: "apps" },
  { key: "EXPENSE", icon: "arrow-up" },
  { key: "INCOME", icon: "arrow-down" },
  { key: "TRANSFER", icon: "swap-horizontal" },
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
            <MaterialCommunityIcons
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

function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        styles.chip,
        selected && styles.chipActive,
        pressed && !selected && { opacity: 0.7 },
      ]}
    >
      <Text
        style={[styles.chipText, selected && styles.chipTextActive]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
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
      <MaterialCommunityIcons name="plus" size={18} color={c.onPrimary} />
    </Pressable>
  );
}

function MoreButton({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  const c = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t("transactions.more", { defaultValue: "Lainnya" })}
      hitSlop={6}
      style={({ pressed }) => [styles.moreBtn, pressed && { opacity: 0.7 }]}
    >
      <MaterialCommunityIcons name="dots-horizontal" size={18} color={c.ink} />
    </Pressable>
  );
}

function RetryButton({
  title,
  onPress,
  icon = "refresh",
}: {
  title: string;
  onPress: () => void;
  icon?: IconName;
}) {
  const c = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.retryBtn, pressed && { opacity: 0.7 }]}
    >
      <MaterialCommunityIcons name={icon} size={16} color={c.ink} />
      <Text style={styles.retryText}>{title}</Text>
    </Pressable>
  );
}

export default function TransactionsScreen() {
  const { t } = useTranslation();
  const c = useColors();
  const styles = useThemedStyles(createStyles);
  const { money } = usePrivacy();
  const { active } = useSpaces();
  const [menuOpen, setMenuOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [offset, setOffset] = useState(0);
  const [filter, setFilter] = useState<Filter>("ALL");
  const [search, setSearch] = useState("");
  const [walletId, setWalletId] = useState<string | undefined>();
  const [categoryId, setCategoryId] = useState<string | undefined>();

  const { from, to } = monthRange(offset);
  const spaceId = active?.id ?? null;
  const type = filter === "ALL" ? undefined : filter;
  const q = useDebounced(search.trim(), 400) || undefined;

  // Ganti space → reset filter yang spesifik per-space
  useEffect(() => {
    setWalletId(undefined);
    setCategoryId(undefined);
  }, [spaceId]);

  const { data, error, loading, refreshing, refresh, retry } = useLoad(
    () =>
      spaceId
        ? financeApi.transactions(spaceId, {
            from,
            to,
            type,
            q,
            walletId,
            categoryId,
          })
        : Promise.resolve(null),
    [spaceId, offset, filter, q, walletId, categoryId],
  );

  const summary = useLoad(
    () =>
      spaceId ? financeApi.dashboard(spaceId, from, to) : Promise.resolve(null),
    [spaceId, offset],
  );

  const wallets = useLoad(
    () => (spaceId ? financeApi.wallets(spaceId) : Promise.resolve(null)),
    [spaceId],
  );
  const categories = useLoad(
    () => (spaceId ? financeApi.categories(spaceId) : Promise.resolve(null)),
    [spaceId],
  );

  const categoryOptions = useMemo(
    () => (categories.data ?? []).filter((x) => !type || x.type === type),
    [categories.data, type],
  );

  const activeFilterCount = (walletId ? 1 : 0) + (categoryId ? 1 : 0);
  const filtered = filter !== "ALL" || !!q || activeFilterCount > 0;

  function resetFilters() {
    setFilter("ALL");
    setSearch("");
    setWalletId(undefined);
    setCategoryId(undefined);
  }

  const [more, setMore] = useState<Tx[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState(false);
  const busy = useRef(false);
  const epoch = useRef(0); // naik setiap kali halaman pertama berganti

  useEffect(() => {
    epoch.current += 1;
    busy.current = false;
    setLoadingMore(false);
    setMore([]);
    setCursor(data?.nextCursor ?? null);
    setMoreError(false);
  }, [data]);

  async function loadMore() {
    if (!spaceId || !cursor || busy.current) return;
    const myEpoch = epoch.current;
    busy.current = true;
    setLoadingMore(true);
    setMoreError(false);
    try {
      const page = await financeApi.transactions(spaceId, {
        from,
        to,
        type,
        q,
        walletId,
        categoryId,
        cursor,
      });
      if (myEpoch !== epoch.current) return; // filter/bulan sudah berganti, buang hasil
      setMore((prev) => [...prev, ...page.items]);
      setCursor(page.nextCursor);
    } catch {
      if (myEpoch === epoch.current) setMoreError(true);
    } finally {
      if (myEpoch === epoch.current) {
        busy.current = false;
        setLoadingMore(false);
      }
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
    const seen = new Set<string>();
    const items = [...(data?.items ?? []), ...more].filter((x) =>
      seen.has(x.id) ? false : (seen.add(x.id), true),
    );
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

  const reachedEnd = groups.length > 0 && !cursor && !loadingMore && !moreError;

  return (
    <Screen
      edges={["top"]}
      refreshing={refreshing || summary.refreshing}
      onRefresh={() => {
        refresh();
        summary.refresh();
        wallets.refresh();
        categories.refresh();
      }}
      onScroll={onScroll}
      stickyHeader={
        <View style={styles.headerRow}>
          <Text style={styles.title} accessibilityRole="header">
            {t("transactions.title")}
          </Text>
          <View style={styles.headerActions}>
            <SpaceSwitcher variant="pill" />
            <PrivacyToggle />
            <MoreButton onPress={() => setMenuOpen(true)} />
            {canAdd ? <AddButton onPress={() => router.push("/add")} /> : null}
          </View>
        </View>
      }
    >
      <MonthPicker
        from={from}
        offset={offset}
        onChange={setOffset}
        variant="soft"
      />
      <MonthSummary data={summary.data} loading={summary.loading} />

      <View style={styles.list}>
        <View style={styles.searchRow}>
          <View style={styles.searchBox}>
            <MaterialCommunityIcons name="magnify" size={16} color={c.muted} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder={t("transactions.search.placeholder")}
              placeholderTextColor={c.muted}
              style={styles.searchInput}
              returnKeyType="search"
              autoCorrect={false}
              accessibilityLabel={t("transactions.search.placeholder")}
            />
            {search ? (
              <Pressable
                onPress={() => setSearch("")}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={t("common.clear")}
              >
                <MaterialCommunityIcons
                  name="close-circle"
                  size={16}
                  color={c.muted}
                />
              </Pressable>
            ) : null}
          </View>
          <Pressable
            onPress={() => setFilterOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={t("transactions.filter.title")}
            style={({ pressed }) => [
              styles.filterBtn,
              activeFilterCount > 0 && styles.filterBtnActive,
              pressed && { opacity: 0.7 },
            ]}
          >
            <MaterialCommunityIcons
              name={activeFilterCount > 0 ? "filter" : "filter-outline"}
              size={15}
              color={activeFilterCount > 0 ? c.onPrimary : c.ink}
            />
            <Text
              style={[
                styles.filterBtnText,
                activeFilterCount > 0 && { color: c.onPrimary },
              ]}
              numberOfLines={1}
            >
              {activeFilterCount > 0
                ? `${t("transactions.filter.title")} - ${activeFilterCount}`
                : t("transactions.filter.title")}
            </Text>
          </Pressable>
        </View>

        <FilterBar
          value={filter}
          onChange={(f) => {
            setFilter(f);
            setCategoryId(undefined);
          }}
        />

        {loading ? (
          <TxSkeleton />
        ) : error && !data ? (
          <InlineState
            icon="cloud-off-outline"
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
                    onPress: resetFilters,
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
                        {money(Math.abs(g.net), currency)}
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
            ) : cursor ? (
              <RetryButton
                icon="chevron-down"
                title={t("transactions.loadMore")}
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

      <BottomSheet
        visible={filterOpen}
        onClose={() => setFilterOpen(false)}
        title={t("transactions.filter.title")}
      >
        <View style={{ gap: space.md }}>
          <Text style={styles.sheetLabel}>
            {t("transactions.filter.wallet")}
          </Text>
          <View style={styles.chips}>
            <Chip
              label={t("transactions.filter.all")}
              selected={!walletId}
              onPress={() => setWalletId(undefined)}
            />
            {(wallets.data ?? []).map((w) => (
              <Chip
                key={w.id}
                label={w.name}
                selected={walletId === w.id}
                onPress={() => setWalletId(w.id)}
              />
            ))}
          </View>

          {filter !== "TRANSFER" ? (
            <>
              <Text style={styles.sheetLabel}>
                {t("transactions.filter.category")}
              </Text>
              <View style={styles.chips}>
                <Chip
                  label={t("transactions.filter.all")}
                  selected={!categoryId}
                  onPress={() => setCategoryId(undefined)}
                />
                {categoryOptions.map((k) => (
                  <Chip
                    key={k.id}
                    label={k.name}
                    selected={categoryId === k.id}
                    onPress={() => setCategoryId(k.id)}
                  />
                ))}
              </View>
            </>
          ) : null}

          <View style={{ flexDirection: "row", gap: space.sm }}>
            <Pressable
              style={[styles.retryBtn, { flex: 1 }]}
              accessibilityRole="button"
              onPress={() => {
                setWalletId(undefined);
                setCategoryId(undefined);
              }}
            >
              <Text style={styles.retryText}>
                {t("transactions.filter.reset")}
              </Text>
            </Pressable>
            <Pressable
              style={[
                styles.retryBtn,
                { flex: 1, backgroundColor: c.primary, borderColor: c.primary },
              ]}
              accessibilityRole="button"
              onPress={() => setFilterOpen(false)}
            >
              <Text style={[styles.retryText, { color: c.onPrimary }]}>
                {t("transactions.filter.apply")}
              </Text>
            </Pressable>
          </View>
        </View>
      </BottomSheet>

      <BottomSheet
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        title={t("transactions.dataTitle", t("transactions.csv.title"))}
      >
        <View style={{ gap: space.sm }}>
          {canAdd ? (
            <Pressable
              style={({ pressed }) => [
                styles.menuRow,
                pressed && { opacity: 0.8 },
              ]}
              accessibilityRole="button"
              onPress={() => {
                setMenuOpen(false);
                router.push("/transactions/import");
              }}
            >
              <MaterialCommunityIcons
                name="download-outline"
                size={20}
                color={c.primary}
              />
              <Text style={styles.menuText}>
                {t("transactions.import", {
                  defaultValue: t("transactions.csv.import"),
                })}
              </Text>
            </Pressable>
          ) : null}
          <Pressable
            style={({ pressed }) => [
              styles.menuRow,
              pressed && { opacity: 0.8 },
            ]}
            accessibilityRole="button"
            onPress={() => {
              setMenuOpen(false);
              router.push("/transactions/export");
            }}
          >
            <MaterialCommunityIcons
              name="share-variant-outline"
              size={20}
              color={c.primary}
            />
            <Text style={styles.menuText}>
              {t("transactions.export", {
                defaultValue: t("transactions.csv.export"),
              })}
            </Text>
          </Pressable>
        </View>
      </BottomSheet>
      <View style={{ height: 10 }} />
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
    moreBtn: {
      width: 28,
      height: 28,
      borderRadius: 4,
      backgroundColor: c.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    menuRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: space.md,
      padding: 8,
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    menuText: { fontSize: 13, fontWeight: "500", color: c.ink },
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
    searchRow: { flexDirection: "row", gap: space.sm },
    searchBox: {
      flex: 1,
      minHeight: 36,
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: space.md,
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    searchInput: { flex: 1, fontSize: 14, color: c.ink, paddingVertical: 0 },
    filterBtn: {
      minHeight: 36,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingHorizontal: space.md,
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    filterBtnActive: { backgroundColor: c.primary, borderColor: c.primary },
    filterBtnText: { fontSize: 13, fontWeight: "500", color: c.ink },
    sheetLabel: { fontSize: 12, fontWeight: "600", color: c.muted },
    chips: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
    chip: {
      paddingHorizontal: space.md,
      paddingVertical: 6,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    chipActive: { backgroundColor: c.primary, borderColor: c.primary },
    chipText: { fontSize: 13, fontWeight: "500", color: c.ink },
    chipTextActive: { color: c.onPrimary },
    filterBar: {
      flexDirection: "row",
      gap: 2,
      padding: 4,
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    txList: { gap: 4 },
    txCard: {
      paddingHorizontal: 8,
      borderRadius: R,
      backgroundColor: c.paper,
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
    day: { flexShrink: 1, fontSize: 12, fontWeight: "600", color: c.ink },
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
