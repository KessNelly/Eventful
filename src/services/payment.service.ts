import Paystack from 'paystack-api';
import prisma from '../config/database';
import { config } from '../config';
import { BadRequestError, NotFoundError } from '../utils/errors';
import { ticketService } from './ticket.service';
import { cacheDel, buildCacheKey } from '../config/redis';

const paystack = Paystack(config.paystack.secretKey);

interface InitPaymentParams {
  ticketId: string;
  userId: string;
  eventId: string;
  amount: number;
  currency: string;
  email: string;
}

export class PaymentService {
  async initializePayment(params: InitPaymentParams) {
    const reference = `evt_${params.ticketId.replace(/-/g, '').slice(0, 12)}_${Date.now()}`;

    // Amount in kobo (Paystack expects smallest currency unit)
    const amountInKobo = Math.round(params.amount * 100);

    const response = await paystack.transaction.initialize({
      email: params.email,
      amount: amountInKobo,
      currency: params.currency || 'NGN',
      reference,
      callback_url: config.paystack.callbackUrl,
      metadata: {
        ticketId: params.ticketId,
        userId: params.userId,
        eventId: params.eventId,
        custom_fields: [
          { display_name: 'Ticket ID', variable_name: 'ticket_id', value: params.ticketId },
        ],
      },
    });

    if (!response.status) {
      throw new BadRequestError(response.message || 'Failed to initialize payment');
    }

    const payment = await prisma.payment.create({
      data: {
        ticketId: params.ticketId,
        userId: params.userId,
        eventId: params.eventId,
        amount: params.amount,
        currency: params.currency || 'NGN',
        status: 'PENDING',
        paystackReference: reference,
        paystackAccessCode: response.data.access_code,
        authorizationUrl: response.data.authorization_url,
        metadata: response.data as any,
      },
    });

    return {
      paymentId: payment.id,
      authorizationUrl: response.data.authorization_url,
      accessCode: response.data.access_code,
      reference,
    };
  }

  async verifyPayment(reference: string) {
    const response = await paystack.transaction.verify(reference);
    return response.data;
  }

  async handleWebhook(body: any, signature: string) {
    // In production, verify Paystack signature
    // const hash = crypto.createHmac('sha512', config.paystack.secretKey).update(JSON.stringify(body)).digest('hex');
    // if (hash !== signature) throw new BadRequestError('Invalid signature');

    const event = body.event;
    const data = body.data;

    if (event === 'charge.success') {
      const reference = data.reference;
      const payment = await prisma.payment.findUnique({
        where: { paystackReference: reference },
        include: { ticket: true },
      });

      if (!payment) {
        console.warn('Payment not found for reference', reference);
        return { received: true };
      }

      if (payment.status === 'SUCCESS') {
        return { received: true }; // Idempotent
      }

      // Complete the ticket purchase
      await ticketService.completePurchase(payment.ticketId, reference);
      return { received: true };
    }

    if (event === 'charge.failed') {
      const reference = data.reference;
      await prisma.payment.updateMany({
        where: { paystackReference: reference },
        data: { status: 'FAILED' },
      });
    }

    return { received: true };
  }

  async getPaymentsForCreator(creatorId: string, eventId?: string) {
    const where: any = {
      event: { creatorId },
      status: 'SUCCESS',
    };
    if (eventId) where.eventId = eventId;

    const payments = await prisma.payment.findMany({
      where,
      include: {
        user: { select: { id: true, firstName: true, lastName: true, email: true } },
        event: { select: { id: true, title: true } },
        ticket: { select: { quantity: true } },
      },
      orderBy: { paidAt: 'desc' },
    });

    const totalRevenue = payments.reduce((sum, p) => sum + Number(p.amount), 0);

    return {
      payments,
      summary: {
        totalPayments: payments.length,
        totalRevenue,
        currency: payments[0]?.currency || 'NGN',
      },
    };
  }

  async getPaymentByReference(reference: string, userId: string) {
    const payment = await prisma.payment.findUnique({
      where: { paystackReference: reference },
      include: {
        ticket: true,
        event: { select: { title: true, startDate: true } },
      },
    });
    if (!payment) throw new NotFoundError('Payment not found');
    if (payment.userId !== userId) throw new BadRequestError('Not authorized');
    return payment;
  }
}

export const paymentService = new PaymentService();
