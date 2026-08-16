import prisma from '../config/database';
import { PurchaseTicketInput } from '../utils/validators';
import { NotFoundError, BadRequestError, ForbiddenError } from '../utils/errors';
import { generateQRCode, verifyQRPayload } from '../utils/qrcode';
import { cacheDel, buildCacheKey } from '../config/redis';
import { paymentService } from './payment.service';

export class TicketService {
  async initiatePurchase(userId: string, input: PurchaseTicketInput) {
    const event = await prisma.event.findUnique({ where: { id: input.eventId } });
    if (!event) throw new NotFoundError('Event not found');
    if (event.status !== 'PUBLISHED') throw new BadRequestError('Event is not available for purchase');
    if (event.startDate < new Date()) throw new BadRequestError('Event has already started');

    const available = event.capacity - event.ticketsSold;
    if (input.quantity > available) {
      throw new BadRequestError(`Only ${available} tickets left`);
    }

    const totalAmount = Number(event.price) * input.quantity;

    // Create pending ticket + initiate Paystack
    const result = await prisma.$transaction(async (tx) => {
      const ticket = await tx.ticket.create({
        data: {
          eventId: event.id,
          userId,
          quantity: input.quantity,
          totalAmount,
          status: 'PENDING',
        },
      });

      const paymentInit = await paymentService.initializePayment({
        ticketId: ticket.id,
        userId,
        eventId: event.id,
        amount: totalAmount,
        currency: event.currency,
        email: (await tx.user.findUnique({ where: { id: userId } }))!.email,
      });

      return { ticket, payment: paymentInit };
    });

    return result;
  }

  async completePurchase(ticketId: string, paystackReference: string) {
    const ticket = await prisma.ticket.findUnique({
      where: { id: ticketId },
      include: { event: true, user: true },
    });
    if (!ticket) throw new NotFoundError('Ticket not found');
    if (ticket.status !== 'PENDING') throw new BadRequestError('Ticket already processed');

    // Verify payment with Paystack (done in payment service webhook ideally)
    const verified = await paymentService.verifyPayment(paystackReference);
    if (!verified || verified.status !== 'success') {
      throw new BadRequestError('Payment verification failed');
    }

    const qr = await generateQRCode({
      ticketId: ticket.id,
      eventId: ticket.eventId,
      userId: ticket.userId,
      issuedAt: Date.now(),
    });

    const updated = await prisma.$transaction(async (tx) => {
      const t = await tx.ticket.update({
        where: { id: ticketId },
        data: {
          status: 'PAID',
          qrCodeData: qr.data,
          qrCodeUrl: qr.image,
          purchasedAt: new Date(),
        },
      });

      await tx.event.update({
        where: { id: ticket.eventId },
        data: { ticketsSold: { increment: ticket.quantity } },
      });

      await tx.payment.update({
        where: { ticketId },
        data: {
          status: 'SUCCESS',
          paidAt: new Date(),
          paystackReference,
        },
      });

      return t;
    });

    await cacheDel(buildCacheKey('event', ticket.eventId));
    await cacheDel(buildCacheKey('analytics', ticket.event.creatorId, '*'));

    return {
      ...updated,
      qrCode: qr.image,
    };
  }

  async myTickets(userId: string) {
    const tickets = await prisma.ticket.findMany({
      where: { userId, status: { in: ['PAID', 'USED'] } },
      include: {
        event: {
          select: {
            id: true,
            title: true,
            startDate: true,
            endDate: true,
            location: true,
            venue: true,
            imageUrl: true,
            shareSlug: true,
          },
        },
      },
      orderBy: { purchasedAt: 'desc' },
    });
    return tickets;
  }

  async getTicket(ticketId: string, userId: string) {
    const ticket = await prisma.ticket.findUnique({
      where: { id: ticketId },
      include: {
        event: true,
        payment: true,
      },
    });
    if (!ticket) throw new NotFoundError('Ticket not found');
    if (ticket.userId !== userId) throw new ForbiddenError('Not your ticket');
    return ticket;
  }

  async verifyAndScan(qrData: string, scannerUserId?: string) {
    const payload = verifyQRPayload(qrData);
    if (!payload) throw new BadRequestError('Invalid QR code');

    const ticket = await prisma.ticket.findUnique({
      where: { id: payload.ticketId },
      include: { event: true },
    });

    if (!ticket) throw new NotFoundError('Ticket not found');
    if (ticket.status === 'USED') throw new BadRequestError('Ticket already used');
    if (ticket.status !== 'PAID') throw new BadRequestError('Ticket is not valid for entry');
    if (ticket.eventId !== payload.eventId) throw new BadRequestError('QR does not match event');

    // Optional: check event time window
    const now = new Date();
    if (now < new Date(ticket.event.startDate.getTime() - 2 * 60 * 60 * 1000)) {
      // Allow 2h early
      throw new BadRequestError('Event has not started yet');
    }
    if (now > ticket.event.endDate) {
      throw new BadRequestError('Event has already ended');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const t = await tx.ticket.update({
        where: { id: ticket.id },
        data: { status: 'USED', usedAt: now },
      });

      await tx.qRScan.create({
        data: {
          ticketId: ticket.id,
          eventId: ticket.eventId,
          scannedBy: scannerUserId,
          isValid: true,
        },
      });

      return t;
    });

    await cacheDel(buildCacheKey('analytics', ticket.event.creatorId, '*'));
    return {
      valid: true,
      ticket: {
        id: updated.id,
        status: updated.status,
        usedAt: updated.usedAt,
      },
      event: {
        id: ticket.event.id,
        title: ticket.event.title,
      },
      message: 'Ticket verified successfully. Access granted.',
    };
  }
}

export const ticketService = new TicketService();
