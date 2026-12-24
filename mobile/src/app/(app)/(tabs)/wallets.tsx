import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";
import { WalletGlyph } from "../../../components/CategoryGlyph";
import { SpaceSwitcher } from "../../../components/FinanceUI";
import { InlineState } from "../../../components/InlineState";
import {
  confirmAction,
  Loading,
  Screen,
  showMessage,
} from "../../../components/SpaceUI";
import { useAuth } from "../../../lib/auth";
import { financeApi, WALLET_TYPE_LABEL } from "../../../lib/finance";
import { formatMoney } from "../../../lib/format";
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
import { BottomSheet } from "../../../components/BottomSheet";
import { usePrivacy } from "../../../lib/privacy";
import { PrivacyToggle } from "../../../components/PrivacyToggle";

const R = 4;
const BTN_H = 28;

function AddButton({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  const c = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t("wallets.addA11y")}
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
      accessibilityLabel={t("wallets.menuA11y")}
      hitSlop={6}
      style={({ pressed }) => [styles.moreBtn, pressed && { opacity: 0.7 }]}
    >
      <MaterialCommunityIcons
        name="dots-horizontal"
        size={18}
        color={c.primary}
      />
    </Pressable>
  );
}

function MenuRow({
  icon,
  title,
  subtitle,
  onPress,
}: {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  title: string;
  subtitle: string;
  onPress: () => void;
}) {
  const c = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.menuRow, pressed && { opacity: 0.8 }]}
    >
      <View style={styles.menuIcon}>
        <MaterialCommunityIcons name={icon} size={18} color={c.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.menuTitle}>{title}</Text>
        <Text style={styles.menuSub} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      <MaterialCommunityIcons
        name="chevron-right"
        size={16}
        color={c.placeholder}
      />
    </Pressable>
  );
}

function Stat({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub: string;
  tone?: string;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel} numberOfLines={1}>
        {label}
      </Text>
      <Text
        style={[styles.statValue, tone ? { color: tone } : null]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {value}
      </Text>
      <Text style={styles.statSub} numberOfLines={1}>
        {sub}
      </Text>
    </View>
  );
}

export default function WalletsScreen() {
  const { t } = useTranslation();
  const c = useColors();
  const styles = useThemedStyles(createStyles);
  const { active } = useSpaces();
  const { user } = useAuth();
  const spaceId = active?.id ?? null;
  const [archiving, setArchiving] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const { money } = usePrivacy();

  function go(path: "/budgets" | "/goals" | "/debts" | "/wishlist") {
    setMenuOpen(false);
    router.push(path);
  }
  const { data, error, loading, refreshing, refresh, reload, retry } = useLoad(
    () => (spaceId ? financeApi.wallets(spaceId) : Promise.resolve(null)),
    [spaceId],
  );

  const canCreate = !!active && hasRole(active.role, "MEMBER");
  const wallets = data ?? [];
  const counted = wallets.filter((w) => w.includeInTotal);
  const total = counted.reduce((sum, w) => sum + w.balance, 0);
  const biggest = counted.reduce<(typeof wallets)[number] | null>(
    (max, w) => (!max || w.balance > max.balance ? w : max),
    null,
  );

  async function archive(id: string, name: string) {
    if (!spaceId) return;
    const ok = await confirmAction(
      t("wallets.archive.confirmTitle"),
      t("wallets.archive.confirmBody", {
        name,
        interpolation: { escapeValue: false },
      }),
      t("wallets.archive.confirmAction"),
    );
    if (!ok) return;
    setArchiving(id);
    try {
      await financeApi.archiveWallet(spaceId, id);
      reload();
    } catch (e) {
      showMessage(t("wallets.archive.failTitle"), formErrorMessage(e));
    } finally {
      setArchiving(null);
    }
  }

  return (
    <Screen
      edges={["top"]}
      refreshing={refreshing}
      onRefresh={refresh}
      stickyHeader={
        <View style={styles.headerRow}>
          <Text style={styles.title} accessibilityRole="header">
            {t("wallets.title")}
          </Text>
          <View style={styles.headerActions}>
            <SpaceSwitcher variant="pill" />
            <PrivacyToggle size={BTN_H} />
            <MoreButton onPress={() => setMenuOpen(true)} />
            {canCreate ? (
              <AddButton onPress={() => router.push("/wallets/new")} />
            ) : null}
          </View>
        </View>
      }
    >
      {loading ? (
        <Loading />
      ) : error && !data ? (
        <InlineState
          icon="cloud-off-outline"
          title={t("wallets.loadError")}
          body={error.message}
          action={{
            label: t("common.retry"),
            onPress: retry,
            variant: "ghost",
          }}
        />
      ) : wallets.length === 0 ? (
        <InlineState
          icon="wallet-outline"
          title={t("wallets.empty.title")}
          body={t("wallets.empty.body")}
          action={
            canCreate
              ? {
                  label: t("wallets.empty.action"),
                  onPress: () => router.push("/wallets/new"),
                }
              : undefined
          }
        />
      ) : (
        <>
          <View style={styles.summary}>
            <Stat
              label={t("wallets.stats.totalBalance")}
              value={money(total)}
              sub={t("wallets.stats.totalSub", { count: counted.length })}
              tone={total < 0 ? c.error : undefined}
            />
            <View style={styles.statLine} />
            <Stat
              label={t("wallets.stats.wallets")}
              value={String(wallets.length)}
              sub={
                wallets.length > counted.length
                  ? t("wallets.stats.excluded", {
                      count: wallets.length - counted.length,
                    })
                  : t("wallets.stats.total")
              }
            />
            <View style={styles.statLine} />
            <Stat
              label={t("wallets.stats.biggest")}
              value={biggest ? money(biggest.balance) : "-"}
              sub={biggest?.name ?? "-"}
            />
          </View>

          <View style={styles.stack}>
            {wallets.map((w) => {
              const canManage =
                w.ownerId === user?.id ||
                (!!active && hasRole(active.role, "ADMIN"));
              const isArchiving = archiving === w.id;
              const share =
                w.includeInTotal && w.balance > 0 && total > 0
                  ? Math.min(1, w.balance / total)
                  : 0;
              const negative = w.balance < 0;

              return (
                <Pressable
                  key={w.id}
                  onPress={() =>
                    router.push({
                      pathname: "/wallets/[walletId]",
                      params: { walletId: w.id },
                    })
                  }
                  style={({ pressed }) => [
                    styles.wCard,
                    pressed && { opacity: 0.85 },
                  ]}
                >
                  <View style={styles.wTop}>
                    <WalletGlyph type={w.type} size={36} />

                    <View style={styles.body}>
                      <View style={styles.nameLine}>
                        <Text style={styles.name} numberOfLines={1}>
                          {w.name}
                        </Text>
                        {!w.includeInTotal ? (
                          <Text style={styles.tag}>
                            {t("wallets.tagExcluded")}
                          </Text>
                        ) : null}
                      </View>
                      <Text style={styles.meta} numberOfLines={1}>
                        {t(`wallet.type.${w.type}`, {
                          defaultValue: WALLET_TYPE_LABEL[w.type],
                        })}
                        {w.institution ? ` - ${w.institution}` : ""}
                      </Text>
                    </View>

                    <Text
                      style={[styles.balance, negative && { color: c.error }]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                    >
                      {money(w.balance)}
                    </Text>

                    {canManage ? (
                      <Pressable
                        hitSlop={8}
                        disabled={isArchiving}
                        onPress={() => archive(w.id, w.name)}
                        accessibilityRole="button"
                        accessibilityLabel={t("wallets.archive.a11y", {
                          name: w.name,
                          interpolation: { escapeValue: false },
                        })}
                        style={({ pressed }) => [
                          styles.iconBtn,
                          pressed && { opacity: 0.6 },
                        ]}
                      >
                        {isArchiving ? (
                          <ActivityIndicator size="small" color={c.muted} />
                        ) : (
                          <MaterialCommunityIcons
                            name="archive-outline"
                            size={16}
                            color={c.muted}
                          />
                        )}
                      </Pressable>
                    ) : null}
                  </View>

                  {w.includeInTotal && !negative ? (
                    <View style={styles.shareRow}>
                      <View style={styles.track}>
                        <View
                          style={[styles.fill, { width: `${share * 100}%` }]}
                        />
                      </View>
                      <Text style={styles.shareText}>
                        {t("wallets.share", {
                          percent: Math.round(share * 100),
                        })}
                      </Text>
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </>
      )}
      <View style={{ height: 20 }} />
      <BottomSheet
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        title={t("wallets.menu.title")}
        subtitle={t("wallets.menu.subtitle")}
      >
        <View style={styles.menuList}>
          <MenuRow
            icon="chart-pie"
            title={t("wallets.menu.budgets.title")}
            subtitle={t("wallets.menu.budgets.subtitle")}
            onPress={() => go("/budgets")}
          />
          <MenuRow
            icon="heart-outline"
            title={t("wallets.menu.wishlist.title", {
              defaultValue: "Wishlist",
            })}
            subtitle={t("wallets.menu.wishlist.subtitle", {
              defaultValue: "Tunda dulu sebelum membeli",
            })}
            onPress={() => go("/wishlist")}
          />
          <MenuRow
            icon="flag-outline"
            title={t("wallets.menu.goals.title")}
            subtitle={t("wallets.menu.goals.subtitle")}
            onPress={() => go("/goals")}
          />
          <MenuRow
            icon="swap-horizontal"
            title={t("wallets.menu.debts.title")}
            subtitle={t("wallets.menu.debts.subtitle")}
            onPress={() => go("/debts")}
          />
          <MenuRow
            icon="target"
            title={t("wallets.menu.challenges.title")}
            subtitle={t("wallets.menu.challenges.subtitle")}
            onPress={() => go("/challenges")}
          />
        </View>
      </BottomSheet>
    </Screen>
  );
}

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
      width: BTN_H,
      height: BTN_H,
      borderRadius: R,
      backgroundColor: c.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    moreBtn: {
      width: BTN_H,
      height: BTN_H,
      borderRadius: 4,
      backgroundColor: c.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    stack: { gap: space.sm },
    wCard: {
      paddingVertical: space.sm + 2,
      paddingHorizontal: space.md,
      gap: space.sm,
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    wTop: { flexDirection: "row", alignItems: "center", gap: space.sm + 2 },
    body: { flex: 1, gap: 1, minWidth: 0 },
    nameLine: { flexDirection: "row", alignItems: "center", gap: 6 },
    name: { flexShrink: 1, fontSize: 14, fontWeight: "600", color: c.ink },
    meta: { fontSize: 11, color: c.muted },
    balance: {
      maxWidth: "42%",
      fontSize: 14,
      fontWeight: "700",
      letterSpacing: -0.2,
      color: c.ink,
      textAlign: "right",
    },
    iconBtn: {
      width: 24,
      height: 24,
      marginRight: -4,
      alignItems: "center",
      justifyContent: "center",
    },
    shareRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    track: {
      flex: 1,
      height: 4,
      borderRadius: 2,
      backgroundColor: c.track,
      overflow: "hidden",
    },
    fill: { height: 4, borderRadius: 2, backgroundColor: c.primary },
    shareText: { fontSize: 10, color: c.muted },
    menuList: { gap: space.sm },
    menuRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: space.sm + 2,
      padding: space.sm + 2,
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    menuIcon: {
      width: 32,
      height: 32,
      borderRadius: R - 2,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.primarySoft,
    },
    menuTitle: { fontSize: 14, fontWeight: "600", color: c.ink },
    menuSub: { fontSize: 12, color: c.muted, marginTop: 1 },
    tag: {
      fontSize: 10,
      fontWeight: "600",
      color: c.muted,
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: R - 2,
      overflow: "hidden",
      backgroundColor: c.paper,
    },
    outlineBtn: {
      width: BTN_H,
      height: BTN_H,
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    balanceLabel: { fontSize: 11, color: c.muted },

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
    stat: {
      flex: 1,
      alignItems: "center",
      marginBottom: -4,
      gap: 2,
      paddingHorizontal: 4,
    },
    statLabel: { fontSize: 11, color: c.muted },
    statValue: { fontSize: 14, fontWeight: "700", color: c.ink },
    statSub: { fontSize: 11, color: c.muted, marginBottom: 10 },
    statLine: {
      width: StyleSheet.hairlineWidth,
      alignSelf: "stretch",
      backgroundColor: c.line,
    },
  });
