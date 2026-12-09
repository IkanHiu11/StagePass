import crypto from 'node:crypto';
import { EventStatus, Prisma, TransactionStatus } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/apiError';
import { PaginationMeta } from '../utils/apiResponse';
import {
  CreateBookingInput,
  ListTransactionsQuery,
} from '../validators/transaction.validator';

const CANCELLABLE_STATUSES: TransactionStatus[] = [
  TransactionStatus.PENDING_PAYMENT,
  TransactionStatus.WAITING_VERIFICATION,
];

const IDEMPOTENCY_TTL_MS = 5 * 60 * 1000;
const recentBookingsByKey = new Map<string, { transactionId: string; expiresAt: number }>();

const EVENT_SUMMARY_SELECT = {
  id: true,
  eventName: true,
  eventDate: true,
  endDate: true,
  venue: true,
  city: true,
  category: true,
  price: true,
  capacity: true,
  availableTickets: true,
  imageUrl: true,
  status: true,
} as const;

const USER_SUMMARY_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
} as const;

function generateTransactionCode(): string {
  const year = new Date().getUTCFullYear();
  const suffix = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `SP-${year}-${suffix}`;
}

function pruneExpiredIdempotencyKeys(): void {
  const now = Date.now();
  for (const [key, entry] of recentBookingsByKey.entries()) {
    if (entry.expiresAt <= now) {
      recentBookingsByKey.delete(key);
    }
  }
}

export async function createBooking(
  userId: string,
  input: CreateBookingInput,
  idempotencyKey?: string,
) {
  if (idempotencyKey) {
    pruneExpiredIdempotencyKeys();
    const cacheKey = `${userId}:${idempotencyKey}`;
    const existingEntry = recentBookingsByKey.get(cacheKey);
    if (existingEntry) {
      const existingTx = await prisma.transaction.findFirst({
        where: { id: existingEntry.transactionId, userId },
        include: { event: { select: EVENT_SUMMARY_SELECT } },
      });
      if (existingTx) {
        return { transaction: existingTx, idempotentReplay: true };
      }
    }
  }

  const transaction = await prisma.$transaction(async (tx) => {
    const event = await tx.event.findUnique({
      where: { id: input.eventId },
      select: {
        id: true,
        eventName: true,
        eventDate: true,
        price: true,
        status: true,
        availableTickets: true,
      },
    });

    if (!event) {
      throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
    }

    if (event.status !== EventStatus.PUBLISHED) {
      throw new AppError(
        'This event is not open for booking',
        400,
        'EVENT_NOT_BOOKABLE',
      );
    }

    if (event.eventDate <= new Date()) {
      throw new AppError(
        'Cannot book tickets for an event that has already started or passed',
        400,
        'EVENT_DATE_PASSED',
      );
    }

    if (event.price.lt(0)) {
      throw new AppError('Invalid event pricing configuration', 400, 'INVALID_EVENT_PRICE');
    }

    // Atomic conditional decrement prevents overselling under concurrent requests.
    const reserved = await tx.event.updateMany({
      where: {
        id: event.id,
        status: EventStatus.PUBLISHED,
        availableTickets: { gte: input.quantity },
      },
      data: {
        availableTickets: { decrement: input.quantity },
      },
    });

    if (reserved.count === 0) {
      throw new AppError(
        'Insufficient ticket inventory for the requested quantity',
        409,
        'INSUFFICIENT_TICKETS',
      );
    }

    const unitPrice = event.price;
    const totalAmount = unitPrice.mul(input.quantity);

    let created = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const transactionCode = generateTransactionCode();
      try {
        created = await tx.transaction.create({
          data: {
            transactionCode,
            userId,
            eventId: event.id,
            quantity: input.quantity,
            unitPrice,
            totalAmount,
            status: TransactionStatus.PENDING_PAYMENT,
            attendeeName: input.attendeeName,
            attendeeEmail: input.attendeeEmail,
            attendeePhone: input.attendeePhone ?? null,
            bookedAt: new Date(),
          },
          include: {
            event: { select: EVENT_SUMMARY_SELECT },
          },
        });
        break;
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002' &&
          attempt < 2
        ) {
          continue;
        }
        throw error;
      }
    }

    if (!created) {
      throw new AppError('Unable to generate unique transaction code', 500, 'TX_CODE_ERROR');
    }

    return created;
  });

  if (idempotencyKey) {
    recentBookingsByKey.set(`${userId}:${idempotencyKey}`, {
      transactionId: transaction.id,
      expiresAt: Date.now() + IDEMPOTENCY_TTL_MS,
    });
  }

  return { transaction, idempotentReplay: false };
}

function buildTransactionWhere(
  query: ListTransactionsQuery,
  scopedUserId?: string,
): Prisma.TransactionWhereInput {
  const { search, status, eventId, userId, dateFrom, dateTo } = query;

  const where: Prisma.TransactionWhereInput = {};

  if (scopedUserId) {
    where.userId = scopedUserId;
  } else if (userId) {
    where.userId = userId;
  }

  if (status) {
    where.status = status;
  }

  if (eventId) {
    where.eventId = eventId;
  }

  if (dateFrom || dateTo) {
    where.bookedAt = {
      ...(dateFrom ? { gte: new Date(dateFrom) } : {}),
      ...(dateTo ? { lte: new Date(dateTo) } : {}),
    };
  }

  if (search) {
    where.OR = [
      { transactionCode: { contains: search, mode: 'insensitive' } },
      { event: { eventName: { contains: search, mode: 'insensitive' } } },
      ...(scopedUserId
        ? []
        : [{ user: { email: { contains: search, mode: 'insensitive' as const } } }]),
    ];
  }

  return where;
}

export async function listUserTransactions(
  userId: string,
  query: ListTransactionsQuery,
): Promise<{ transactions: unknown[]; meta: PaginationMeta }> {
  const where = buildTransactionWhere(query, userId);
  const skip = (query.page - 1) * query.limit;

  const [transactions, total] = await Promise.all([
    prisma.transaction.findMany({
      where,
      orderBy: { bookedAt: 'desc' },
      skip,
      take: query.limit,
      include: {
        event: { select: EVENT_SUMMARY_SELECT },
      },
    }),
    prisma.transaction.count({ where }),
  ]);

  return {
    transactions,
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getUserTransactionById(transactionId: string, userId: string) {
  const transaction = await prisma.transaction.findUnique({
    where: { id: transactionId },
    include: {
      event: { select: EVENT_SUMMARY_SELECT },
      user: { select: USER_SUMMARY_SELECT },
      paymentProofs: { orderBy: { submittedAt: 'desc' } },
    },
  });

  if (!transaction) {
    throw new AppError('Transaction not found', 404, 'TRANSACTION_NOT_FOUND');
  }

  if (transaction.userId !== userId) {
    throw new AppError(
      'You do not have permission to access this transaction',
      403,
      'FORBIDDEN',
    );
  }

  return transaction;
}

export async function cancelUserTransaction(transactionId: string, userId: string) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.transaction.findUnique({
      where: { id: transactionId },
      select: {
        id: true,
        userId: true,
        eventId: true,
        quantity: true,
        status: true,
      },
    });

    if (!existing) {
      throw new AppError('Transaction not found', 404, 'TRANSACTION_NOT_FOUND');
    }

    if (existing.userId !== userId) {
      throw new AppError(
        'You do not have permission to cancel this transaction',
        403,
        'FORBIDDEN',
      );
    }

    if (existing.status === TransactionStatus.CANCELLED) {
      throw new AppError('This booking has already been cancelled', 409, 'ALREADY_CANCELLED');
    }

    if (existing.status === TransactionStatus.VERIFIED) {
      throw new AppError(
        'Verified transactions cannot be cancelled through standard booking cancellation',
        400,
        'CANNOT_CANCEL_VERIFIED',
      );
    }

    if (!CANCELLABLE_STATUSES.includes(existing.status)) {
      throw new AppError(
        `Transactions with status ${existing.status} cannot be cancelled`,
        400,
        'INVALID_STATUS_TRANSITION',
      );
    }

    // Atomic conditional update ensures inventory can only be restored once even under races.
    const updatedCount = await tx.transaction.updateMany({
      where: {
        id: transactionId,
        userId,
        status: { in: CANCELLABLE_STATUSES },
      },
      data: {
        status: TransactionStatus.CANCELLED,
      },
    });

    if (updatedCount.count === 0) {
      throw new AppError(
        'Booking status changed concurrently and could not be cancelled',
        409,
        'CANCELLATION_CONFLICT',
      );
    }

    const event = await tx.event.findUnique({
      where: { id: existing.eventId },
      select: { capacity: true, availableTickets: true },
    });

    if (event) {
      const maxRestorable = Math.max(0, event.capacity - event.availableTickets);
      const restoreQuantity = Math.min(existing.quantity, maxRestorable);

      if (restoreQuantity > 0) {
        await tx.event.update({
          where: { id: existing.eventId },
          data: {
            availableTickets: { increment: restoreQuantity },
          },
        });
      }
    }

    return tx.transaction.findUnique({
      where: { id: transactionId },
      include: {
        event: { select: EVENT_SUMMARY_SELECT },
      },
    });
  });
}

export async function listAdminTransactions(
  query: ListTransactionsQuery,
): Promise<{ transactions: unknown[]; meta: PaginationMeta }> {
  const where = buildTransactionWhere(query);
  const skip = (query.page - 1) * query.limit;

  const [transactions, total] = await Promise.all([
    prisma.transaction.findMany({
      where,
      orderBy: { bookedAt: 'desc' },
      skip,
      take: query.limit,
      include: {
        event: { select: EVENT_SUMMARY_SELECT },
        user: { select: USER_SUMMARY_SELECT },
      },
    }),
    prisma.transaction.count({ where }),
  ]);

  return {
    transactions,
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getAdminTransactionById(transactionId: string) {
  const transaction = await prisma.transaction.findUnique({
    where: { id: transactionId },
    include: {
      event: { select: EVENT_SUMMARY_SELECT },
      user: { select: USER_SUMMARY_SELECT },
      paymentProofs: { orderBy: { submittedAt: 'desc' } },
      paymentVerificationLogs: { orderBy: { createdAt: 'asc' } },
    },
  });

  if (!transaction) {
    throw new AppError('Transaction not found', 404, 'TRANSACTION_NOT_FOUND');
  }

  return transaction;
}
