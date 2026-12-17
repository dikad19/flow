import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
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
import { Divider, MonthStepper, TxRow } from "../../../components/FinanceUI";
import { SaveButton } from "../../../components/FormKit";
import { InlineState } from "../../../components/InlineState";
import {
  confirmAction,
  Loading,
  Screen,
  ScreenHeader,
  SectionTitle,
  showMessage,
} from "../../../components/SpaceUI";
import { TxSkeleton } from "../../../components/TxSkeleton";
import { useAuth } from "../../../lib/auth";
import {
  financeApi,
  Tx,
  WALLET_TYPE_LABEL,
  WalletType,
} from "../../../lib/finance";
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
import { BottomSheet } from "../../../components/BottomSheet";
import { FormatTabs } from "../../../components/FormatTabs";
import {
  exportTransactions,
  type ExportFormat,
} from "../../../lib/walletStatement";
import { dayKey, dayLabel, monthRange } from "../../../lib/format";
import { usePrivacy } from "../../../lib/privacy";

const R = 4;

type McIcon = ComponentProps<typeof MaterialCommunityIcons>["name"];

const TYPE_ICON: Record<WalletType, McIcon> = {
  CASH: "cash",
  BANK: "bank-outline",
  EWALLET: "wallet-outline",
  CREDIT_CARD: "credit-card-outline",
  PAYLATER: "calendar-clock-outline",
  SAVINGS: "piggy-bank-outline",
  INVESTMENT: "chart-line",
  OTHER: "wallet-outline",
};

/* ---------- Satu sel detail (label kecil di atas, nilai di bawah) ---------- */
function Fact({
  label,
  value,
  borderLeft,
  borderTop,
}: {
  label: string;
  value: string;
  borderLeft: boolean;
  borderTop: boolean;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View
      style={[
        styles.fact,
        borderLeft && styles.factLeft,
        borderTop && styles.factTop,
      ]}
    >
      <Text style={styles.factLabel} numberOfLines={1}>
        {label}
      </Text>
      <Text style={styles.factValue} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

/* ---------- Satu kolom ringkasan ---------- */
function Stat({
  icon,
  tint,
  label,
  value,
}: {
  icon: ComponentProps<typeof MaterialCommunityIcons>["name"];
  tint: string;
  label: string;
  value: string;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.stat}>
      <View
        style={[styles.statIcon, { backgroundColor: withAlpha(tint, 0.12) }]}
      >
        <MaterialCommunityIcons name={icon} size={14} color={tint} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.statLabel} numberOfLines={1}>
          {label}
        </Text>
        <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </Text>
      </View>
    </View>
  );
}

export default function WalletDetailScreen() {
  const { t, i18n } = useTranslation();
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const { walletId } = useLocalSearchParams<{ walletId: string }>();
  const { active } = useSpaces();
  const { user } = useAuth();
  const { money, hidden, toggle } = usePrivacy();
  const spaceId = active?.id ?? null;

  const [offset, setOffset] = useState(0);
  const { from, to } = monthRange(offset);
  const [archiving, setArchiving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [format, setFormat] = useState<ExportFormat>("pdf");
  // Label jenis dompet mengikuti bahasa aktif; fallback ke label bawaan
  const typeLabel = (type: WalletType) =>
    t(`wallet.type.${type}`, { defaultValue: WALLET_TYPE_LABEL[type] });

  // Info dompet diambil dari daftar dompet space aktif
  const wallets = useLoad(
    () => (spaceId ? financeApi.wallets(spaceId) : Promise.resolve(null)),
    [spaceId],
  );
  const wallet = wallets.data?.find((w) => w.id === walletId) ?? null;

  // Transaksi dompet ini pada bulan terpilih (halaman pertama)
  const txs = useLoad(
    () =>
      spaceId && walletId
        ? financeApi.transactions(spaceId, { from, to, walletId })
        : Promise.resolve(null),
    [spaceId, walletId, offset],
  );

  // Halaman berikutnya disimpan terpisah dan di-reset setiap halaman pertama berubah
  const [more, setMore] = useState<Tx[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState(false);
  const busy = useRef(false);

  useEffect(() => {
    setMore([]);
    setCursor(txs.data?.nextCursor ?? null);
    setMoreError(false);
  }, [txs.data]);

  async function loadMore() {
    if (!spaceId || !walletId || !cursor || busy.current) return;
    busy.current = true;
    setLoadingMore(true);
    setMoreError(false);
    try {
      const page = await financeApi.transactions(spaceId, {
        from,
        to,
        walletId,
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

  // Arah uang terhadap dompet ini: transfer masuk menambah, transfer keluar mengurangi
  const delta = (tx: Tx) => {
    if (tx.type === "INCOME") return tx.amount;
    if (tx.type === "EXPENSE") return -tx.amount;
    if (tx.toWallet?.id === walletId) return tx.amount;
    // transfer keluar: biaya admin ikut mengurangi dompet asal
    return -(tx.amount + (tx.fee ?? 0));
  };

  const items = useMemo(
    () => [...(txs.data?.items ?? []), ...more],
    [txs.data, more],
  );

  const groups = useMemo(() => {
    const map = new Map<string, Tx[]>();
    for (const tx of items) {
      const key = dayKey(new Date(tx.date));
      map.set(key, [...(map.get(key) ?? []), tx]);
    }
    return [...map.entries()].map(([key, list]) => ({
      key,
      txs: list,
      net: list.reduce((sum, x) => sum + delta(x), 0),
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, walletId]);

  const totals = useMemo(() => {
    let inflow = 0;
    let outflow = 0;
    for (const x of items) {
      const d = delta(x);
      if (d >= 0) inflow += d;
      else outflow += -d;
    }
    return { inflow, outflow };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, walletId]);

  const canAdd = !!active && hasRole(active.role, "MEMBER");
  const canManage =
    !!wallet &&
    (wallet.ownerId === user?.id ||
      (!!active && hasRole(active.role, "ADMIN")));

  async function archive() {
    if (!spaceId || !wallet) return;
    const ok = await confirmAction(
      t("wallets.archive.confirmTitle"),
      t("wallets.archive.confirmBody", {
        name: wallet.name,
        interpolation: { escapeValue: false },
      }),
      t("wallets.archive.confirmAction"),
    );
    if (!ok) return;
    setArchiving(true);
    try {
      await financeApi.archiveWallet(spaceId, wallet.id);
      router.back();
    } catch (e) {
      showMessage(t("wallets.archive.failTitle"), formErrorMessage(e));
      setArchiving(false);
    }
  }

  async function onExport() {
    if (!spaceId || !wallet || exporting) return;
    setExporting(true);
    try {
      const monthsLong = t("month.long", { returnObjects: true }) as string[];
      const periodLabel = `${monthsLong[from.getMonth()]} ${from.getFullYear()}`;
      const slug =
        wallet.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "") || "dompet";
      const r = await exportTransactions({
        spaceId,
        from,
        to,
        walletId: wallet.id,
        format,
        fileName: `mutasi-${slug}-${from.getFullYear()}-${String(from.getMonth() + 1).padStart(2, "0")}`,
        walletName: wallet.name,
        walletType: typeLabel(wallet.type),
        periodLabel,
        generatedAt: new Date().toLocaleDateString(
          i18n.language?.startsWith("id") ? "id-ID" : "en-US",
          { day: "numeric", month: "long", year: "numeric" },
        ),
        currency: "IDR",
        accent: colors.primary,
        dialogTitle: t("walletDetail.export.dialogTitle"),
        labels: {
          title: t("walletDetail.export.docTitle"),
          period: t("walletDetail.export.period"),
          generated: t("walletDetail.export.generated"),
          income: t("walletDetail.export.in"),
          expense: t("walletDetail.export.out"),
          net: t("walletDetail.export.net"),
          description: t("walletDetail.export.description"),
          noCategory: t("ui.noCategory"),
          empty: t("walletDetail.export.empty"),
        },
      });
      if (r.count === 0) {
        showMessage(
          t("walletDetail.export.failTitle"),
          t("walletDetail.export.empty"),
        );
      } else {
        setExportOpen(false);
      }
    } catch (e) {
      showMessage(t("walletDetail.export.failTitle"), formErrorMessage(e));
    } finally {
      setExporting(false);
    }
  }

  if (wallets.loading) {
    return (
      <Screen>
        <ScreenHeader title={t("wallets.title")} />
        <Loading />
      </Screen>
    );
  }
  if (wallets.error && !wallets.data) {
    return (
      <Screen>
        <ScreenHeader title={t("wallets.title")} />
        <InlineState
          icon="cloud-off-outline"
          title={t("wallets.loadError")}
          body={wallets.error.message}
          action={{
            label: t("common.retry"),
            onPress: wallets.retry,
            variant: "ghost",
          }}
        />
      </Screen>
    );
  }
  if (!wallet) {
    return (
      <Screen>
        <ScreenHeader title={t("wallets.title")} />
        <InlineState
          icon="wallet-outline"
          title={t("walletDetail.notFoundTitle")}
          body={t("walletDetail.notFoundBody")}
        />
      </Screen>
    );
  }

  /* ----- data tampilan ----- */
  const currency = "IDR";
  const isDebt = wallet.type === "CREDIT_CARD" || wallet.type === "PAYLATER";
  const balanceText = money(wallet.balance, currency);

  // Porsi dompet ini dari total saldo yang dihitung
  const totalCounted = (wallets.data ?? [])
    .filter((w) => w.includeInTotal)
    .reduce((sum, w) => sum + w.balance, 0);
  const share =
    wallet.includeInTotal && wallet.balance > 0 && totalCounted > 0
      ? Math.min(1, wallet.balance / totalCounted)
      : 0;

  // Detail: hanya yang punya nilai, ditata dua kolom
  const facts: { label: string; value: string }[] = [];
  if (wallet.institution)
    facts.push({
      label: t("walletDetail.institution"),
      value: wallet.institution,
    });
  if (wallet.accountLast4)
    facts.push({
      label: t("walletDetail.number"),
      value: `•••• ${wallet.accountLast4}`,
    });
  if (wallet.billingDay)
    facts.push({
      label: t("walletDetail.billingDay"),
      value: t("walletDetail.dayOfMonth", { day: wallet.billingDay }),
    });
  if (wallet.dueDay)
    facts.push({
      label: t("walletDetail.dueDay"),
      value: t("walletDetail.dayOfMonth", { day: wallet.dueDay }),
    });
  if (isDebt && wallet.creditLimit) {
    facts.push({
      label: t("walletDetail.creditLimit"),
      value: money(wallet.creditLimit, currency),
    });
    facts.push({
      label: t("walletDetail.remainingLimit"),
      value: money(Math.max(0, wallet.creditLimit + wallet.balance), currency),
    });
  }

  // Pemakaian limit untuk kartu kredit / paylater
  const limit = isDebt && wallet.creditLimit ? wallet.creditLimit : 0;
  const used = limit ? Math.max(0, -wallet.balance) : 0;
  const usedRatio = limit ? Math.min(1, used / limit) : 0;
  const nearLimit = usedRatio >= 0.8;

  const hasDetail = facts.length > 0 || limit > 0;

  return (
    <Screen
      refreshing={wallets.refreshing || txs.refreshing}
      onRefresh={() => {
        wallets.refresh();
        txs.refresh();
      }}
      onScroll={onScroll}
      footer={
        canAdd ? (
          <SaveButton
            title={t("addTx.title")}
            onPress={() => router.push("/add")}
          />
        ) : undefined
      }
    >
      <ScreenHeader title={wallet.name} subtitle={typeLabel(wallet.type)} />

      {/* Kartu utama: satu fokus, saldo */}
      <View
        style={styles.hero}
        accessible
        accessibilityLabel={t(
          isDebt ? "walletDetail.heroA11yBill" : "walletDetail.heroA11yBalance",
          {
            name: wallet.name,
            amount: balanceText,
            interpolation: { escapeValue: false },
          },
        )}
      >
        <View style={styles.heroTop}>
          <View style={styles.heroBadge}>
            <MaterialCommunityIcons
              name={TYPE_ICON[wallet.type] ?? "wallet-outline"}
              size={15}
              color={colors.onPrimary}
            />
            <Text style={styles.heroBadgeText} numberOfLines={1}>
              {typeLabel(wallet.type)}
            </Text>
          </View>
          {!wallet.includeInTotal ? (
            <Text style={styles.heroNote}>{t("wallets.tagExcluded")}</Text>
          ) : null}
        </View>

        <View style={{ gap: 2 }}>
          <Text style={styles.heroLabel}>
            {isDebt ? t("walletDetail.currentBill") : t("wallets.balance")}
          </Text>
          <Text
            style={styles.heroBalance}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {balanceText}
          </Text>
        </View>

        {share > 0 ? (
          <View style={{ gap: 6 }}>
            <View style={styles.heroTrack}>
              <View style={[styles.heroFill, { width: `${share * 100}%` }]} />
            </View>
            <Text style={styles.heroNote}>
              {t("wallets.share", { percent: Math.round(share * 100) })}
            </Text>
          </View>
        ) : null}
      </View>

      {/* Detail dompet (hanya kalau ada isinya) */}
      {hasDetail ? (
        <View style={styles.section}>
          <SectionTitle>{t("walletDetail.detail")}</SectionTitle>
          <View style={styles.card}>
            {facts.length > 0 ? (
              <View style={styles.factGrid}>
                {facts.map((f, i) => (
                  <Fact
                    key={f.label}
                    label={f.label}
                    value={f.value}
                    borderLeft={i % 2 === 1}
                    borderTop={i >= 2}
                  />
                ))}
              </View>
            ) : null}

            {limit > 0 ? (
              <View style={[styles.usage, facts.length > 0 && styles.usageTop]}>
                <View style={styles.usageRow}>
                  <Text style={styles.factLabel}>
                    {t("walletDetail.limitUsage")}
                  </Text>
                  <Text
                    style={[
                      styles.usagePct,
                      nearLimit && { color: colors.error },
                    ]}
                  >
                    {Math.round(usedRatio * 100)}%
                  </Text>
                </View>
                <View style={styles.track}>
                  <View
                    style={[
                      styles.fill,
                      {
                        width: `${usedRatio * 100}%`,
                        backgroundColor: nearLimit
                          ? colors.error
                          : colors.primary,
                      },
                    ]}
                  />
                </View>
              </View>
            ) : null}
          </View>
        </View>
      ) : null}

      {/* Transaksi */}
      <View style={styles.section}>
        <View style={styles.sectionHead}>
          <SectionTitle>{t("transactions.title")}</SectionTitle>
          <Pressable
            onPress={() => setExportOpen(true)}
            disabled={txs.loading}
            accessibilityRole="button"
            accessibilityLabel={t("walletDetail.export.a11y")}
            hitSlop={6}
            style={({ pressed }) => [
              styles.exportBtn,
              (pressed || txs.loading) && { opacity: 0.6 },
            ]}
          >
            <MaterialCommunityIcons
              name="download-outline"
              size={14}
              color={colors.ink}
            />
            <Text style={styles.exportText}>
              {t("walletDetail.export.button")}
            </Text>
          </Pressable>
        </View>
        <MonthStepper from={from} offset={offset} onChange={setOffset} />

        <View style={styles.summary}>
          <Stat
            icon="arrow-down"
            tint={colors.positive}
            label={t("transactions.filters.INCOME")}
            value={money(totals.inflow, currency)}
          />
          <View style={styles.statLine} />
          <Stat
            icon="arrow-up"
            tint={colors.error}
            label={t("transactions.filters.EXPENSE")}
            value={money(totals.outflow, currency)}
          />
        </View>

        {txs.loading ? (
          <TxSkeleton />
        ) : txs.error && !txs.data ? (
          <InlineState
            icon="cloud-off-outline"
            title={t("transactions.loadError")}
            body={txs.error.message}
            action={{
              label: t("common.retry"),
              onPress: txs.retry,
              variant: "ghost",
            }}
          />
        ) : groups.length === 0 ? (
          <InlineState
            icon="receipt-outline"
            title={t("transactions.empty.title")}
            body={t("walletDetail.monthEmpty")}
          />
        ) : (
          <>
            {groups.map((g, i) => {
              // hari terakhir bisa belum lengkap kalau masih ada halaman berikutnya
              const partial = i === groups.length - 1 && !!cursor;
              const sign = g.net > 0 ? "+" : g.net < 0 ? "-" : "";
              return (
                <View key={g.key} style={styles.group}>
                  <View style={styles.groupHeader}>
                    <Text style={styles.day} numberOfLines={1}>
                      {dayLabel(g.key)}
                    </Text>
                    {!partial && g.net !== 0 ? (
                      <Text
                        style={[
                          styles.dayTotal,
                          g.net > 0 && { color: colors.primary },
                        ]}
                      >
                        {sign}
                        {money(Math.abs(g.net), currency)}
                      </Text>
                    ) : null}
                  </View>
                  <View style={styles.card}>
                    <View style={{ paddingHorizontal: space.md }}>
                      {g.txs.map((tx, j) => (
                        <View key={tx.id}>
                          {j > 0 ? <Divider /> : null}
                          <TxRow
                            tx={tx}
                            currency={currency}
                            showAuthor={!!active && active.type !== "PERSONAL"}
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
                </View>
              );
            })}

            {loadingMore ? (
              <View style={styles.footer}>
                <ActivityIndicator color={colors.primary} />
              </View>
            ) : moreError ? (
              <Pressable
                onPress={loadMore}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.retryBtn,
                  pressed && { opacity: 0.7 },
                ]}
              >
                <MaterialCommunityIcons
                  name="refresh"
                  size={16}
                  color={colors.ink}
                />
                <Text style={styles.retryText}>
                  {t("transactions.moreError")}
                </Text>
              </Pressable>
            ) : null}
          </>
        )}
      </View>

      {/* Aksi merusak: sengaja tidak mencolok */}
      {canManage ? (
        <Pressable
          onPress={archive}
          disabled={archiving}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.archive,
            (pressed || archiving) && { opacity: 0.6 },
          ]}
        >
          {archiving ? (
            <ActivityIndicator size="small" color={colors.error} />
          ) : (
            <Text style={styles.archiveText}>
              {t("walletDetail.archiveButton")}
            </Text>
          )}
        </Pressable>
      ) : null}
      <BottomSheet
        visible={exportOpen}
        onClose={() => !exporting && setExportOpen(false)}
        title={t("walletDetail.export.dialogTitle")}
      >
        <View style={{ gap: space.md }}>
          <FormatTabs
            value={format}
            onChange={setFormat}
            disabled={exporting}
          />
          <SaveButton
            title={t("walletDetail.export.button")}
            onPress={onExport}
            loading={exporting}
          />
        </View>
      </BottomSheet>
    </Screen>
  );
}

const createStyles = (c: Colors) =>
  StyleSheet.create({
    section: { gap: space.sm },
    sectionHead: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: space.sm,
    },
    exportBtn: {
      minHeight: 28,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 5,
      paddingHorizontal: 10,
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    exportText: { fontSize: 12, fontWeight: "500", color: c.ink },

    /* kartu utama: warna tema */
    hero: {
      padding: space.md + 2,
      gap: space.md + 2,
      borderRadius: R,
      backgroundColor: c.primary,
    },
    heroTop: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: space.sm,
    },
    heroBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      maxWidth: "70%",
      paddingVertical: 4,
      paddingHorizontal: 8,
      borderRadius: R,
      backgroundColor: withAlpha(c.onPrimary, 0.16),
    },
    heroBadgeText: {
      flexShrink: 1,
      fontSize: 12,
      fontWeight: "600",
      color: c.onPrimary,
    },
    heroLabel: { fontSize: 12, color: withAlpha(c.onPrimary, 0.7) },
    heroBalance: {
      fontSize: 28,
      lineHeight: 34,
      fontWeight: "700",
      letterSpacing: -0.5,
      color: c.onPrimary,
    },
    heroTrack: {
      height: 4,
      borderRadius: 2,
      backgroundColor: withAlpha(c.onPrimary, 0.22),
      overflow: "hidden",
    },
    heroFill: { height: 4, borderRadius: 2, backgroundColor: c.onPrimary },
    heroNote: { fontSize: 11, color: withAlpha(c.onPrimary, 0.7) },

    card: {
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
      overflow: "hidden",
    },

    /* detail: grid dua kolom */
    factGrid: { flexDirection: "row", flexWrap: "wrap" },
    fact: {
      width: "50%",
      paddingVertical: 10,
      paddingHorizontal: space.md,
      gap: 2,
    },
    factLeft: {
      borderLeftWidth: StyleSheet.hairlineWidth,
      borderLeftColor: c.line,
    },
    factTop: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: c.line,
    },
    factLabel: { fontSize: 11, color: c.muted },
    factValue: { fontSize: 14, fontWeight: "600", color: c.ink },

    /* pemakaian limit */
    usage: { padding: space.md, gap: 8 },
    usageTop: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: c.line,
    },
    usageRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    usagePct: { fontSize: 12, fontWeight: "600", color: c.ink },
    track: {
      height: 6,
      borderRadius: 3,
      backgroundColor: c.track,
      overflow: "hidden",
    },
    fill: { height: 6, borderRadius: 3 },

    /* ringkasan bulan */
    summary: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 8,
      paddingHorizontal: 10,
      borderRadius: R,
      backgroundColor: c.paper,
    },
    stat: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8 },
    statIcon: {
      width: 24,
      height: 24,
      borderRadius: R,
      alignItems: "center",
      justifyContent: "center",
    },
    statLabel: { fontSize: 11, color: c.muted },
    statValue: { fontSize: 13, fontWeight: "600", color: c.ink },
    statLine: {
      width: StyleSheet.hairlineWidth,
      alignSelf: "stretch",
      marginHorizontal: 10,
      backgroundColor: c.line,
    },
    group: { gap: 6 },
    groupHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: space.sm,
      paddingHorizontal: 2,
      marginTop: 4,
    },
    day: { flex: 1, fontSize: 12, fontWeight: "600" },
    dayTotal: { fontSize: 12, fontWeight: "600", color: c.muted },
    footer: { alignItems: "center", paddingVertical: space.md },
    retryBtn: {
      minHeight: 36,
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

    /* arsipkan */
    archive: {
      alignSelf: "center",
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingVertical: space.sm + 2,
      paddingHorizontal: space.md,
    },
    archiveText: { fontSize: 13, fontWeight: "500", color: c.error },
  });
