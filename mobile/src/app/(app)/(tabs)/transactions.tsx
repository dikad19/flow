import { router } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  NativeScrollEvent,
  NativeSyntheticEvent,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { AuthButton } from "../../../components/AuthButton";
import { AuthTabs } from "../../../components/AuthTabs";
import {
  Divider,
  MonthStepper,
  SpaceSwitcher,
  TxRow,
} from "../../../components/FinanceUI";
import { MonthSummary } from "../../../components/MonthSummary";
import { Screen } from "../../../components/SpaceUI";
import { StateMessage } from "../../../components/StateMessage";
import { TxSkeleton } from "../../../components/TxSkeleton";
import { financeApi, Tx, TxType } from "../../../lib/finance";
import { dayKey, dayLabel, formatMoney, monthRange } from "../../../lib/format";
import { useSpaces } from "../../../lib/SpaceContext";
import { hasRole } from "../../../lib/spaces";
import { colors } from "../../../lib/theme";
import { useLoad } from "../../../lib/useLoad";

type Filter = "ALL" | TxType;

const FILTERS: { key: Filter; label: string }[] = [
  { key: "ALL", label: "Semua" },
  { key: "EXPENSE", label: "Keluar" },
  { key: "INCOME", label: "Masuk" },
  { key: "TRANSFER", label: "Transfer" },
];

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

  return (
    <Screen
      edges={["top"]}
      padH={20}
      refreshing={refreshing || summary.refreshing}
      onRefresh={() => {
        refresh();
        summary.refresh();
      }}
      onScroll={onScroll}
    >
      <View style={styles.headerRow}>
        <Text style={styles.title} accessibilityRole="header">
          Transaksi
        </Text>
        <SpaceSwitcher variant="pill" />
      </View>

      <MonthStepper from={from} offset={offset} onChange={setOffset} />

      <MonthSummary data={summary.data} loading={summary.loading} />

      <AuthTabs compact tabs={FILTERS} value={filter} onChange={setFilter} />

      {loading ? (
        <TxSkeleton />
      ) : error && !data ? (
        <StateMessage
          icon="cloud-offline-outline"
          title="Gagal memuat transaksi"
          body={error.message}
          action={{ label: "Coba lagi", onPress: retry, variant: "ghost" }}
        />
      ) : groups.length === 0 ? (
        <StateMessage
          icon="receipt-outline"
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
                  <Text style={styles.day}>{dayLabel(g.key)}</Text>
                  {showTotal ? (
                    <Text style={styles.dayTotal}>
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
            <AuthButton
              title="Gagal memuat. Coba lagi"
              variant="ghost"
              onPress={loadMore}
            />
          ) : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  title: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: "800",
    letterSpacing: -0.5,
    color: colors.ink,
  },
  group: { gap: 10 },
  groupHeader: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    paddingHorizontal: 4,
  },
  day: { fontSize: 13, fontWeight: "600", color: colors.muted },
  dayTotal: { fontSize: 13, fontWeight: "600", color: colors.muted },
  card: {
    paddingHorizontal: 16,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  footer: { paddingVertical: 16, alignItems: "center" },
});
