import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import {
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { categoryLabel, WalletGlyph } from "../../../components/CategoryGlyph";
import {
  CHART,
  DayPoint,
  DonutItem,
  TrendPoint,
} from "../../../components/Charts";
import {
  StickyTopBar,
  TOPBAR_H,
  TOPBAR_GAP,
} from "../../../components/StickyTopBar";
import {
  HeroHeader,
  HeroSummary,
  HeroSummarySkeleton,
} from "../../../components/HeroCard";
import { InsightCard } from "../../../components/InsightCard";
import { TxRow, HeroTopBar } from "../../../components/FinanceUI";
import { Screen } from "../../../components/SpaceUI";
import { SectionHeader } from "../../../components/SectionHeader";
import { InlineState } from "../../../components/InlineState";
import { financeApi, Wallet, WALLET_TYPE_LABEL } from "../../../lib/finance";
import {
  formatMoney,
  fullDay,
  keyToDate,
  monthLabel,
  monthRange,
  shortMonth,
} from "../../../lib/format";
import { QuestWidget } from "../../../components/QuestWidget";
import { useProgress, useQuests } from "../../../lib/progress";
import { useSmoothLoading } from "../../../lib/useSmoothLoading";
import { FadeIn } from "../../../components/FadeIn";
import { DashboardSkeleton } from "../../../components/Skeleton";
import { useSpaces } from "../../../lib/SpaceContext";
import { hasRole, invitationsApi } from "../../../lib/spaces";
import { useColors, useThemedStyles, type Colors } from "../../../lib/theme";
import { useLayout } from "../../../lib/layout";
import { useLoad } from "../../../lib/useLoad";
import { MonthPicker } from "../../../components/MonthPicker";
import { BillCalendar, type DayTotals } from "../../../components/BillCalendar";
import { billsApi } from "../../../lib/bills";
import { useAutoRefresh } from "../../../lib/useAutoRefresh";
import { BudgetGlance } from "../../../components/BudgetGlance";
import { notificationsApi } from "../../../lib/notifications";

const RECENT_LIMIT = 5;
const R = 6;

export default function DashboardScreen() {
  const styles = useThemedStyles(makeStyles);
  const { padH } = useLayout();
  const unread = useLoad(() =>
    notificationsApi.unreadCount().catch(() => ({ count: 0 })),
  );
  const {
    active,
    loading: spacesLoading,
    error: spacesError,
    reload: reloadSpaces,
  } = useSpaces();
  const [offset, setOffset] = useState(0);
  const { from, to } = monthRange(offset);
  const spaceId = active?.id ?? null;
  const invites = useLoad(() => invitationsApi.inbox().catch(() => []));
  const pending = invites.data?.length ?? 0;
  const scrollY = useRef(new Animated.Value(0)).current;
  const progress = useProgress();
  const quests = useQuests();
  const { data, error, loading, refreshing, refresh, retry } = useLoad(
    () =>
      spaceId ? financeApi.dashboard(spaceId, from, to) : Promise.resolve(null),
    [spaceId, offset],
  );

  // Tepat di bawah useLoad utama, setelah `loading` tersedia
  const showSkeleton = useSmoothLoading(loading || spacesLoading);

  // Deret waktu untuk chart; kalau gagal, chart saja yang hilang, dashboard tetap tampil
  const trendFrom = monthRange(offset - 5).from;
  const monthly = useLoad(
    () =>
      spaceId
        ? financeApi.series(spaceId, trendFrom, to, "month")
        : Promise.resolve(null),
    [spaceId, offset],
  );
  const daily = useLoad(
    () =>
      spaceId
        ? financeApi.series(spaceId, from, to, "day")
        : Promise.resolve(null),
    [spaceId, offset],
  );

  const bills = useLoad(
    () => (spaceId ? billsApi.list(spaceId) : Promise.resolve([])),
    [spaceId],
  );

  const budgets = useLoad(
    () =>
      spaceId
        ? financeApi.budgets(spaceId).catch(() => [])
        : Promise.resolve([]),
    [spaceId],
  );

  // Total per tanggal untuk titik di kalender (pakai data harian yang sudah ada)
  const dayTotals: DayTotals = {};
  for (const p of daily.data?.points ?? []) {
    dayTotals[keyToDate(p.key).getDate()] = {
      income: p.income ?? 0,
      expense: p.expense ?? 0,
    };
  }

  const trendPoints: TrendPoint[] = (monthly.data?.points ?? []).map((p) => {
    const d = keyToDate(p.key);
    return {
      key: p.key,
      label: shortMonth(d),
      title: monthLabel(d),
      income: p.income,
      expense: p.expense,
    };
  });
  const dayPoints: DayPoint[] = (daily.data?.points ?? []).map((p) => {
    const d = keyToDate(p.key);
    return {
      key: p.key,
      label: String(d.getDate()),
      title: fullDay(d),
      value: p.expense,
    };
  });

  const canAdd = !!active && hasRole(active.role, "MEMBER");
  const currency = data?.currency ?? "IDR";
  const showAuthor = !!active && active.type !== "PERSONAL";

  // Statistik untuk hero
  const now = new Date();
  const daysInPeriod =
    offset === 0
      ? now.getDate()
      : Math.round((to.getTime() - from.getTime()) / 86_400_000);
  const avgDaily = data ? data.expense / Math.max(1, daysInPeriod) : 0;
  const daysLeft =
    offset === 0
      ? new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() -
        now.getDate()
      : null;

  // Pembanding: rata-rata harian bulan sebelumnya (dari deret 6 bulan)
  const prev =
    trendPoints.length >= 2 ? trendPoints[trendPoints.length - 2] : null;
  let prevAvgDaily: number | null = null;
  if (prev && prev.expense > 0) {
    const pd = keyToDate(prev.key);
    prevAvgDaily =
      prev.expense / new Date(pd.getFullYear(), pd.getMonth() + 1, 0).getDate();
  }

  // Lima kategori terbesar + "Lainnya"
  const cats = data?.byCategory ?? [];
  const donutItems: DonutItem[] = cats.slice(0, 5).map((c, i) => ({
    key: c.categoryId ?? "none",
    label: categoryLabel(c.name),
    value: c.amount,
    color: CHART.palette[i],
  }));
  const rest = cats.slice(5).reduce((sum, c) => sum + c.amount, 0);
  if (rest > 0)
    donutItems.push({
      key: "rest",
      label: "Lainnya",
      value: rest,
      color: CHART.palette[5],
    });

  const refetchAll = useRef<() => void>(() => {});
  refetchAll.current = () => {
    refresh();
    monthly.reload();
    daily.reload();
    bills.reload();
    progress.reload();
    quests.reload();
    budgets.reload();
  };
  useAutoRefresh(() => {
    if (offset === 0) {
      refetchAll.current();
      invites.reload();
    }
  }, 30_000);
  const firstFocus = useRef(true);

  useFocusEffect(
    useCallback(() => {
      reloadSpaces();
      invites.reload();
      if (firstFocus.current) firstFocus.current = false;
      else refetchAll.current();
    }, [reloadSpaces]),
  );

  return (
    <View style={{ flex: 1 }}>
      <Screen
        edges={[]}
        padH={padH}
        onRefresh={() => {
          monthly.reload();
          daily.reload();
          progress.reload();
          quests.reload();
          return refresh();
        }}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: false },
        )}
        header={
          <HeroHeader>
            <View style={{ height: TOPBAR_H + TOPBAR_GAP }} />
            <MonthPicker from={from} offset={offset} onChange={setOffset} />
            {showSkeleton ? (
              <HeroSummarySkeleton />
            ) : data ? (
              <FadeIn key={`${spaceId}-${offset}`}>
                <HeroSummary
                  currency={currency}
                  totalBalance={data.totalBalance}
                  income={data.income}
                  expense={data.expense}
                  count={data.count}
                  largestExpense={data.largestExpense}
                  avgDaily={avgDaily}
                  prevAvgDaily={prevAvgDaily}
                  daysLeft={daysLeft}
                  isCurrentMonth={offset === 0}
                  periodLabel={monthLabel(from)}
                />
              </FadeIn>
            ) : null}
          </HeroHeader>
        }
      >
        {showSkeleton ? (
          <DashboardSkeleton />
        ) : spacesError && !active ? (
          <InlineState
            icon="cloud-offline-outline"
            title="Gagal memuat space"
            body={spacesError}
            action={{
              label: "Coba lagi",
              onPress: reloadSpaces,
              variant: "ghost",
            }}
          />
        ) : !active ? (
          <InlineState
            icon="albums-outline"
            title="Belum ada space"
            body="Space adalah ruang keuangan Anda: sendiri, berdua, atau bersama keluarga."
            action={{
              label: "Buat space",
              onPress: () => router.push("/spaces/new"),
            }}
          />
        ) : error && !data ? (
          <InlineState
            icon="cloud-offline-outline"
            title="Gagal memuat dashboard"
            body={error.message}
            action={{ label: "Coba lagi", onPress: retry, variant: "ghost" }}
          />
        ) : data ? (
          <FadeIn key={`${spaceId}-${offset}`} style={{ gap: 16 }}>
            <>
              {active ? (
                <BillCalendar
                  spaceId={active.id}
                  month={from}
                  currency={currency}
                  dayTotals={dayTotals}
                  bills={bills.data ?? []}
                  wallets={data.wallets.map((w) => ({
                    id: w.id,
                    name: w.name,
                  }))}
                  canEdit={canAdd}
                  onChanged={bills.reload}
                />
              ) : null}
              <QuestWidget
                progress={progress.data}
                quests={quests.data}
                onPress={() => router.push("/progress")}
              />

              {data.wallets.length === 0 ? (
                <InlineState
                  icon="wallet-outline"
                  title="Belum ada dompet"
                  body="Buat dompet dulu (misalnya Tunai atau rekening bank) supaya bisa mencatat transaksi."
                  action={
                    canAdd
                      ? {
                          label: "Buat dompet",
                          onPress: () => router.push("/wallets/new"),
                        }
                      : undefined
                  }
                />
              ) : (
                <View style={styles.section}>
                  <SectionHeader
                    title="Dompet"
                    actionLabel="Kelola"
                    onAction={() => router.navigate("/wallets")}
                  />
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={{ marginHorizontal: -padH }}
                    contentContainerStyle={[
                      styles.walletRow,
                      { paddingHorizontal: padH },
                    ]}
                  >
                    {data.wallets.map((w) => (
                      <WalletCard
                        key={w.id}
                        wallet={w}
                        currency={currency}
                        onPress={() => router.navigate("/wallets")}
                      />
                    ))}
                    {canAdd ? (
                      <AddWalletCard
                        onPress={() => router.push("/wallets/new")}
                      />
                    ) : null}
                  </ScrollView>
                </View>
              )}

              <InsightCard
                monthTitle={monthLabel(from)}
                currency={currency}
                trend={trendPoints}
                days={dayPoints}
                categories={donutItems}
              />

              <BudgetGlance
                budgets={budgets.data}
                onPress={() => router.push("/budgets")}
              />

              <View style={styles.section}>
                <SectionHeader
                  title="Transaksi terakhir"
                  actionLabel={
                    data.recent.length > 0 ? "Lihat semua" : undefined
                  }
                  onAction={() => router.navigate("/transactions")}
                />
                {data.recent.length === 0 ? (
                  <InlineState
                    icon="receipt-outline"
                    title="Belum ada transaksi"
                    body="Ketuk tombol + untuk mencatat yang pertama."
                    action={
                      canAdd && data.wallets.length > 0
                        ? {
                            label: "Catat transaksi",
                            onPress: () => router.push("/add"),
                          }
                        : undefined
                    }
                  />
                ) : (
                  <View style={styles.txList}>
                    {data.recent.slice(0, RECENT_LIMIT).map((tx) => (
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
                )}
              </View>
            </>
          </FadeIn>
        ) : null}
      </Screen>

      <StickyTopBar scrollY={scrollY}>
        <HeroTopBar
          notificationCount={unread.data?.count ?? 0}
          onNotifications={() => router.push("/notifications")}
          level={progress.data?.level}
          levelName={progress.data?.levelName}
          onLevelPress={() => router.push("/progress")}
        />
      </StickyTopBar>
    </View>
  );
}

function WalletCard({
  wallet,
  currency,
  onPress,
}: {
  wallet: Wallet;
  currency: string;
  onPress: () => void;
}) {
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  const negative = wallet.balance < 0;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${wallet.name}, ${formatMoney(wallet.balance, currency)}`}
      style={({ pressed }) => [styles.walletCard, pressed && { opacity: 0.85 }]}
    >
      <WalletGlyph type={wallet.type} size={32} />
      <View style={styles.walletTexts}>
        <Text style={styles.walletName} numberOfLines={1}>
          {wallet.name}
        </Text>
        <Text style={styles.walletType} numberOfLines={1}>
          {WALLET_TYPE_LABEL[wallet.type]}
        </Text>
      </View>
      <Text
        style={[styles.walletBalance, negative && { color: colors.error }]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {formatMoney(wallet.balance, currency)}
      </Text>
    </Pressable>
  );
}

function AddWalletCard({ onPress }: { onPress: () => void }) {
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Tambah dompet"
      style={({ pressed }) => [styles.addCard, pressed && { opacity: 0.7 }]}
    >
      <View style={styles.addIcon}>
        <Ionicons name="add" size={18} color={colors.primary} />
      </View>
      <Text style={styles.addText}>Tambah dompet</Text>
    </Pressable>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    section: { gap: 10 },

    walletRow: { gap: 8 },
    walletCard: {
      width: 155,
      padding: 12,
      gap: 10,
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    walletTexts: { gap: 1 },
    walletName: { fontSize: 13, fontWeight: "600", color: c.ink },
    walletType: { fontSize: 11, color: c.muted },
    walletBalance: { fontSize: 15, fontWeight: "700", color: c.ink },

    addCard: {
      width: 155,
      padding: 12,
      gap: 8,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: R,
      borderWidth: 1,
      borderStyle: "dashed",
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    addIcon: {
      width: 32,
      height: 32,
      borderRadius: R - 2,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.primarySoft,
    },
    addText: { fontSize: 12, fontWeight: "500", color: c.primary },

    txList: { gap: 6 },
    txCard: {
      paddingHorizontal: 14,
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
      overflow: "hidden",
    },
  });
