import prisma from '../config/database';
import { CreateEventInput, UpdateEventInput, PaginationInput } from '../utils/validators';
import { NotFoundError, ForbiddenError, BadRequestError } from '../utils/errors';
import { cacheGet, cacheSet, cacheDel, cacheDelPattern, buildCacheKey } from '../config/redis';
import { generateShareUrl } from '../utils/qrcode';
import { ReminderType } from '@prisma/client';

function calculateRemindAt(startDate: Date, type: ReminderType, customMinutes?: number): Date {
  const start = new Date(startDate);
  switch (type) {
    case 'ONE_HOUR':
      return new Date(start.getTime() - 60 * 60 * 1000);
    case 'ONE_DAY':
      return new Date(start.getTime() - 24 * 60 * 60 * 1000);
    case 'THREE_DAYS':
      return new Date(start.getTime() - 3 * 24 * 60 * 60 * 1000);
    case 'ONE_WEEK':
      return new Date(start.getTime() - 7 * 24 * 60 * 60 * 1000);
    case 'CUSTOM':
      if (!customMinutes) throw new BadRequestError('customMinutes required for CUSTOM reminder');
      return new Date(start.getTime() - customMinutes * 60 * 1000);
    default:
      return start;
  }
}

export class EventService {
  async create(creatorId: string, input: CreateEventInput) {
    const start = new Date(input.startDate);
    const end = new Date(input.endDate);
    if (end <= start) {
      throw new BadRequestError('endDate must be after startDate');
    }
    if (start < new Date()) {
      throw new BadRequestError('startDate cannot be in the past');
    }

    const event = await prisma.$transaction(async (tx) => {
      const created = await tx.event.create({
        data: {
          title: input.title,
          description: input.description,
          location: input.location,
          venue: input.venue,
          startDate: start,
          endDate: end,
          capacity: input.capacity,
          price: input.price,
          currency: input.currency || 'NGN',
          category: input.category,
          imageUrl: input.imageUrl,
          isPublic: input.isPublic ?? true,
          status: input.status || 'DRAFT',
          creatorId,
        },
      });

      // Creator-defined reminders
      if (input.reminders && input.reminders.length > 0) {
        const reminderData = input.reminders.map((r) => ({
          eventId: created.id,
          userId: creatorId,
          type: r.type as ReminderType,
          customMinutes: r.customMinutes,
          remindAt: calculateRemindAt(start, r.type as ReminderType, r.customMinutes),
          createdBy: 'creator',
        }));
        await tx.reminder.createMany({ data: reminderData, skipDuplicates: true });
      }

      return created;
    });

    await cacheDelPattern(buildCacheKey('events', '*'));
    return {
      ...event,
      shareUrl: generateShareUrl(event.shareSlug),
    };
  }

  async update(eventId: string, creatorId: string, input: UpdateEventInput) {
    const event = await prisma.event.findUnique({ where: { id: eventId } });
    if (!event) throw new NotFoundError('Event not found');
    if (event.creatorId !== creatorId) throw new ForbiddenError('Not your event');

    const data: Record<string, unknown> = { ...input };
    if (input.startDate) data.startDate = new Date(input.startDate);
    if (input.endDate) data.endDate = new Date(input.endDate);

    const updated = await prisma.event.update({
      where: { id: eventId },
      data,
    });

    await cacheDel(buildCacheKey('event', eventId));
    await cacheDelPattern(buildCacheKey('events', '*'));
    return {
      ...updated,
      shareUrl: generateShareUrl(updated.shareSlug),
    };
  }

  async getById(eventId: string, userId?: string) {
    const cacheKey = buildCacheKey('event', eventId);
    let event = await cacheGet<any>(cacheKey);

    if (!event) {
      event = await prisma.event.findUnique({
        where: { id: eventId },
        include: {
          creator: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
          _count: { select: { tickets: true } },
        },
      });
      if (!event) throw new NotFoundError('Event not found');
      await cacheSet(cacheKey, event, 120);
    }

    // Hide draft events from non-creators
    if (event.status === 'DRAFT' && event.creatorId !== userId) {
      throw new NotFoundError('Event not found');
    }

    return {
      ...event,
      shareUrl: generateShareUrl(event.shareSlug),
      availableTickets: event.capacity - event.ticketsSold,
    };
  }

  async getBySlug(slug: string) {
    const event = await prisma.event.findUnique({
      where: { shareSlug: slug },
      include: {
        creator: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
    });
    if (!event || event.status === 'DRAFT') throw new NotFoundError('Event not found');
    return {
      ...event,
      shareUrl: generateShareUrl(event.shareSlug),
      availableTickets: event.capacity - event.ticketsSold,
    };
  }

  async list(query: PaginationInput, userId?: string, role?: string) {
    const { page, limit, search, status, category } = query;
    const skip = (page - 1) * limit;

    const where: any = {};
    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
        { location: { contains: search, mode: 'insensitive' } },
      ];
    }
    if (category) where.category = category;
    if (status) where.status = status;
    else if (!userId || role !== 'CREATOR') {
      where.status = 'PUBLISHED';
      where.isPublic = true;
    }

    const cacheKey = buildCacheKey('events', 'list', page, limit, search || '', status || '', category || '');
    let result = await cacheGet<{ data: any[]; total: number }>(cacheKey);

    if (!result) {
      const [data, total] = await Promise.all([
        prisma.event.findMany({
          where,
          skip,
          take: limit,
          orderBy: { startDate: 'asc' },
          include: {
            creator: { select: { id: true, firstName: true, lastName: true } },
          },
        }),
        prisma.event.count({ where }),
      ]);
      result = { data, total };
      await cacheSet(cacheKey, result, 60);
    }

    return {
      events: result.data.map((e) => ({
        ...e,
        shareUrl: generateShareUrl(e.shareSlug),
        availableTickets: e.capacity - e.ticketsSold,
      })),
      meta: {
        page,
        limit,
        total: result.total,
        totalPages: Math.ceil(result.total / limit),
      },
    };
  }

  async myEvents(creatorId: string, query: PaginationInput) {
    const { page, limit, status } = query;
    const skip = (page - 1) * limit;
    const where: any = { creatorId };
    if (status) where.status = status;

    const [data, total] = await Promise.all([
      prisma.event.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          _count: { select: { tickets: true, payments: true } },
        },
      }),
      prisma.event.count({ where }),
    ]);

    return {
      events: data.map((e) => ({
        ...e,
        shareUrl: generateShareUrl(e.shareSlug),
        availableTickets: e.capacity - e.ticketsSold,
      })),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async getApplicants(eventId: string, creatorId: string, query: PaginationInput) {
    const event = await prisma.event.findUnique({ where: { id: eventId } });
    if (!event) throw new NotFoundError('Event not found');
    if (event.creatorId !== creatorId) throw new ForbiddenError('Not your event');

    const { page, limit } = query;
    const skip = (page - 1) * limit;

    const [tickets, total] = await Promise.all([
      prisma.ticket.findMany({
        where: { eventId, status: { in: ['PAID', 'USED'] } },
        skip,
        take: limit,
        include: {
          user: {
            select: { id: true, firstName: true, lastName: true, email: true, phone: true },
          },
          payment: { select: { amount: true, status: true, paidAt: true } },
        },
        orderBy: { purchasedAt: 'desc' },
      }),
      prisma.ticket.count({ where: { eventId, status: { in: ['PAID', 'USED'] } } }),
    ]);

    return {
      applicants: tickets,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async delete(eventId: string, creatorId: string) {
    const event = await prisma.event.findUnique({ where: { id: eventId } });
    if (!event) throw new NotFoundError('Event not found');
    if (event.creatorId !== creatorId) throw new ForbiddenError('Not your event');
    if (event.ticketsSold > 0) {
      throw new BadRequestError('Cannot delete event with sold tickets. Cancel it instead.');
    }

    await prisma.event.delete({ where: { id: eventId } });
    await cacheDel(buildCacheKey('event', eventId));
    await cacheDelPattern(buildCacheKey('events', '*'));
    return { message: 'Event deleted' };
  }
}

export const eventService = new EventService();
