import { Request, Response, NextFunction } from 'express';
import { ticketService } from '../services/ticket.service';
import { sendSuccess, sendCreated } from '../utils/response';

export class TicketController {
  async purchase(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await ticketService.initiatePurchase(req.user!.id, req.body);
      return sendCreated(res, result, 'Payment initialized. Complete payment to get your ticket.');
    } catch (error) {
      next(error);
    }
  }

  async myTickets(req: Request, res: Response, next: NextFunction) {
    try {
      const tickets = await ticketService.myTickets(req.user!.id);
      return sendSuccess(res, tickets);
    } catch (error) {
      next(error);
    }
  }

  async getOne(req: Request, res: Response, next: NextFunction) {
    try {
      const ticket = await ticketService.getTicket(req.params.id, req.user!.id);
      return sendSuccess(res, ticket);
    } catch (error) {
      next(error);
    }
  }

  async verifyQR(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await ticketService.verifyAndScan(req.body.qrData, req.user?.id);
      return sendSuccess(res, result, result.message);
    } catch (error) {
      next(error);
    }
  }
}

export const ticketController = new TicketController();
