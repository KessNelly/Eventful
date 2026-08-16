import { z } from 'zod';

export const registerSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
  firstName: z.string().min(1).max(50),
  lastName: z.string().min(1).max(50),
  phone: z.string().optional(),
  role: z.enum(['CREATOR', 'EVENTEE']).default('EVENTEE'),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const createEventSchema = z.object({
  title: z.string().min(3).max(200),
  description: z.string().min(10).max(5000),
  location: z.string().min(2).max(200),
  venue: z.string().max(200).optional(),
  startDate: z.string().datetime({ offset: true }).or(z.string().datetime()),
  endDate: z.string().datetime({ offset: true }).or(z.string().datetime()),
  capacity: z.number().int().positive().max(1000000),
  price: z.number().nonnegative(),
  currency: z.string().length(3).default('NGN'),
  category: z.string().max(50).optional(),
  imageUrl: z.string().url().optional(),
  isPublic: z.boolean().default(true),
  status: z.enum(['DRAFT', 'PUBLISHED']).default('DRAFT'),
  // Creator-set reminders
  reminders: z
    .array(
      z.object({
        type: z.enum(['ONE_HOUR', 'ONE_DAY', 'THREE_DAYS', 'ONE_WEEK', 'CUSTOM']),
        customMinutes: z.number().int().positive().optional(),
      })
    )
    .optional(),
});

export const updateEventSchema = createEventSchema.partial();

export const purchaseTicketSchema = z.object({
  eventId: z.string().uuid(),
  quantity: z.number().int().positive().max(20).default(1),
});

export const setReminderSchema = z.object({
  eventId: z.string().uuid(),
  type: z.enum(['ONE_HOUR', 'ONE_DAY', 'THREE_DAYS', 'ONE_WEEK', 'CUSTOM']),
  customMinutes: z.number().int().positive().optional(),
});

export const verifyQRSchema = z.object({
  qrData: z.string().min(10),
  eventId: z.string().uuid().optional(),
});

export const paginationSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  search: z.string().optional(),
  status: z.string().optional(),
  category: z.string().optional(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type PurchaseTicketInput = z.infer<typeof purchaseTicketSchema>;
export type SetReminderInput = z.infer<typeof setReminderSchema>;
export type VerifyQRInput = z.infer<typeof verifyQRSchema>;
export type PaginationInput = z.infer<typeof paginationSchema>;
