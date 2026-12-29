import { router, useFocusEffect } from "expo-router";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { categoryLabel, WalletGlyph } from "../../../components/CategoryGlyph";
import {
  CHART,
  DayPoint,
  DonutItem,
  TrendPoint,
} from "../../../components/Charts";
import { GettingStarted } from "../../../components/GettingStarted";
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
import { TxRow, HeroTopBar, LevelPill } from "../../../components/FinanceUI";
import { Screen } from "../../../components/SpaceUI";
import { SectionHeader } from "../../../components/SectionHeader";
import { InlineState } from "../../../components/InlineState";
import {
  financeApi,
  settlementsApi,
  Wallet,
  WALLET_TYPE_LABEL,
} from "../../../lib/finance";
import { formatMoney, keyToDate, monthRange } from "../../../lib/format";
import { QuestWidget } from "../../../components/QuestWidget";
import { useProgress, useQuests } from "../../../lib/progress";
import { useSmoothLoading } from "../../../lib/useSmoothLoading";
import { FadeIn } from "../../../components/FadeIn";
import { DashboardSkeleton } from "../../../components/Skeleton";
import { useSpaces } from "../../../lib/SpaceContext";
import {
  hasRole,
  invitationsApi,
  spacesApi,
  type SpaceSummary,
} from "../../../lib/spaces";
import { useColors, useThemedStyles, type Colors } from "../../../lib/theme";
import { useLayout } from "../../../lib/layout";
import { useLoad } from "../../../lib/useLoad";
import { MonthPicker } from "../../../components/MonthPicker";
import {
  BillCalendar,
  BillCalendarSkeleton,
  type DayTotals,
} from "../../../components/BillCalendar";
import { billsApi } from "../../../lib/bills";
import { useAutoRefresh } from "../../../lib/useAutoRefresh";
import { BudgetGlance } from "../../../components/BudgetGlance";
import { SpaceCarousel } from "../../../components/SpaceCarousel";
import {
  SpaceWidget,
  SpaceWidgetSkeleton,
} from "../../../components/SpaceWidget";
import { notificationsApi } from "../../../lib/notifications";
import { usePrivacy } from "../../../lib/privacy";
import { ImpulseCard } from "../../../components/ImpulseCard";
import { AiInsightCard } from "../../../components/AiInsightCard";
import { WalletSlider } from "../../../components/WalletSlider";
import { LayoutSheet } from "../../../components/LayoutSheet";
import { useDashboardLayout } from "../../../lib/useDashboardLayout";
import { isPaid, occurrencesInMonth } from "../../../lib/bills";

import { StreakBadge } from "../../../components/StreakBadge";
const RECENT_LIMIT = 5;
const R = 6;

export default function DashboardScreen() {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === "id" ? "id-ID" : "en-US";
  const monthsLong = t("month.long", { returnObjects: true }) as string[];
  const monthsShort = t("month.short", { returnObjects: true }) as string[];
  // Pengganti monthLabel / shortMonth / fullDay dari lib/format supaya ikut bahasa
  const monthLabel = (d: Date) =>
    `${monthsLong[d.getMonth()]} ${d.getFullYear()}`;
  const shortMonth = (d: Date) => monthsShort[d.getMonth()];
  const fullDay = (d: Date) =>
    d.toLocaleDateString(locale, {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  const layout = useDashboardLayout();
  const [layoutOpen, setLayoutOpen] = useState(false);
  const styles = useThemedStyles(makeStyles);
  const { padH } = useLayout();
  const unread = useLoad(() =>
    notificationsApi.unreadCount().catch(() => ({ count: 0 })),
  );
  const {
    active,
    spaces, // TODO: sesuaikan dengan nama di lib/SpaceContext (daftar semua space)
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
  const curKey = `${spaceId}-${offset}`;

  const {
    data: raw,
    error,
    loading,
    refreshing,
    refresh,
    retry,
  } = useLoad(
    () =>
      spaceId
        ? financeApi
            .dashboard(spaceId, from, to)
            .then((d) => ({ key: curKey, d }))
        : Promise.resolve(null),
    [spaceId, offset],
  );
  const data = raw && raw.key === curKey ? raw.d : null;
  // Tepat di bawah useLoad utama, setelah `loading` tersedia
  const smooth = useSmoothLoading(loading || spacesLoading);
  const waiting = !!spaceId && !data && !error;
  const showSkeleton = smooth || waiting || !layout.ready;
  const [booted, setBooted] = useState(false);
  useEffect(() => {
    if (!showSkeleton && (data || error)) setBooted(true);
  }, [showSkeleton, data, error]);
  const trendFrom = monthRange(offset - 5).from;
  const monthly = useLoad(
    () =>
      spaceId
        ? financeApi
            .series(spaceId, trendFrom, to, "month")
            .then((d) => ({ key: curKey, d }))
        : Promise.resolve(null),
    [spaceId, offset],
  );
  const monthlyData = monthly.data?.key === curKey ? monthly.data.d : null;
  const daily = useLoad(
    () =>
      spaceId
        ? financeApi
            .series(spaceId, from, to, "day")
            .then((d) => ({ key: curKey, d }))
        : Promise.resolve(null),
    [spaceId, offset],
  );
  const dailyData = daily.data?.key === curKey ? daily.data.d : null;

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

  // Dinaikkan tiap refresh supaya kartu space aktif ikut memuat ulang
  // (detail anggota dan utang di-fetch di dalam SpaceCard, bukan di sini).
  const [cardTick, setCardTick] = useState(0);

  // Total per tanggal untuk titik di kalender (pakai data harian yang sudah ada)
  const dayTotals: DayTotals = {};
  for (const p of dailyData?.points ?? []) {
    dayTotals[keyToDate(p.key).getDate()] = {
      income: p.income ?? 0,
      expense: p.expense ?? 0,
    };
  }

  const trendPoints: TrendPoint[] = (monthlyData?.points ?? []).map((p) => {
    const d = keyToDate(p.key);
    return {
      key: p.key,
      label: shortMonth(d),
      title: monthLabel(d),
      income: p.income,
      expense: p.expense,
    };
  });
  const dayPoints = (dailyData?.points ?? []).map((p) => {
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
      label: t("dashboard.others"),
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
    setCardTick((n) => n + 1);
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

  // Widget space hanya menampilkan informasi, TIDAK mengganti space aktif
  // (pergantian space ditangani switcher terpisah). Space pribadi tidak ikut.
  const sharedSpaces: SpaceSummary[] = (spaces ?? []).filter(
    (s: SpaceSummary) => s.type !== "PERSONAL",
  );
  // Mulai dari space aktif kalau dia termasuk daftar; hanya dipakai saat mount
  const startIndex = Math.max(
    0,
    sharedSpaces.findIndex((s) => s.id === active?.id),
  );
  // Kartu yang sedang terlihat: hanya kartu ini yang di-refresh berkala
  const [visibleIndex, setVisibleIndex] = useState(startIndex);

  // Tagihan bulan ini yang sudah jatuh tempo dan belum dibayar
  const y = now.getFullYear();
  const mo = now.getMonth();
  const colors = useColors();
  const dueCount = (bills.data ?? []).filter((b) =>
    occurrencesInMonth(b, y, mo).some(
      (d) => d <= now.getDate() && !isPaid(b, new Date(y, mo, d)),
    ),
  ).length;

  const blocks = data
    ? {
        calendar: active ? (
          <BillCalendar
            spaceId={active.id}
            month={from}
            currency={currency}
            dayTotals={dayTotals}
            bills={bills.data ?? []}
            wallets={data.wallets.map((w) => ({ id: w.id, name: w.name }))}
            canEdit={canAdd}
            onChanged={bills.reload}
          />
        ) : null,
        quest: (
          <QuestWidget
            progress={progress.data}
            quests={quests.data}
            onPress={() => router.push("/progress")}
          />
        ),
        insight: (
          <InsightCard
            monthTitle={monthLabel(from)}
            currency={currency}
            trend={trendPoints}
            days={dayPoints}
            categories={donutItems}
          />
        ),
        impulse: (
          <ImpulseCard
            impulse={data.impulse}
            saved={data.saved}
            currency={currency}
            onPress={() => router.push("/wishlist")}
          />
        ),
        ai: active ? <AiInsightCard spaceId={active.id} /> : null,
        budgets: (
          <BudgetGlance
            budgets={budgets.data}
            onPress={() => router.push("/budgets")}
          />
        ),
        wallets:
          data.wallets.length === 0 ? (
            <InlineState
              icon="wallet-outline"
              title={t("dashboard.noWallet.title")}
              body={t("dashboard.noWallet.body")}
              action={
                canAdd
                  ? {
                      label: t("dashboard.noWallet.action"),
                      onPress: () => router.push("/wallets/new"),
                    }
                  : undefined
              }
            />
          ) : (
            <View style={styles.section}>
              <SectionHeader
                title={t("dashboard.wallets")}
                actionLabel={t("dashboard.manage")}
                onAction={() => router.navigate("/wallets")}
              />
              <WalletSlider padH={padH}>
                {data.wallets.map((w) => (
                  <WalletCard
                    key={w.id}
                    wallet={w}
                    currency={currency}
                    onPress={() =>
                      router.push({
                        pathname: "/wallets/[walletId]",
                        params: { walletId: w.id },
                      })
                    }
                  />
                ))}
                {canAdd ? (
                  <AddWalletCard onPress={() => router.push("/wallets/new")} />
                ) : null}
              </WalletSlider>
            </View>
          ),
        recent: (
          <View style={styles.section}>
            <SectionHeader
              title={t("dashboard.recent")}
              actionLabel={
                data.recent.length > 0 ? t("dashboard.seeAll") : undefined
              }
              onAction={() => router.navigate("/transactions")}
            />
            {data.recent.length === 0 ? (
              <InlineState
                icon="receipt-outline"
                title={t("dashboard.noTx.title")}
                body={t("dashboard.noTx.body")}
                action={
                  canAdd && data.wallets.length > 0
                    ? {
                        label: t("dashboard.noTx.action"),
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
        ), // isi di langkah 5
      }
    : null;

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
          bills.reload();
          budgets.reload();
          setCardTick((n) => n + 1);
          invites.reload();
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

            <View style={styles.badgeRow}>
              {progress.data?.level ? (
                <LevelPill
                  level={progress.data.level}
                  name={progress.data.levelName}
                  onPress={() => router.push("/progress")}
                />
              ) : null}
              <StreakBadge />
            </View>
          </HeroHeader>
        }
      >
        {layout.isOn("spaces") && booted && sharedSpaces.length > 0 ? (
          <SpaceCarousel
            placeholder={<SpaceWidgetSkeleton />}
            data={sharedSpaces}
            keyExtractor={(s: SpaceSummary) => s.id}
            initialIndex={startIndex}
            onActiveChange={(i) => setVisibleIndex(i)}
            renderItem={(s: SpaceSummary, i: number) => (
              <SpaceCard
                space={s}
                visible={i === visibleIndex}
                pendingInvites={i === 0 ? pending : 0}
                fallbackCurrency={currency}
                reloadTick={cardTick}
              />
            )}
          />
        ) : layout.isOn("spaces") &&
          !booted &&
          (spacesLoading || showSkeleton) ? (
          <SpaceWidgetSkeleton />
        ) : null}

        {showSkeleton ? (
          <DashboardSkeleton
            calendar={layout.isOn("calendar") ? <BillCalendarSkeleton /> : null}
          />
        ) : spacesError && !active ? (
          <InlineState
            icon="cloud-off-outline"
            title={t("dashboard.spacesError")}
            body={spacesError}
            action={{
              label: t("common.retry"),
              onPress: reloadSpaces,
              variant: "ghost",
            }}
          />
        ) : !active ? (
          <InlineState
            icon="layers-outline"
            title={t("dashboard.noSpace.title")}
            body={t("dashboard.noSpace.body")}
            action={{
              label: t("dashboard.noSpace.action"),
              onPress: () => router.push("/spaces/new"),
            }}
          />
        ) : error && !data ? (
          <InlineState
            icon="cloud-off-outline"
            title={t("dashboard.loadError")}
            body={error.message}
            action={{
              label: t("common.retry"),
              onPress: retry,
              variant: "ghost",
            }}
          />
        ) : data ? (
          <FadeIn
            key={`${spaceId}-${offset}`}
            style={{ gap: 16, paddingBottom: 23 }}
          >
            <GettingStarted
              walletCount={data.wallets.length}
              hasTx={data.count > 0 || data.recent.length > 0}
              hasBudget={(budgets.data?.length ?? 0) > 0}
              canAdd={canAdd}
            />

            {offset === 0 && dueCount > 0 && !layout.isOn("calendar") ? (
              <Pressable onPress={() => layout.toggle("calendar")}>
                <Text style={styles.link}>
                  {t("layout.due", { count: dueCount })}
                </Text>
              </Pressable>
            ) : null}

            {layout.visible.map((id) => (
              <Fragment key={id}>{blocks?.[id]}</Fragment>
            ))}

            <Pressable
              onPress={() => setLayoutOpen(true)}
              accessibilityRole="button"
              style={styles.layoutBtn}
            >
              <MaterialCommunityIcons
                name="tune-variant"
                size={16}
                color={colors.primary}
              />
              <Text style={styles.link}>{t("layout.title")}</Text>
            </Pressable>
          </FadeIn>
        ) : null}
      </Screen>

      <StickyTopBar scrollY={scrollY}>
        <HeroTopBar
          notificationCount={unread.data?.count ?? 0}
          onNotifications={() => router.push("/notifications")}
        />
      </StickyTopBar>
      <LayoutSheet
        visible={layoutOpen}
        onClose={() => setLayoutOpen(false)}
        layout={layout}
      />
    </View>
  );
}

function SpaceCard({
  space,
  visible,
  pendingInvites,
  fallbackCurrency,
  reloadTick,
}: {
  space: SpaceSummary;
  visible: boolean;
  pendingInvites: number;
  fallbackCurrency: string;
  reloadTick: number;
}) {
  const shared = space.type !== "PERSONAL";
  const detail = useLoad(
    () =>
      shared
        ? spacesApi.get(space.id).catch(() => null)
        : Promise.resolve(null),
    [space.id, shared],
  );
  const overview = useLoad(
    () =>
      shared
        ? settlementsApi.overview(space.id).catch(() => null)
        : Promise.resolve(null),
    [space.id, shared],
  );

  // Muat ulang hanya kalau kartu terlihat: saat refresh/auto-refresh, dan
  // saat kartu ini baru digeser ke layar. Kartu lain di-fetch sekali saja.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (visible) {
      detail.reload();
      overview.reload();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadTick, visible]);

  return (
    <SpaceWidget
      space={space}
      detail={detail.data}
      overview={overview.data}
      pendingInvites={pendingInvites}
      // mata uang milik space ini, bukan milik space aktif di dashboard
      currency={detail.data?.currency ?? fallbackCurrency}
      style={{ flex: 1 }}
    />
  );
}

function WalletCard({
  wallet,
  currency,
  onPress,
  width,
}: {
  wallet: Wallet;
  currency: string;
  onPress: () => void;
  width?: number; // diisi oleh WalletSlider
}) {
  const { t } = useTranslation();
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  const { money } = usePrivacy();
  const negative = wallet.balance < 0;
  const balanceText = money(wallet.balance, currency);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${wallet.name}, ${balanceText}`}
      style={({ pressed }) => [
        styles.walletCard,
        width ? { width } : null,
        pressed && { opacity: 0.85 },
      ]}
    >
      <WalletGlyph type={wallet.type} size={32} />
      <View style={styles.walletTexts}>
        <Text style={styles.walletName} numberOfLines={1}>
          {wallet.name}
        </Text>
        <Text style={styles.walletType} numberOfLines={1}>
          {t(`wallet.type.${wallet.type}`, {
            defaultValue: WALLET_TYPE_LABEL[wallet.type],
          })}
        </Text>
      </View>
      <Text
        style={[styles.walletBalance, negative && { color: colors.error }]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {balanceText}
      </Text>
    </Pressable>
  );
}

function AddWalletCard({
  onPress,
  width,
}: {
  onPress: () => void;
  width?: number;
}) {
  const { t } = useTranslation();
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t("dashboard.addWallet")}
      style={({ pressed }) => [
        styles.addCard,
        width ? { width } : null,
        pressed && { opacity: 0.7 },
      ]}
    >
      <View style={styles.addIcon}>
        <MaterialCommunityIcons name="plus" size={18} color={colors.primary} />
      </View>
      <Text style={styles.addText}>{t("dashboard.addWallet")}</Text>
    </Pressable>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    section: { gap: 10 },
    link: {
      textAlign: "center",
      fontSize: 12,
      fontWeight: "600",
      color: c.primary,
      paddingVertical: 8,
    },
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
    layoutBtn: {
      alignSelf: "center",
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 14,
      marginTop: 5,
      marginBottom: 10,
      borderRadius: 999,
      borderWidth: 1,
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
    badgeRow: {
      flexDirection: "row",
      justifyContent: "flex-start",
      alignItems: "center",
      gap: 8,
      marginTop: 4,
    },
    txList: { gap: 4 },
    txCard: {
      paddingHorizontal: 8,
      borderRadius: R,
      backgroundColor: c.paper,
      overflow: "hidden",
    },
  });
