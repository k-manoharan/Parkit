import { NotificationService } from '../../src/services/notificationService';

describe('Module 6: Personalized Parking Notifications', () => {
  beforeEach(() => {
    NotificationService.clearAll();
  });

  it('respects quietMode for non-critical notifications but still delivers critical payment/verification alerts', () => {
    NotificationService.updatePreferences(1, { quietMode: true });

    const nonCritical = NotificationService.sendToUser({
      userId: 1,
      category: 'RESERVATION',
      title: 'Reservation Confirmed',
      body: 'Slot A-01 reserved.',
    });
    expect(nonCritical).toBeNull();

    const critical = NotificationService.sendToUser({
      userId: 1,
      category: 'PAYMENT',
      title: 'Payment Failed',
      body: 'Please retry your payment.',
    });
    expect(critical).not.toBeNull();
    expect(critical?.isCritical).toBe(true);
  });

  it('deduplicates notifications with the same dedupKey and tracks unread count', () => {
    const first = NotificationService.sendToUser({
      userId: 2,
      category: 'SESSION',
      title: 'Session Started',
      body: 'Entry confirmed.',
      dedupKey: 'session_10_start',
    });
    const dup = NotificationService.sendToUser({
      userId: 2,
      category: 'SESSION',
      title: 'Session Started',
      body: 'Entry confirmed.',
      dedupKey: 'session_10_start',
    });

    expect(first).not.toBeNull();
    expect(dup).toBeNull();
    expect(NotificationService.getUserNotifications(2).unreadCount).toBe(1);

    NotificationService.markAllAsRead(2);
    expect(NotificationService.getUserNotifications(2).unreadCount).toBe(0);
  });
});
