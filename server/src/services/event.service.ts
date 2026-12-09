import { Event, EventStatus, Prisma, TransactionStatus } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/apiError';
import { PaginationMeta } from '../utils/apiResponse';
import {
  CreateEventInput,
  ListEventsQuery,
  UpdateEventInput,
} from '../validators/event.validator';

const ALLOWED_STATUS_TRANSITIONS: Record<EventStatus, EventStatus[]> = {
  [EventStatus.DRAFT]: [EventStatus.PUBLISHED, EventStatus.CANCELLED],
  [EventStatus.PUBLISHED]: [EventStatus.DRAFT, EventStatus.CANCELLED, EventStatus.COMPLETED],
  [EventStatus.CANCELLED]: [EventStatus.DRAFT],
  [EventStatus.COMPLETED]: [],
};

const ACTIVE_RESERVATION_STATUSES: TransactionStatus[] = [
  TransactionStatus.PENDING_PAYMENT,
  TransactionStatus.WAITING_VERIFICATION,
  TransactionStatus.VERIFIED,
];

function assertValidStatusTransition(current: EventStatus, next: EventStatus): void {
  if (current === next) {
    return;
  }

  const allowed = ALLOWED_STATUS_TRANSITIONS[current] ?? [];
  if (!allowed.includes(next)) {
    throw new AppError(
      `Invalid event status transition from ${current} to ${next}`,
      400,
      'INVALID_STATUS_TRANSITION',
    );
  }
}

export interface ListEventsResult {
  events: Event[];
  meta: PaginationMeta;
}

export async function listEvents(
  query: ListEventsQuery,
  isAdmin: boolean,
): Promise<ListEventsResult> {
  const { search, category, city, dateFrom, dateTo, status, sortBy, sortOrder, page, limit } =
    query;

  const where: Prisma.EventWhereInput = {
    status: isAdmin ? status : EventStatus.PUBLISHED,
  };

  if (search) {
    where.OR = [
      { eventName: { contains: search, mode: 'insensitive' } },
      { description: { contains: search, mode: 'insensitive' } },
      { venue: { contains: search, mode: 'insensitive' } },
    ];
  }

  if (category) {
    where.category = { equals: category, mode: 'insensitive' };
  }

  if (city) {
    where.city = { contains: city, mode: 'insensitive' };
  }

  if (dateFrom || dateTo) {
    where.eventDate = {
      ...(dateFrom ? { gte: new Date(dateFrom) } : {}),
      ...(dateTo ? { lte: new Date(dateTo) } : {}),
    };
  }

  const skip = (page - 1) * limit;
  const orderBy: Prisma.EventOrderByWithRelationInput = { [sortBy]: sortOrder };

  const [events, total] = await Promise.all([
    prisma.event.findMany({
      where,
      orderBy,
      skip,
      take: limit,
    }),
    prisma.event.count({ where }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return {
    events,
    meta: {
      page,
      limit,
      total,
      totalPages,
    },
  };
}

export async function getEventById(id: string, isAdmin: boolean): Promise<Event> {
  const event = await prisma.event.findUnique({ where: { id } });

  if (!event || (!isAdmin && event.status !== EventStatus.PUBLISHED)) {
    throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
  }

  return event;
}

export async function createEvent(input: CreateEventInput): Promise<Event> {
  const availableTickets = input.availableTickets ?? input.capacity;

  if (availableTickets > input.capacity) {
    throw new AppError(
      'Available tickets cannot exceed total capacity',
      400,
      'INVALID_CAPACITY',
    );
  }

  if (input.endDate && input.endDate < input.eventDate) {
    throw new AppError(
      'End date must be on or after the event start date',
      400,
      'INVALID_EVENT_DATE',
    );
  }

  return prisma.event.create({
    data: {
      eventName: input.eventName,
      description: input.description,
      eventDate: input.eventDate,
      endDate: input.endDate ?? null,
      venue: input.venue,
      city: input.city,
      category: input.category,
      price: new Prisma.Decimal(input.price.toFixed(2)),
      capacity: input.capacity,
      availableTickets,
      imageUrl: input.imageUrl ?? null,
      status: input.status,
    },
  });
}

export async function updateEvent(id: string, input: UpdateEventInput): Promise<Event> {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.event.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
    }

    const effectiveEventDate = input.eventDate ?? existing.eventDate;
    const effectiveEndDate = input.endDate !== undefined ? input.endDate : existing.endDate;

    if (effectiveEndDate && effectiveEndDate < effectiveEventDate) {
      throw new AppError(
        'End date must be on or after the event start date',
        400,
        'INVALID_EVENT_DATE',
      );
    }

    if (input.status !== undefined) {
      assertValidStatusTransition(existing.status, input.status);
    }

    let nextAvailableTickets = existing.availableTickets;

    if (input.capacity !== undefined) {
      const committedAggregate = await tx.transaction.aggregate({
        where: {
          eventId: id,
          status: { in: ACTIVE_RESERVATION_STATUSES },
        },
        _sum: { quantity: true },
      });

      const committedFromTransactions = committedAggregate._sum.quantity ?? 0;
      const reservedFromInventory = Math.max(0, existing.capacity - existing.availableTickets);
      const committedTickets = Math.max(committedFromTransactions, reservedFromInventory);

      if (input.capacity < committedTickets) {
        throw new AppError(
          `Cannot reduce capacity below committed ticket quantity (${committedTickets})`,
          400,
          'CAPACITY_BELOW_COMMITTED',
        );
      }

      nextAvailableTickets = input.capacity - committedTickets;
    }

    return tx.event.update({
      where: { id },
      data: {
        ...(input.eventName !== undefined ? { eventName: input.eventName } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.eventDate !== undefined ? { eventDate: input.eventDate } : {}),
        ...(input.endDate !== undefined ? { endDate: input.endDate } : {}),
        ...(input.venue !== undefined ? { venue: input.venue } : {}),
        ...(input.city !== undefined ? { city: input.city } : {}),
        ...(input.category !== undefined ? { category: input.category } : {}),
        ...(input.price !== undefined
          ? { price: new Prisma.Decimal(input.price.toFixed(2)) }
          : {}),
        ...(input.capacity !== undefined
          ? { capacity: input.capacity, availableTickets: nextAvailableTickets }
          : {}),
        ...(input.imageUrl !== undefined ? { imageUrl: input.imageUrl } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
      },
    });
  });
}

export async function updateEventStatus(id: string, nextStatus: EventStatus): Promise<Event> {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.event.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
    }

    assertValidStatusTransition(existing.status, nextStatus);

    return tx.event.update({
      where: { id },
      data: { status: nextStatus },
    });
  });
}

export async function deleteEvent(id: string): Promise<{ deleted: true; id: string }> {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.event.findUnique({
      where: { id },
      include: {
        _count: {
          select: { transactions: true },
        },
      },
    });

    if (!existing) {
      throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
    }

    if (existing._count.transactions > 0) {
      throw new AppError(
        'Cannot delete an event that has existing transactions. Cancel the event instead.',
        409,
        'EVENT_HAS_TRANSACTIONS',
      );
    }

    await tx.event.delete({ where: { id } });
    return { deleted: true, id };
  });
}
