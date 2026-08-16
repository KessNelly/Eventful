import { Router } from 'express';
import { ticketController } from '../controllers/ticket.controller';
import { validate } from '../middlewares/validate';
import { purchaseTicketSchema, verifyQRSchema } from '../utils/validators';
import { authenticate, isEventee } from '../middlewares/auth';
import { paymentLimiter } from '../middlewares/rateLimiter';

const router = Router();

router.post(
  '/purchase',
  authenticate,
  isEventee,
  paymentLimiter,
  validate(purchaseTicketSchema),
  ticketController.purchase.bind(ticketController)
);

router.get('/me', authenticate, ticketController.myTickets.bind(ticketController));
router.get('/:id', authenticate, ticketController.getOne.bind(ticketController));

router.post(
  '/verify-qr',
  authenticate,
  validate(verifyQRSchema),
  ticketController.verifyQR.bind(ticketController)
);

export default router;
