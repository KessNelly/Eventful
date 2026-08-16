import { Request, Response, NextFunction } from 'express';
import { notificationService } from '../services/notification.service';
import { sendSuccess, sendCreated } from '../utils/response';

export class NotificationController {
  async setReminder(req: Request, res: Response, next: NextFunction) {
    try {
      const reminder = await notificationService.setEventeeReminder(req.user!.id, req.body);
      return sendCreated(res, reminder, 'Reminder set successfully');
    } catch (error) {
      next(error);
    }
  }

  async myReminders(req: Request, res: Response, next: NextFunction) {
    try {
      const reminders = await notificationService.getMyReminders(req.user!.id);
      return sendSuccess(res, reminders);
    } catch (error) {
      next(error);
    }
  }
}

export const notificationController = new NotificationController();
