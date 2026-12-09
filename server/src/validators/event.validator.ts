import { EventStatus } from '@prisma/client';
import { z } from 'zod';

const optionalDateSchema = z
  .union([z.string().datetime({ message: 'Invalid ISO datetime format' }), z.literal(''), z.null()])
  .optional()
  .transform((val) => {
    if (!val) return null;
    return new Date(val);
  });

const optionalImageUrlSchema = z
  .union([
    z.string().trim().url('Image URL must be a valid URL').max(500, 'Image URL is too long'),
    z.literal(''),
    z.null(),
  ])
  .optional()
  .transform((val) => {
    if (!val) return null;
    return val;
  });

export const eventIdParamSchema = z.object({
  id: z.string().uuid('Invalid event ID format'),
});

export const createEventSchema = z
  .object({
    eventName: z
      .string({ required_error: 'Event name is required' })
      .trim()
      .min(3, 'Event name must be at least 3 characters')
      .max(200, 'Event name must not exceed 200 characters'),
    description: z
      .string({ required_error: 'Description is required' })
      .trim()
      .min(10, 'Description must be at least 10 characters')
      .max(5000, 'Description must not exceed 5000 characters'),
    eventDate: z
      .string({ required_error: 'Event date is required' })
      .datetime({ message: 'Event date must be a valid ISO datetime' })
      .transform((val) => new Date(val)),
    endDate: optionalDateSchema,
    venue: z
      .string({ required_error: 'Venue is required' })
      .trim()
      .min(2, 'Venue must be at least 2 characters')
      .max(200, 'Venue must not exceed 200 characters'),
    city: z
      .string({ required_error: 'City is required' })
      .trim()
      .min(2, 'City must be at least 2 characters')
      .max(120, 'City must not exceed 120 characters'),
    category: z
      .string({ required_error: 'Category is required' })
      .trim()
      .min(2, 'Category must be at least 2 characters')
      .max(100, 'Category must not exceed 100 characters'),
    price: z.coerce
      .number({ required_error: 'Price is required' })
      .finite('Price must be a finite number')
      .min(0, 'Price cannot be negative')
      .max(99999999.99, 'Price exceeds maximum allowed value'),
    capacity: z.coerce
      .number({ required_error: 'Capacity is required' })
      .int('Capacity must be a whole number')
      .min(1, 'Capacity must be at least 1')
      .max(1000000, 'Capacity exceeds maximum allowed value'),
    availableTickets: z.coerce
      .number()
      .int('Available tickets must be a whole number')
      .min(0, 'Available tickets cannot be negative')
      .optional(),
    imageUrl: optionalImageUrlSchema,
    status: z.enum([EventStatus.DRAFT, EventStatus.PUBLISHED]).default(EventStatus.PUBLISHED),
  })
  .superRefine((data, ctx) => {
    if (data.endDate && data.endDate < data.eventDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endDate'],
        message: 'End date must be on or after the event start date',
      });
    }
    if (data.availableTickets !== undefined && data.availableTickets > data.capacity) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['availableTickets'],
        message: 'Available tickets cannot exceed total capacity',
      });
    }
  });

export const updateEventSchema = z
  .object({
    eventName: z
      .string()
      .trim()
      .min(3, 'Event name must be at least 3 characters')
      .max(200, 'Event name must not exceed 200 characters')
      .optional(),
    description: z
      .string()
      .trim()
      .min(10, 'Description must be at least 10 characters')
      .max(5000, 'Description must not exceed 5000 characters')
      .optional(),
    eventDate: z
      .string()
      .datetime({ message: 'Event date must be a valid ISO datetime' })
      .transform((val) => new Date(val))
      .optional(),
    endDate: optionalDateSchema,
    venue: z
      .string()
      .trim()
      .min(2, 'Venue must be at least 2 characters')
      .max(200, 'Venue must not exceed 200 characters')
      .optional(),
    city: z
      .string()
      .trim()
      .min(2, 'City must be at least 2 characters')
      .max(120, 'City must not exceed 120 characters')
      .optional(),
    category: z
      .string()
      .trim()
      .min(2, 'Category must be at least 2 characters')
      .max(100, 'Category must not exceed 100 characters')
      .optional(),
    price: z.coerce
      .number()
      .finite('Price must be a finite number')
      .min(0, 'Price cannot be negative')
      .max(99999999.99, 'Price exceeds maximum allowed value')
      .optional(),
    capacity: z.coerce
      .number()
      .int('Capacity must be a whole number')
      .min(1, 'Capacity must be at least 1')
      .max(1000000, 'Capacity exceeds maximum allowed value')
      .optional(),
    imageUrl: optionalImageUrlSchema,
    status: z.nativeEnum(EventStatus).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.eventDate && data.endDate && data.endDate < data.eventDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endDate'],
        message: 'End date must be on or after the event start date',
      });
    }
  });

export const updateEventStatusSchema = z.object({
  status: z.nativeEnum(EventStatus, {
    required_error: 'Status is required',
  }),
});

export const listEventsQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  category: z.string().trim().max(100).optional(),
  city: z.string().trim().max(120).optional(),
  dateFrom: z
    .string()
    .refine((val) => !Number.isNaN(Date.parse(val)), 'Invalid dateFrom')
    .optional(),
  dateTo: z
    .string()
    .refine((val) => !Number.isNaN(Date.parse(val)), 'Invalid dateTo')
    .optional(),
  status: z.nativeEnum(EventStatus).optional(),
  sortBy: z.enum(['eventDate', 'price', 'createdAt', 'eventName']).default('eventDate'),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type UpdateEventStatusInput = z.infer<typeof updateEventStatusSchema>;
export type ListEventsQuery = z.infer<typeof listEventsQuerySchema>;
