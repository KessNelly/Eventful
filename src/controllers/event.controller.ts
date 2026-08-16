import { Request, Response, NextFunction } from 'express';
import { eventService } from '../services/event.service';
import { sendSuccess, sendCreated, sendNoContent } from '../utils/response';

export class EventController {
  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const event = await eventService.create(req.user!.id, req.body);
      return sendCreated(res, event, 'Event created successfully');
    } catch (error) {
      next(error);
    }
  }

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const event = await eventService.update(req.params.id, req.user!.id, req.body);
      return sendSuccess(res, event, 'Event updated');
    } catch (error) {
      next(error);
    }
  }

  async getOne(req: Request, res: Response, next: NextFunction) {
    try {
      const event = await eventService.getById(req.params.id, req.user?.id);
      return sendSuccess(res, event);
    } catch (error) {
      next(error);
    }
  }

  async getBySlug(req: Request, res: Response, next: NextFunction) {
    try {
      const event = await eventService.getBySlug(req.params.slug);
      return sendSuccess(res, event);
    } catch (error) {
      next(error);
    }
  }

  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await eventService.list(req.query as any, req.user?.id, req.user?.role);
      return sendSuccess(res, result.events, 'Events retrieved', 200, result.meta);
    } catch (error) {
      next(error);
    }
  }

  async myEvents(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await eventService.myEvents(req.user!.id, req.query as any);
      return sendSuccess(res, result.events, 'Your events', 200, result.meta);
    } catch (error) {
      next(error);
    }
  }

  async applicants(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await eventService.getApplicants(req.params.id, req.user!.id, req.query as any);
      return sendSuccess(res, result.applicants, 'Applicants retrieved', 200, result.meta);
    } catch (error) {
      next(error);
    }
  }

  async delete(req: Request, res: Response, next: NextFunction) {
    try {
      await eventService.delete(req.params.id, req.user!.id);
      return sendNoContent(res);
    } catch (error) {
      next(error);
    }
  }
}

export const eventController = new EventController();
