import prisma from '../config/database';
import { cacheGet, cacheSet, buildCacheKey } from '../config/redis';
import { NotFoundError, ForbiddenError } from '../utils/errors';

export class AnalyticsService {
  async getCreatorOverview(creatorId: string) {
    const cacheKey = buildCacheKey('analytics', creatorId, 'overview');
    let data = await cacheGet<any>(cacheKey);
    if (data) return data;

    const events = await prisma.event.findMany({
      where: { creatorId },
      select: { id: true, ticketsSold: true, capacity: true, price: true },
    });

    const eventIds = events.map((e) => e.id);

    const [totalTicketsSold, totalScans, payments] = await Promise.all([
      prisma.ticket.count({
        where: { eventId: { in: eventIds }, status: { in: ['PAID', 'USED'] } },
      }),
      prisma.qRScan.count({
        where: { eventId: { in: eventIds }, isValid: true },
      }),
      prisma.payment.aggregate({
        where: { eventId: { in: eventIds }, status: 'SUCCESS' },
        _sum: { amount: true },
        _count: true,
      }),
    ]);

    const totalRevenue = Number(payments._sum.amount || 0);
    const totalEvents = events.length;
    const totalCapacity = events.reduce((s, e) => s + e.capacity, 0);

    data = {
      totalEvents,
      totalTicketsSold,
      totalCapacity,
      occupancyRate: totalCapacity > 0 ? ((totalTicketsSold / totalCapacity) * 100).toFixed(2) : '0',
      totalRevenue,
      totalSuccessfulPayments: payments._count,
      totalQRScans: totalScans,
      currency: 'NGN',
    };

    await cacheSet(cacheKey, data, 120);
    return data;
  }

  async getEventAnalytics(eventId: string, creatorId: string) {
    const event = await prisma.event.findUnique({ where: { id: eventId } });
    if (!event) throw new NotFoundError('Event not found');
    if (event.creatorId !== creatorId) throw new ForbiddenError('Not your event');

    const cacheKey = buildCacheKey('analytics', creatorId, 'event', eventId);
    let data = await cacheGet<any>(cacheKey);
    if (data) return data;

    const [ticketsSold, scans, payments, ticketsByStatus] = await Promise.all([
      prisma.ticket.count({
        where: { eventId, status: { in: ['PAID', 'USED'] } },
      }),
      prisma.qRScan.count({ where: { eventId, isValid: true } }),
      prisma.payment.aggregate({
        where: { eventId, status: 'SUCCESS' },
        _sum: { amount: true },
        _count: true,
      }),
      prisma.ticket.groupBy({
        by: ['status'],
        where: { eventId },
        _count: true,
      }),
    ]);

    data = {
      eventId,
      title: event.title,
      capacity: event.capacity,
      ticketsSold: event.ticketsSold,
      available: event.capacity - event.ticketsSold,
      occupancyRate: ((event.ticketsSold / event.capacity) * 100).toFixed(2),
      totalRevenue: Number(payments._sum.amount || 0),
      successfulPayments: payments._count,
      qrScans: scans,
      attendanceRate: ticketsSold > 0 ? ((scans / ticketsSold) * 100).toFixed(2) : '0',
      ticketsByStatus: ticketsByStatus.reduce(
        (acc, t) => ({ ...acc, [t.status]: t._count }),
        {} as Record<string, number>
      ),
      currency: event.currency,
    };

    await cacheSet(cacheKey, data, 90);
    return data;
  }

  async getAllTimeAttendees(creatorId: string) {
    const result = await prisma.ticket.findMany({
      where: {
        event: { creatorId },
        status: { in: ['PAID', 'USED'] },
      },
      select: {
        user: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        event: { select: { id: true, title: true } },
        purchasedAt: true,
        status: true,
      },
      distinct: ['userId'],
      orderBy: { purchasedAt: 'desc' },
    });

    return {
      uniqueAttendees: result.length,
      attendees: result.map((r) => ({
        ...r.user,
        lastEvent: r.event,
        lastPurchase: r.purchasedAt,
        status: r.status,
      })),
    };
  }
}

export const analyticsService = new AnalyticsService();
