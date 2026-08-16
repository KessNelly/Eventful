import nodemailer from 'nodemailer';
import cron from 'node-cron';
import prisma from '../config/database';
import { config } from '../config';
import { SetReminderInput } from '../utils/validators';
import { NotFoundError, BadRequestError, ForbiddenError } from '../utils/errors';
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
      if (!customMinutes || customMinutes < 5) {
        throw new BadRequestError('customMinutes must be at least 5 for CUSTOM');
      }
      return new Date(start.getTime() - customMinutes * 60 * 1000);
    default:
      return start;
  }
}

export class NotificationService {
  private transporter: nodemailer.Transporter | null = null;

  constructor() {
    if (config.email.host && config.email.user && config.email.pass) {
      this.transporter = nodemailer.createTransport({
        host: config.email.host,
        port: config.email.port,
        secure: config.email.port === 465,
        auth: {
          user: config.email.user,
          pass: config.email.pass,
        },
      });
    }
  }

  async setEventeeReminder(userId: string, input: SetReminderInput) {
    const event = await prisma.event.findUnique({ where: { id: input.eventId } });
    if (!event) throw new NotFoundError('Event not found');
    if (event.status !== 'PUBLISHED') throw new BadRequestError('Event is not published');

    // Ensure user has a ticket
    const ticket = await prisma.ticket.findFirst({
      where: { eventId: input.eventId, userId, status: { in: ['PAID', 'USED'] } },
    });
    if (!ticket) {
      throw new ForbiddenError('You must purchase a ticket before setting a reminder');
    }

    const remindAt = calculateRemindAt(
      event.startDate,
      input.type as ReminderType,
      input.customMinutes
    );

    if (remindAt <= new Date()) {
      throw new BadRequestError('Reminder time is in the past');
    }

    const reminder = await prisma.reminder.upsert({
      where: {
        eventId_userId_type_customMinutes: {
          eventId: input.eventId,
          userId,
          type: input.type as ReminderType,
          customMinutes: input.customMinutes ?? null as any,
        },
      },
      create: {
        eventId: input.eventId,
        userId,
        type: input.type as ReminderType,
        customMinutes: input.customMinutes,
        remindAt,
        createdBy: 'eventee',
      },
      update: {
        remindAt,
        isSent: false,
      },
    });

    return reminder;
  }

  async getMyReminders(userId: string) {
    return prisma.reminder.findMany({
      where: { userId, isSent: false },
      include: {
        event: {
          select: { id: true, title: true, startDate: true, location: true },
        },
      },
      orderBy: { remindAt: 'asc' },
    });
  }

  async sendEmail(to: string, subject: string, html: string) {
    if (!this.transporter) {
      console.log(`[Email stub] To: ${to} | Subject: ${subject}`);
      return { messageId: 'stub' };
    }
    return this.transporter.sendMail({
      from: config.email.from,
      to,
      subject,
      html,
    });
  }

  async processDueReminders() {
    const now = new Date();
    const due = await prisma.reminder.findMany({
      where: {
        isSent: false,
        remindAt: { lte: now },
      },
      include: {
        user: { select: { email: true, firstName: true } },
        event: { select: { title: true, startDate: true, location: true, venue: true } },
      },
      take: 50,
    });

    for (const reminder of due) {
      try {
        const subject = `Reminder: ${reminder.event.title} is coming up!`;
        const html = `
          <h2>Hi ${reminder.user.firstName},</h2>
          <p>This is a friendly reminder that <strong>${reminder.event.title}</strong> is approaching.</p>
          <p><strong>When:</strong> ${new Date(reminder.event.startDate).toLocaleString()}</p>
          <p><strong>Where:</strong> ${reminder.event.venue || reminder.event.location}</p>
          <p>We can't wait to see you there!</p>
          <p>— The Eventful Team</p>
        `;
        await this.sendEmail(reminder.user.email, subject, html);
        await prisma.reminder.update({
          where: { id: reminder.id },
          data: { isSent: true },
        });
      } catch (err) {
        console.error(`Failed to send reminder ${reminder.id}:`, err);
      }
    }

    return { processed: due.length };
  }

  startCron() {
    // Run every 5 minutes
    cron.schedule('*/5 * * * *', async () => {
      try {
        const result = await this.processDueReminders();
        if (result.processed > 0) {
          console.log(`Processed ${result.processed} reminders`);
        }
      } catch (err) {
        console.error('Reminder cron error:', err);
      }
    });
    console.log('⏰ Reminder cron started (every 5 min)');
  }
}

export const notificationService = new NotificationService();
