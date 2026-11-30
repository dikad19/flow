import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import type { ComponentProps } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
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
import { colors, space } from "../../../lib/theme";
import { useLoad } from "../../../lib/useLoad";

// Sama dengan /wallets/new: satu ukuran untuk semua field, kartu, dan tombol
const R = 6;
const BTN_H = 32; // tombol kompak (tambah, filter)
const RETRY_H = 36;

type IconName = ComponentProps<typeof Ionicons>["name"];
type Filter = "ALL" | TxType;

const FILTERS: { key: Filter; label: string; icon: IconName }[] = [
  { key: "ALL", label: "Semua", icon: "apps-outline" },
  { key: "EXPENSE", label: "Keluar", icon: "arrow-up-outline" },
  { key: "INCOME", label: "Masuk", icon: "arrow-down-outline" },
  { key: "TRANSFER", label: "Transfer", icon: "swap-horizontal-outline" },
];

/* ---------- Filter (segmented control berikon) ---------- */
function FilterBar({
  value,
  onChange,
}: {
  value: Filter;
  onChange: (f: Filter) => void;
}) {
  return (
    <View
      style={styles.filterBar}
      accessibilityRole="radiogroup"
      accessibilityLabel="Filter jenis transaksi"
    >
      {FILTERS.map((f) => {
        const selected = f.key === value;
        return (
          <Pressable
            key={f.key}
            onPress={() => onChange(f.key)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={f.label}
            style={({ pressed }) => [
              styles.filterItem,
              selected && styles.filterItemActive,
              pressed && !selected && { opacity: 0.7 },
            ]}
          >
            <Ionicons
              name={f.icon}
              size={14}
              color={selected ? "#FFFFFF" : colors.muted}
            />
            <Text
              style={[styles.filterLabel, selected && styles.filterLabelActive]}
              numberOfLines={1}
            >
              {f.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ---------- Tombol ikon (tambah transaksi) ---------- */
function AddButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Catat transaksi"
      hitSlop={6}
      style={({ pressed }) => [styles.addBtn, pressed && { opacity: 0.7 }]}
    >
      <Ionicons name="add" size={18} color="#FFFFFF" />
    </Pressable>
  );
}

/* ---------- Tombol sekunder (coba lagi) ---------- */
function RetryButton({
  title,
  onPress,
}: {
  title: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.retryBtn, pressed && { opacity: 0.7 }]}
    >
      <Ionicons name="refresh-outline" size={16} color={colors.ink} />
      <Text style={styles.retryText}>{title}</Text>
    </Pressable>
  );
}

export default function TransactionsScreen() {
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

  // Ringkasan bulan: tidak ikut filter, hanya ganti saat space/bulan berubah
  const summary = useLoad(
    () =>
      spaceId ? financeApi.dashboard(spaceId, from, to) : Promise.resolve(null),
    [spaceId, offset],
  );

  // Halaman berikutnya disimpan terpisah dan di-reset setiap halaman pertama berubah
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

  // Muat otomatis saat hampir sampai bawah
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
      // transfer tidak mengubah total kekayaan, jadi tidak dihitung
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
    >
      {/* Header: judul di kiri, aksi di kanan */}
      <View style={styles.headerRow}>
        <Text style={styles.title} accessibilityRole="header">
          Transaksi
        </Text>
        <View style={styles.headerActions}>
          <SpaceSwitcher variant="pill" />
          {canAdd ? <AddButton onPress={() => router.push("/add")} /> : null}
        </View>
      </View>

      {/* Konteks: bulan dan ringkasannya */}
      <MonthStepper from={from} offset={offset} onChange={setOffset} />
      <MonthSummary data={summary.data} loading={summary.loading} />

      {/* Daftar */}
      <View style={styles.list}>
        <FilterBar value={filter} onChange={setFilter} />

        {loading ? (
          <TxSkeleton />
        ) : error && !data ? (
          <InlineState
            icon="cloud-offline-outline"
            title="Gagal memuat transaksi"
            body={error.message}
            action={{ label: "Coba lagi", onPress: retry, variant: "ghost" }}
          />
        ) : groups.length === 0 ? (
          <InlineState
            icon={filtered ? "funnel-outline" : "receipt-outline"}
            title={
              filtered
                ? "Tidak ada transaksi di filter ini"
                : "Belum ada transaksi"
            }
            body={
              filtered
                ? "Coba ganti filter atau pilih bulan lain."
                : "Belum ada transaksi pada bulan yang dipilih."
            }
            action={
              filtered
                ? {
                    label: "Tampilkan semua",
                    onPress: () => setFilter("ALL"),
                    variant: "ghost",
                  }
                : canAdd
                  ? {
                      label: "Catat transaksi",
                      onPress: () => router.push("/add"),
                    }
                  : undefined
            }
          />
        ) : (
          <>
            {groups.map((g, i) => {
              // hari terakhir bisa belum lengkap kalau masih ada halaman berikutnya
              const partial = i === groups.length - 1 && !!cursor;
              const showTotal = g.hasFlow && !partial;
              const sign = g.net > 0 ? "+" : g.net < 0 ? "-" : "";
              return (
                <View key={g.key} style={styles.group}>
                  <View style={styles.groupHeader}>
                    <View style={styles.dayWrap}>
                      <Ionicons
                        name="calendar-outline"
                        size={15}
                        color={colors.muted}
                      />
                      <Text style={styles.day} numberOfLines={1}>
                        {dayLabel(g.key)}
                      </Text>
                    </View>
                    {showTotal ? (
                      <Text
                        style={[
                          styles.dayTotal,
                          g.net > 0 && { color: colors.primary },
                        ]}
                      >
                        {sign}
                        {formatMoney(Math.abs(g.net), currency)}
                      </Text>
                    ) : null}
                  </View>
                  <View style={styles.card}>
                    {g.txs.map((tx, j) => (
                      <View key={tx.id}>
                        {j > 0 ? <Divider /> : null}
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
                <ActivityIndicator color={colors.primary} />
              </View>
            ) : moreError ? (
              <RetryButton title="Gagal memuat. Coba lagi" onPress={loadMore} />
            ) : reachedEnd ? (
              <View style={styles.footer}>
                <Ionicons
                  name="checkmark-circle-outline"
                  size={18}
                  color={colors.muted}
                />
                <Text style={styles.endText}>Semua transaksi sudah tampil</Text>
              </View>
            ) : null}
          </>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  /* header */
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
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "700",
    letterSpacing: -0.3,
    color: colors.ink,
  },
  addBtn: {
    width: BTN_H,
    height: BTN_H,
    borderRadius: R,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },

  /* daftar */
  list: { gap: space.md },

  /* filter */
  filterBar: {
    flexDirection: "row",
    gap: 2,
    padding: 2,
    borderRadius: R,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  filterItem: {
    flex: 1,
    minHeight: BTN_H - 4,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingHorizontal: 4,
    borderRadius: R - 2,
  },
  filterItemActive: { backgroundColor: colors.primary },
  filterLabel: { fontSize: 12, fontWeight: "500", color: colors.muted },
  filterLabelActive: { color: "#FFFFFF", fontWeight: "600" },

  /* grup harian */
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
  day: { flexShrink: 1, fontSize: 14, fontWeight: "600", color: colors.ink },
  dayTotal: { fontSize: 12, fontWeight: "600", color: colors.muted },
  card: {
    paddingHorizontal: space.md,
    paddingVertical: 2,
    borderRadius: R,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },

  /* footer daftar */
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: space.md,
  },
  endText: { fontSize: 12, color: colors.muted },
  retryBtn: {
    minHeight: RETRY_H,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: R,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    paddingHorizontal: space.md,
  },
  retryText: { fontSize: 13, fontWeight: "500", color: colors.ink },
});
