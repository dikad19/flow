import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { useTranslation } from "react-i18next";
import type { SettlementOverview } from "../lib/finance";
import { Avatar } from "./Avatar";
import { formatMoney } from "../lib/format";
import type { SpaceDetail, SpaceSummary } from "../lib/spaces";
import {
  useColors,
  useThemedStyles,
  withAlpha,
  type Colors,
} from "../lib/theme";
import { AvatarFrame } from "./AvatarFrame";
import { Skeleton } from "./Skeleton";

const R = 6;
const MAX_MEMBERS_SHOWN = 3;
const AVATAR_SIZE = 24;
const MAX_FONT_SCALE = 1.3;

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

type Action = {
  key: string;
  icon: IconName;
  label: string;
  onPress: () => void;
  /** angka kecil di pojok ikon, mis. jumlah yang menunggu konfirmasi */
  badge?: number;
};

export function SpaceWidgetSkeleton({ rows = 3 }: { rows?: number }) {
  const styles = useThemedStyles(makeStyles);
  const bone = (box: number, width: number, height: number) => (
    <View style={{ height: box, justifyContent: "center" }}>
      <Skeleton tone="dark" width={width} height={height} radius={4} />
    </View>
  );

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          {bone(20, 90, 13)}
          {bone(16, 160, 10)}
        </View>
        <Skeleton tone="dark" width={40} height={24} radius={12} />
      </View>

      <View>
        {Array.from({ length: rows }, (_, i) => (
          <View key={i} style={[styles.row, i > 0 && styles.rowDivider]}>
            <Skeleton tone="dark" width={28} height={28} radius={4} />
            {bone(18, 110, 11)}
          </View>
        ))}
      </View>
    </View>
  );
}

export function SpaceWidget({
  space,
  detail,
  overview,
  pendingInvites,
  currency,
  style,
}: {
  space: SpaceSummary;
  /** null/undefined = belum dimuat atau gagal; widget tetap tampil tanpa anggota */
  detail?: SpaceDetail | null;
  overview?: SettlementOverview | null;
  pendingInvites: number;
  currency: string;
  /** mis. { flex: 1 } supaya tinggi kartu sama di dalam carousel */
  style?: StyleProp<ViewStyle>;
}) {
  const { t } = useTranslation();
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);

  const shared = space.type !== "PERSONAL";
  const canInvite =
    shared && (space.role === "OWNER" || space.role === "ADMIN");

  const openDetail = () =>
    router.push({
      pathname: "/spaces/[spaceId]",
      params: { spaceId: space.id },
    });

  const typeLabel = t(`spaces.types.${space.type}`);
  const roleLabel = t(`spaces.roles.${space.role}`);
  const meta = shared
    ? t("spaceWidget.meta", {
        type: typeLabel,
        count: space.memberCount,
        role: roleLabel,
        interpolation: { escapeValue: false },
      })
    : typeLabel;

  // Utang/piutang antar anggota
  const owe = (overview?.youOwe ?? []).reduce((s, d) => s + d.amount, 0);
  const owed = (overview?.owedToYou ?? []).reduce((s, d) => s + d.amount, 0);
  const awaiting = (overview?.pending ?? []).filter(
    (p) => p.direction === "IN",
  ).length;

  const actions: Action[] = shared
    ? [
        ...(canInvite
          ? [
              {
                key: "invite",
                icon: "account-plus-outline" as IconName,
                label: t("spaceWidget.invite"),
                onPress: () =>
                  router.push({
                    pathname: "/spaces/[spaceId]/invite",
                    params: { spaceId: space.id },
                  }),
              },
            ]
          : []),
        {
          key: "settlements",
          icon: "receipt-text-outline",
          label: t("spaceWidget.settlements"),
          onPress: () => router.push("/settlements"),
          badge: awaiting,
        },
        {
          key: "leaderboard",
          icon: "trophy-outline",
          label: t("spaceWidget.leaderboard"),
          onPress: () => router.push("/leaderboard"),
        },
        {
          key: "goals",
          icon: "flag-outline",
          label: t("spaceWidget.goals"),
          onPress: () => router.push("/goals"),
        },
      ]
    : [
        {
          key: "goals",
          icon: "flag-outline",
          label: t("spaceWidget.goals"),
          onPress: () => router.push("/goals"),
        },
        {
          key: "budgets",
          icon: "chart-pie",
          label: t("spaceWidget.budgets"),
          onPress: () => router.push("/budgets"),
        },
        {
          key: "debts",
          icon: "swap-horizontal",
          label: t("spaceWidget.debts"),
          onPress: () => router.push("/debts"),
        },
      ];

  const members = detail?.members ?? [];
  const shownMembers = members.slice(0, MAX_MEMBERS_SHOWN);
  const extra = members.length - shownMembers.length;

  const hasBalance = owe > 0 || owed > 0;

  return (
    <View style={[styles.card, style]}>
      {/* Header: ketuk untuk membuka detail space */}
      <Pressable
        onPress={openDetail}
        accessibilityRole="button"
        accessibilityLabel={`${space.name}. ${meta}`}
        accessibilityHint={t("spaceWidget.open")}
        android_ripple={{ color: withAlpha(colors.primary, 0.12) }}
        style={({ pressed }) => [styles.header, pressed && styles.pressed]}
      >
        <View style={styles.headerText}>
          <Text
            style={styles.name}
            numberOfLines={1}
            maxFontSizeMultiplier={MAX_FONT_SCALE}
          >
            {space.name}
          </Text>
          <Text
            style={styles.meta}
            numberOfLines={1}
            maxFontSizeMultiplier={MAX_FONT_SCALE}
          >
            {meta}
          </Text>
        </View>
        {shownMembers.length > 0 ? (
          <View
            style={styles.avatars}
            accessible={false}
            importantForAccessibility="no-hide-descendants"
          >
            {shownMembers.map((m, i) => (
              <View key={m.id} style={[styles.ring, i > 0 && styles.overlap]}>
                <AvatarFrame size={AVATAR_SIZE} bordered={false}>
                  <Avatar
                    circle
                    avatarKey={m.avatarKey}
                    avatarUrl={m.avatarUrl}
                    name={m.nickname || m.name || m.username}
                    size={AVATAR_SIZE}
                  />
                </AvatarFrame>
              </View>
            ))}
            {extra > 0 ? (
              <View style={[styles.ring, styles.overlap]}>
                <View style={styles.more}>
                  <Text style={styles.moreText}>+{extra}</Text>
                </View>
              </View>
            ) : null}
          </View>
        ) : null}
        <MaterialCommunityIcons
          name="chevron-right"
          size={16}
          color={colors.placeholder}
        />
      </Pressable>

      {/* Hal yang butuh perhatian */}
      {awaiting > 0 || pendingInvites > 0 ? (
        <View style={styles.notices}>
          {awaiting > 0 ? (
            <Notice
              icon="receipt-text-outline"
              text={t("spaceWidget.awaiting", { count: awaiting })}
              onPress={() => router.push("/settlements")}
            />
          ) : null}
          {pendingInvites > 0 ? (
            <Notice
              icon="email-alert-outline"
              text={t("spaceWidget.invites", { count: pendingInvites })}
              onPress={() => router.push("/invitations")}
            />
          ) : null}
        </View>
      ) : null}

      {/* Utang dan piutang antar anggota */}
      {shared && hasBalance ? (
        <View style={styles.balances}>
          <View style={styles.balance}>
            <View style={styles.balanceHead}>
              <MaterialCommunityIcons
                name="arrow-up-circle-outline"
                size={14}
                color={owe > 0 ? colors.error : colors.muted}
              />
              <Text
                style={styles.balanceLabel}
                maxFontSizeMultiplier={MAX_FONT_SCALE}
              >
                {t("spaceWidget.owe")}
              </Text>
            </View>
            <Text
              style={[styles.balanceValue, owe > 0 && { color: colors.error }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
              maxFontSizeMultiplier={MAX_FONT_SCALE}
            >
              {formatMoney(owe, currency)}
            </Text>
          </View>
          <View style={styles.balanceLine} />
          <View style={styles.balance}>
            <View style={styles.balanceHead}>
              <MaterialCommunityIcons
                name="arrow-down-circle-outline"
                size={14}
                color={owed > 0 ? colors.primary : colors.muted}
              />
              <Text
                style={styles.balanceLabel}
                maxFontSizeMultiplier={MAX_FONT_SCALE}
              >
                {t("spaceWidget.owed")}
              </Text>
            </View>
            <Text
              style={[
                styles.balanceValue,
                owed > 0 && { color: colors.primary },
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
              maxFontSizeMultiplier={MAX_FONT_SCALE}
            >
              {formatMoney(owed, currency)}
            </Text>
          </View>
        </View>
      ) : null}

      {/* Pintasan: list baris seperti di halaman detail space */}
      <View>
        {actions.map((a, i) => (
          <Pressable
            key={a.key}
            onPress={a.onPress}
            accessibilityRole="button"
            accessibilityLabel={a.badge ? `${a.label}, ${a.badge}` : a.label}
            android_ripple={{ color: withAlpha(colors.primary, 0.12) }}
            style={({ pressed }) => [
              styles.row,
              i > 0 && styles.rowDivider,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.rowIcon}>
              <MaterialCommunityIcons
                name={a.icon}
                size={17}
                color={colors.primary}
              />
            </View>
            <Text
              style={styles.rowTitle}
              numberOfLines={1}
              maxFontSizeMultiplier={MAX_FONT_SCALE}
            >
              {a.label}
            </Text>
            {a.badge ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>
                  {a.badge > 9 ? "9+" : a.badge}
                </Text>
              </View>
            ) : null}
            <MaterialCommunityIcons
              name="chevron-right"
              size={16}
              color={colors.placeholder}
            />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function Notice({
  icon,
  text,
  onPress,
}: {
  icon: IconName;
  text: string;
  onPress: () => void;
}) {
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={text}
      android_ripple={{ color: withAlpha(colors.primary, 0.15) }}
      style={({ pressed }) => [styles.notice, pressed && styles.noticePressed]}
    >
      <MaterialCommunityIcons name={icon} size={16} color={colors.primary} />
      <Text
        style={styles.noticeText}
        numberOfLines={2}
        maxFontSizeMultiplier={MAX_FONT_SCALE}
      >
        {text}
      </Text>
      <MaterialCommunityIcons
        name="chevron-right"
        size={14}
        color={colors.placeholder}
      />
    </Pressable>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    card: {
      gap: 12,
      padding: 12,
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    pressed: { backgroundColor: withAlpha(c.primary, 0.06) },

    header: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      minHeight: 40,
      marginHorizontal: -6,
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: R,
    },
    headerText: { flex: 1, gap: 2 },
    name: { fontSize: 15, fontWeight: "600", color: c.ink, lineHeight: 20 },
    meta: { fontSize: 12, color: c.muted, lineHeight: 16 },

    avatars: { flexDirection: "row", alignItems: "center" },
    ring: {
      borderRadius: 999,
      borderWidth: 1.5,
      borderColor: c.primary,
      backgroundColor: c.surface,
    },
    overlap: { marginLeft: -8 },
    more: {
      minWidth: AVATAR_SIZE,
      height: AVATAR_SIZE,
      paddingHorizontal: 4,
      borderRadius: AVATAR_SIZE / 2,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.track,
    },
    moreText: { fontSize: 11, fontWeight: "600", color: c.muted },

    notices: { gap: 8 },
    notice: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      minHeight: 40,
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderRadius: R,
      borderWidth: 1,
      borderColor: withAlpha(c.primary, 0.2),
      backgroundColor: c.primarySoft,
      overflow: "hidden",
    },
    noticePressed: { backgroundColor: withAlpha(c.primary, 0.16) },
    noticeText: { flex: 1, fontSize: 12, fontWeight: "500", color: c.ink },

    balances: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 10,
      borderRadius: R,
      backgroundColor: c.paper,
    },
    balance: { flex: 1, alignItems: "center", gap: 4, paddingHorizontal: 10 },
    balanceHead: { flexDirection: "row", alignItems: "center", gap: 4 },
    balanceLabel: { fontSize: 12, color: c.muted },
    balanceValue: { fontSize: 14, fontWeight: "700", color: c.ink },
    balanceLine: {
      width: StyleSheet.hairlineWidth,
      alignSelf: "stretch",
      backgroundColor: c.line,
    },

    // Pintasan sebagai list baris
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      minHeight: 42,
      paddingVertical: 10,
    },
    rowDivider: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: c.line,
    },
    rowIcon: {
      width: 28,
      height: 28,
      borderRadius: 4,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.primarySoft,
    },
    rowTitle: {
      flex: 1,
      fontSize: 13,
      fontWeight: "500",
      color: c.ink,
      lineHeight: 18,
    },
    badge: {
      minWidth: 18,
      height: 18,
      paddingHorizontal: 5,
      borderRadius: 9,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.error,
    },
    badgeText: { fontSize: 11, fontWeight: "700", color: "#FFFFFF" },
  });
