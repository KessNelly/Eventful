import { Router } from 'express';
import { analyticsController } from '../controllers/analytics.controller';
import { authenticate, isCreator } from '../middlewares/auth';

const router = Router();

router.get('/overview', authenticate, isCreator, analyticsController.overview.bind(analyticsController));
router.get('/events/:eventId', authenticate, isCreator, analyticsController.eventAnalytics.bind(analyticsController));
router.get('/attendees', authenticate, isCreator, analyticsController.attendees.bind(analyticsController));

export default router;
