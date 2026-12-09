import { TransactionStatus } from '@prisma/client';
import { z } from 'zod';

export const transactionIdParamSchema = z.object({
  id: z.string().uuid('Invalid transaction ID format'),
});

export const createBookingSchema = z.object({
  eventId: z
    .string({ required_error: 'Event ID is required' })
    .uuid('Invalid event ID format'),
  quantity: z.coerce
    .number({ required_error: 'Ticket quantity is required' })
    .int('Ticket quantity must be a whole number')
    .min(1, 'Select at least 1 ticket')
    .max(50, 'Maximum 50 tickets allowed per booking'),
  attendeeName: z
    .string({ required_error: 'Attendee name is required' })
    .trim()
    .min(2, 'Attendee name must be at least 2 characters')
    .max(120, 'Attendee name must not exceed 120 characters'),
  attendeeEmail: z
    .string({ required_error: 'Attendee email is required' })
    .trim()
    .toLowerCase()
    .email('Please provide a valid attendee email')
    .max(255, 'Attendee email must not exceed 255 characters'),
  attendeePhone: z
    .union([z.string().trim().max(40, 'Phone number is too long'), z.literal(''), z.null()])
    .optional()
    .transform((val) => (val ? val : null)),
});

export const listTransactionsQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  status: z.nativeEnum(TransactionStatus).optional(),
  eventId: z.string().uuid('Invalid event ID filter').optional(),
  userId: z.string().uuid('Invalid user ID filter').optional(),
  dateFrom: z
    .string()
    .refine((val) => !Number.isNaN(Date.parse(val)), 'Invalid dateFrom')
    .optional(),
  dateTo: z
    .string()
    .refine((val) => !Number.isNaN(Date.parse(val)), 'Invalid dateTo')
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
export type ListTransactionsQuery = z.infer<typeof listTransactionsQuerySchema>;
