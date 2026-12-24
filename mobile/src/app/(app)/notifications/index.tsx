import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { categoryLabel } from "../../../components/CategoryGlyph";
import { InlineState } from "../../../components/InlineState";
import {
  ErrorState,
  Loading,
  Screen,
  ScreenHeader,
} from "../../../components/SpaceUI";
import {
  notificationsApi,
  type AppNotification,
  type NotificationType,
} from "../../../lib/notifications";
import { useColors, useThemedStyles, type Colors } from "../../../lib/theme";
import { useLoad } from "../../../lib/useLoad";

const R = 6;

const ICON: Record<
  NotificationType,
  keyof typeof MaterialCommunityIcons.glyphMap
> = {
  INVITATION_RECEIVED: "email-alert-outline",
  INVITATION_ACCEPTED: "account-plus-outline",
  INVITATION_DECLINED: "account-minus-outline",
  BUDGET_ALERT: "chart-pie",
  BILL_DUE: "calendar-outline",
  DEBT_DUE: "swap-horizontal",
  GOAL_ACHIEVED: "flag-outline",
  SETTLEMENT_REQUEST: "cash",
  SETTLEMENT_CONFIRMED: "check-all",
  SYSTEM: "bell-outline",
  WISHLIST_READY: "heart-outline",
};

function timeAgo(iso: string, t: TFunction, locale: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return t("notifications.time.justNow");
  if (s < 3600)
    return t("notifications.time.minutesAgo", { count: Math.floor(s / 60) });
  if (s < 86400)
    return t("notifications.time.hoursAgo", { count: Math.floor(s / 3600) });
  if (s < 7 * 86400)
    return t("notifications.time.daysAgo", { count: Math.floor(s / 86400) });
  return new Date(iso).toLocaleDateString(locale, {
    day: "numeric",
    month: "short",
  });
}

/** Tujuan tiap tipe dipetakan di sini, bukan dari data di database. */
function open(n: AppNotification) {
  switch (n.type) {
    case "INVITATION_RECEIVED":
      return router.push("/invitations");
    case "INVITATION_ACCEPTED":
    case "INVITATION_DECLINED": {
      const spaceId = n.data?.spaceId;
      if (typeof spaceId === "string") {
        return router.push({
          pathname: "/spaces/[spaceId]",
          params: { spaceId },
        });
      }
      return;
    }
    case "BUDGET_ALERT":
      return router.push("/budgets");
    case "GOAL_ACHIEVED":
      return router.push("/goals");
    case "DEBT_DUE":
      return router.push("/debts");
    case "WISHLIST_READY":
      return router.push("/wishlist");
    default:
      return;
  }
}

/**
 * Teks dirender di klien dari `type` + `data` supaya ikut bahasa user.
 * Kalau kunci terjemahan belum ada, jatuh ke teks Indonesia dari server.
 */
function titleOf(n: AppNotification, t: TFunction): string {
  const d = n.data ?? {};
  switch (n.type) {
    case "BUDGET_ALERT":
      return t(
        d.level === 2
          ? "notifications.budget.over"
          : "notifications.budget.warn",
        { defaultValue: n.title },
      );
    case "DEBT_DUE": {
      const kind = d.debtType === "RECEIVABLE" ? "receivable" : "debt";
      return t(`notifications.debt.${kind}.${String(d.state)}`, {
        defaultValue: n.title,
      });
    }
    case "WISHLIST_READY":
      return t("notificationTypes.WISHLIST_READY.title", {
        defaultValue: n.title,
      });
    case "GOAL_ACHIEVED":
      return t("notifications.goal.title", { defaultValue: n.title });
    default:
      return n.title;
  }
}

function bodyOf(n: AppNotification, t: TFunction): string | null {
  const d = n.data ?? {};
  switch (n.type) {
    case "BUDGET_ALERT": {
      const text = t("notifications.budget.body", {
        pct: d.pct,
        defaultValue: n.body ?? "",
      });
      return typeof d.name === "string"
        ? `${categoryLabel(d.name)} - ${text}`
        : text;
    }
    case "DEBT_DUE": {
      const name = typeof d.name === "string" ? d.name : "";
      const days = typeof d.daysLeft === "number" ? d.daysLeft : 0;
      if (d.state === "soon")
        return t("notifications.debt.bodySoon", {
          name,
          count: days,
          defaultValue: n.body ?? "",
        });
      if (d.state === "today")
        return t("notifications.debt.bodyToday", {
          name,
          defaultValue: n.body ?? "",
        });
      return t("notifications.debt.bodyOverdue", {
        name,
        count: Math.abs(days),
        defaultValue: n.body ?? "",
      });
    }
    case "WISHLIST_READY":
      return t("notificationTypes.WISHLIST_READY.body", {
        name: typeof d.name === "string" ? d.name : "",
        defaultValue: n.body ?? "",
        interpolation: { escapeValue: false },
      });
    case "GOAL_ACHIEVED":
      return typeof d.name === "string" ? d.name : n.body;
    default:
      return n.body;
  }
}

export default function NotificationsScreen() {
  const { t, i18n } = useTranslation();
  const locale = i18n.language?.startsWith("id") ? "id-ID" : "en-US";
  const c = useColors();
  const styles = useThemedStyles(createStyles);
  const { data, error, loading, refreshing, refresh, reload, retry } = useLoad(
    notificationsApi.list,
  );
  const [busy, setBusy] = useState(false);

  const items = data?.items ?? [];
  const unread = data?.unreadCount ?? 0;

  async function onPressItem(n: AppNotification) {
    if (!n.isRead) {
      await notificationsApi.markRead(n.id).catch(() => {});
      reload();
    }
    open(n);
  }

  async function onReadAll() {
    if (busy || unread === 0) return;
    setBusy(true);
    try {
      await notificationsApi.markAllRead();
      reload();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen padH={15} refreshing={refreshing} onRefresh={refresh}>
      <ScreenHeader
        title={t("notifications.title")}
        subtitle={
          unread > 0 ? t("notifications.unread", { total: unread }) : undefined
        }
      />

      {unread > 0 ? (
        <Pressable
          onPress={onReadAll}
          disabled={busy}
          accessibilityRole="button"
          style={({ pressed }) => [styles.readAll, pressed && { opacity: 0.6 }]}
        >
          <Text style={styles.readAllText}>
            {t("notifications.markAllRead")}
          </Text>
        </Pressable>
      ) : null}

      {loading ? (
        <Loading />
      ) : error && !data ? (
        <ErrorState message={error.message} onRetry={retry} />
      ) : items.length === 0 ? (
        <InlineState
          icon="bell-outline"
          title={t("notifications.emptyTitle")}
          body={t("notifications.emptyBody")}
        />
      ) : (
        <View style={styles.list}>
          {items.map((n) => {
            const body = bodyOf(n, t);
            return (
              <Pressable
                key={n.id}
                onPress={() => onPressItem(n)}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.row,
                  !n.isRead && styles.rowUnread,
                  pressed && { opacity: 0.85 },
                ]}
              >
                <View style={styles.icon}>
                  <MaterialCommunityIcons
                    name={ICON[n.type]}
                    size={16}
                    color={c.primary}
                  />
                </View>
                <View style={styles.texts}>
                  <Text style={styles.title} numberOfLines={1}>
                    {titleOf(n, t)}
                  </Text>
                  {body ? (
                    <Text style={styles.body} numberOfLines={2}>
                      {body}
                    </Text>
                  ) : null}
                  <Text style={styles.time}>
                    {timeAgo(n.createdAt, t, locale)}
                  </Text>
                </View>
                {!n.isRead ? <View style={styles.dot} /> : null}
              </Pressable>
            );
          })}
        </View>
      )}
    </Screen>
  );
}

const createStyles = (c: Colors) =>
  StyleSheet.create({
    list: { gap: 6 },
    readAll: { alignSelf: "flex-end", paddingVertical: 2 },
    readAllText: { fontSize: 12, fontWeight: "600", color: c.primary },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      padding: 12,
      borderRadius: R,
      backgroundColor: c.paper,
    },
    rowUnread: { backgroundColor: c.primarySoft },
    icon: {
      width: 32,
      height: 32,
      borderRadius: R - 2,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.surface,
    },
    texts: { flex: 1, gap: 2, minWidth: 0 },
    title: { fontSize: 14, fontWeight: "600", color: c.ink },
    body: { fontSize: 12, lineHeight: 17, color: c.muted },
    time: { fontSize: 11, color: c.placeholder },
    dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: c.primary },
  });
