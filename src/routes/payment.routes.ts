import { Router } from 'express';
import { paymentController } from '../controllers/payment.controller';
import { authenticate, isCreator } from '../middlewares/auth';

const router = Router();

// Paystack webhook (no auth)
router.post('/webhook', paymentController.webhook.bind(paymentController));

router.get('/me', authenticate, isCreator, paymentController.getCreatorPayments.bind(paymentController));
router.get('/reference/:reference', authenticate, paymentController.getByReference.bind(paymentController));

export default router;
