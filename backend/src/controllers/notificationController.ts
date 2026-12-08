import { Request, Response } from 'express';
import { HTTP_STATUS } from '../config/constants';
import { NotificationCategory, NotificationService } from '../services/notificationService';

export class NotificationController {
  static async list(req: Request, res: Response) {
    const userId = (req as any).user?.user_id || (req as any).user?.admin_id;
    if (!userId) return res.status(HTTP_STATUS.UNAUTHORIZED).json({ error: 'Unauthorized' });

    const category = req.query.category as NotificationCategory | undefined;
    const unreadOnly = req.query.unreadOnly === 'true';
    const result = NotificationService.getUserNotifications(Number(userId), { category, unreadOnly });
    return res.status(HTTP_STATUS.OK).json(result);
  }

  static async markRead(req: Request, res: Response) {
    const userId = (req as any).user?.user_id || (req as any).user?.admin_id;
    if (!userId) return res.status(HTTP_STATUS.UNAUTHORIZED).json({ error: 'Unauthorized' });

    const ok = NotificationService.markAsRead(Number(userId), String(req.params.id));
    if (!ok) return res.status(HTTP_STATUS.NOT_FOUND).json({ error: 'Notification not found' });
    return res.status(HTTP_STATUS.OK).json({ success: true });
  }

  static async markAllRead(req: Request, res: Response) {
    const userId = (req as any).user?.user_id || (req as any).user?.admin_id;
    if (!userId) return res.status(HTTP_STATUS.UNAUTHORIZED).json({ error: 'Unauthorized' });

    const count = NotificationService.markAllAsRead(Number(userId));
    return res.status(HTTP_STATUS.OK).json({ success: true, markedCount: count });
  }

  static async getPreferences(req: Request, res: Response) {
    const userId = (req as any).user?.user_id || (req as any).user?.admin_id;
    if (!userId) return res.status(HTTP_STATUS.UNAUTHORIZED).json({ error: 'Unauthorized' });

    return res.status(HTTP_STATUS.OK).json(NotificationService.getPreferences(Number(userId)));
  }

  static async updatePreferences(req: Request, res: Response) {
    const userId = (req as any).user?.user_id || (req as any).user?.admin_id;
    if (!userId) return res.status(HTTP_STATUS.UNAUTHORIZED).json({ error: 'Unauthorized' });

    const updated = NotificationService.updatePreferences(Number(userId), req.body || {});
    return res.status(HTTP_STATUS.OK).json(updated);
  }
}
