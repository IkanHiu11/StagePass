import { TicketStatus } from '@prisma/client';
import { z } from 'zod';

export const ticketIdParamSchema = z.object({
  id: z.string().uuid('Invalid ticket ID format'),
});

export const listTicketsQuerySchema = z.object({
  status: z.nativeEnum(TicketStatus).optional(),
  eventId: z.string().uuid('Invalid event ID filter').optional(),
  search: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

export const verifyTicketQrSchema = z.object({
  token: z
    .string({ required_error: 'QR token is required' })
    .trim()
    .min(16, 'Invalid QR token format')
    .max(256, 'Invalid QR token format'),
});

export type ListTicketsQuery = z.infer<typeof listTicketsQuerySchema>;
export type VerifyTicketQrInput = z.infer<typeof verifyTicketQrSchema>;
