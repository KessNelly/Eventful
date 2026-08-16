import { Request, Response, NextFunction } from 'express';
import { paymentService } from '../services/payment.service';
import { sendSuccess } from '../utils/response';

export class PaymentController {
  async webhook(req: Request, res: Response, next: NextFunction) {
    try {
      const signature = req.headers['x-paystack-signature'] as string;
      const result = await paymentService.handleWebhook(req.body, signature);
      return res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }

  async getCreatorPayments(req: Request, res: Response, next: NextFunction) {
    try {
      const eventId = req.query.eventId as string | undefined;
      const result = await paymentService.getPaymentsForCreator(req.user!.id, eventId);
      return sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }

  async getByReference(req: Request, res: Response, next: NextFunction) {
    try {
      const payment = await paymentService.getPaymentByReference(req.params.reference, req.user!.id);
      return sendSuccess(res, payment);
    } catch (error) {
      next(error);
    }
  }
}

export const paymentController = new PaymentController();
