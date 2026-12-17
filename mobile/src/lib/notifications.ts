import { api } from "./api";

export type NotificationType =
  | "INVITATION_RECEIVED"
  | "INVITATION_ACCEPTED"
  | "INVITATION_DECLINED"
  | "BUDGET_ALERT"
  | "BILL_DUE"
  | "DEBT_DUE"
  | "GOAL_ACHIEVED"
  | "SETTLEMENT_REQUEST"
  | "SETTLEMENT_CONFIRMED"
  | "WISHLIST_READY"
  | "SYSTEM";

export type AppNotification = {
  id: string;
  type: NotificationType;
  title: string;
  body: string | null;
  data: Record<string, unknown> | null;
  isRead: boolean;
  createdAt: string;
};

export type NotificationPage = {
  items: AppNotification[];
  nextCursor: string | null;
  unreadCount: number;
};

export const notificationsApi = {
  list: () => api<NotificationPage>("/notifications?limit=50"),
  unreadCount: () => api<{ count: number }>("/notifications/unread-count"),
  markRead: (id: string) =>
    api(`/notifications/${id}/read`, { method: "POST" }),
  markAllRead: () => api("/notifications/read-all", { method: "POST" }),
};
