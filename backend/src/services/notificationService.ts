export type NotificationCategory = 'RESERVATION' | 'SESSION' | 'PAYMENT' | 'VERIFICATION' | 'SYSTEM';

export interface NotificationItem {
  id: string;
  userId: number;
  category: NotificationCategory;
  title: string;
  body: string;
  actionUrl?: string;
  isRead: boolean;
  isCritical: boolean;
  deliveryStatus: 'DELIVERED' | 'FAILED';
  createdAt: string;
  expiresAt?: string;
}

export interface NotificationPreferences {
  reservationUpdates: boolean;
  sessionUpdates: boolean;
  paymentUpdates: boolean;
  quietMode: boolean;
}

const DEFAULT_PREFS: NotificationPreferences = {
  reservationUpdates: true,
  sessionUpdates: true,
  paymentUpdates: true,
  quietMode: false,
};

const userNotifications = new Map<number, NotificationItem[]>();
const userPrefs = new Map<number, NotificationPreferences>();
const dedupCache = new Map<string, number>();
const DEDUP_WINDOW_MS = 60_000;

export class NotificationService {
  static getPreferences(userId: number): NotificationPreferences {
    return userPrefs.get(userId) || { ...DEFAULT_PREFS };
  }

  static updatePreferences(userId: number, patch: Partial<NotificationPreferences>): NotificationPreferences {
    const current = this.getPreferences(userId);
    const updated: NotificationPreferences = {
      ...current,
      ...patch,
    };
    userPrefs.set(userId, updated);
    return updated;
  }

  static sendToUser(params: {
    userId: number;
    category: NotificationCategory;
    title: string;
    body: string;
    actionUrl?: string;
    isCritical?: boolean;
    dedupKey?: string;
    ttlMinutes?: number;
  }): NotificationItem | null {
    const isCritical = Boolean(params.isCritical || params.category === 'PAYMENT' || params.category === 'VERIFICATION');
    const prefs = this.getPreferences(params.userId);

    // Non-critical notifications respect user preferences & quiet mode
    if (!isCritical) {
      if (prefs.quietMode) return null;
      if (params.category === 'RESERVATION' && !prefs.reservationUpdates) return null;
      if (params.category === 'SESSION' && !prefs.sessionUpdates) return null;
    }

    if (params.dedupKey) {
      const key = `${params.userId}:${params.dedupKey}`;
      const last = dedupCache.get(key);
      if (last && Date.now() - last < DEDUP_WINDOW_MS) return null;
      dedupCache.set(key, Date.now());
    }

    const now = new Date();
    const item: NotificationItem = {
      id: `ntf_${params.userId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      userId: params.userId,
      category: params.category,
      title: params.title,
      body: params.body,
      actionUrl: params.actionUrl,
      isRead: false,
      isCritical,
      deliveryStatus: 'DELIVERED',
      createdAt: now.toISOString(),
      expiresAt: params.ttlMinutes ? new Date(now.getTime() + params.ttlMinutes * 60_000).toISOString() : undefined,
    };

    const list = userNotifications.get(params.userId) || [];
    list.unshift(item);
    userNotifications.set(params.userId, list.slice(0, 100));
    return item;
  }

  static getUserNotifications(
    userId: number,
    filter?: { category?: NotificationCategory; unreadOnly?: boolean },
  ): { items: NotificationItem[]; unreadCount: number } {
    const now = Date.now();
    const all = (userNotifications.get(userId) || []).filter(
      (n) => !n.expiresAt || new Date(n.expiresAt).getTime() > now,
    );
    const unreadCount = all.filter((n) => !n.isRead).length;
    let items = all;
    if (filter?.category) items = items.filter((n) => n.category === filter.category);
    if (filter?.unreadOnly) items = items.filter((n) => !n.isRead);
    return { items, unreadCount };
  }

  static markAsRead(userId: number, notificationId: string): boolean {
    const list = userNotifications.get(userId) || [];
    const target = list.find((n) => n.id === notificationId);
    if (!target) return false;
    target.isRead = true;
    return true;
  }

  static markAllAsRead(userId: number): number {
    const list = userNotifications.get(userId) || [];
    let count = 0;
    for (const n of list) {
      if (!n.isRead) {
        n.isRead = true;
        count++;
      }
    }
    return count;
  }

  static clearAll() {
    userNotifications.clear();
    userPrefs.clear();
    dedupCache.clear();
  }
}
