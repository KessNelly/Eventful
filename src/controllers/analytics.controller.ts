import { Request, Response, NextFunction } from 'express';
import { analyticsService } from '../services/analytics.service';
import { sendSuccess } from '../utils/response';

export class AnalyticsController {
  async overview(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await analyticsService.getCreatorOverview(req.user!.id);
      return sendSuccess(res, data);
    } catch (error) {
      next(error);
    }
  }

  async eventAnalytics(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await analyticsService.getEventAnalytics(req.params.eventId, req.user!.id);
      return sendSuccess(res, data);
    } catch (error) {
      next(error);
    }
  }

  async attendees(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await analyticsService.getAllTimeAttendees(req.user!.id);
      return sendSuccess(res, data);
    } catch (error) {
      next(error);
    }
  }
}

export const analyticsController = new AnalyticsController();
