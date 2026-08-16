import { Router } from 'express';
import { notificationController } from '../controllers/notification.controller';
import { validate } from '../middlewares/validate';
import { setReminderSchema } from '../utils/validators';
import { authenticate } from '../middlewares/auth';

const router = Router();

router.post(
  '/reminders',
  authenticate,
  validate(setReminderSchema),
  notificationController.setReminder.bind(notificationController)
);

router.get('/reminders/me', authenticate, notificationController.myReminders.bind(notificationController));

export default router;
