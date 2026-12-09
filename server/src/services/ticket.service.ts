import { EventStatus, Prisma, TicketStatus, TransactionStatus } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/apiError';
import { PaginationMeta } from '../utils/apiResponse';
import {
  generateRawQrToken,
  generateTicketCode,
  hashQrToken,
  renderQrDataUrl,
} from '../utils/qrToken';
import { ListTicketsQuery } from '../validators/ticket.validator';

const EVENT_SUMMARY_SELECT = {
  id: true,
  eventName: true,
  eventDate: true,
  endDate: true,
  venue: true,
  city: true,
  category: true,
  status: true,
} as const;

const TRANSACTION_SUMMARY_SELECT = {
  id: true,
  transactionCode: true,
  userId: true,
  status: true,
  attendeeName: true,
  attendeeEmail: true,
  bookedAt: true,
  verifiedAt: true,
} as const;

const SAFE_TICKET_SELECT = {
  id: true,
  transactionId: true,
  eventId: true,
  ticketCode: true,
  status: true,
  issuedAt: true,
  checkedInAt: true,
  checkedInById: true,
  createdAt: true,
  event: { select: EVENT_SUMMARY_SELECT },
  transaction: { select: TRANSACTION_SUMMARY_SELECT },
  checkedInBy: { select: { id: true, name: true, email: true } },
} as const;

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export async function issueTicketsForVerifiedTransaction(
  tx: Prisma.TransactionClient,
  transaction: { id: string; eventId: string; quantity: number },
) {
  const existingTickets = await tx.ticket.findMany({
    where: { transactionId: transaction.id },
    select: {
      id: true,
      transactionId: true,
      eventId: true,
      ticketCode: true,
      status: true,
      issuedAt: true,
      createdAt: true,
    },
    orderBy: { createdAt: 'asc' },
  });

  if (existingTickets.length > 0) {
    return existingTickets;
  }

  const issuedAt = new Date();
  const createdTickets = [];

  for (let i = 0; i < transaction.quantity; i += 1) {
    const rawToken = generateRawQrToken();
    const qrTokenHash = hashQrToken(rawToken);
    const qrCode = await renderQrDataUrl(rawToken);

    let created = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const ticketCode = generateTicketCode();
      try {
        created = await tx.ticket.create({
          data: {
            transactionId: transaction.id,
            eventId: transaction.eventId,
            ticketCode,
            qrTokenHash,
            qrCode,
            status: TicketStatus.VALID,
            issuedAt,
          },
          select: {
            id: true,
            transactionId: true,
            eventId: true,
            ticketCode: true,
            status: true,
            issuedAt: true,
            createdAt: true,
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
      throw new AppError('Unable to generate unique ticket code', 500, 'TICKET_GENERATION_ERROR');
    }

    createdTickets.push(created);
  }

  return createdTickets;
}

function buildTicketWhere(
  query: ListTicketsQuery,
  scopedUserId?: string,
): Prisma.TicketWhereInput {
  const { status, eventId, search } = query;
  const where: Prisma.TicketWhereInput = {};

  if (scopedUserId) {
    where.transaction = { userId: scopedUserId };
  }

  if (status) {
    where.status = status;
  }

  if (eventId) {
    where.eventId = eventId;
  }

  if (search) {
    where.OR = [
      { ticketCode: { contains: search, mode: 'insensitive' } },
      { event: { eventName: { contains: search, mode: 'insensitive' } } },
    ];
  }

  return where;
}

export async function listUserTickets(
  userId: string,
  query: ListTicketsQuery,
): Promise<{ tickets: unknown[]; meta: PaginationMeta }> {
  const where = buildTicketWhere(query, userId);
  const skip = (query.page - 1) * query.limit;

  const [tickets, total] = await Promise.all([
    prisma.ticket.findMany({
      where,
      orderBy: { issuedAt: 'desc' },
      skip,
      take: query.limit,
      select: SAFE_TICKET_SELECT,
    }),
    prisma.ticket.count({ where }),
  ]);

  return {
    tickets,
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getUserTicketById(ticketId: string, userId: string, isAdmin: boolean) {
  const ticket = await prisma.ticket.findUnique({
    where: { id: ticketId },
    select: {
      ...SAFE_TICKET_SELECT,
      qrCode: true,
    },
  });

  if (!ticket) {
    throw new AppError('Ticket not found', 404, 'TICKET_NOT_FOUND');
  }

  if (!isAdmin && ticket.transaction.userId !== userId) {
    throw new AppError('You do not have permission to access this ticket', 403, 'FORBIDDEN');
  }

  const canDisplayQr =
    ticket.status === TicketStatus.VALID &&
    ticket.transaction.status === TransactionStatus.VERIFIED;

  return {
    ...ticket,
    qrCode: canDisplayQr ? ticket.qrCode : null,
  };
}

export async function getUserTicketQr(ticketId: string, userId: string, isAdmin: boolean) {
  const ticket = await prisma.ticket.findUnique({
    where: { id: ticketId },
    select: {
      id: true,
      ticketCode: true,
      qrCode: true,
      status: true,
      transaction: { select: { userId: true, status: true } },
    },
  });

  if (!ticket) {
    throw new AppError('Ticket not found', 404, 'TICKET_NOT_FOUND');
  }

  if (!isAdmin && ticket.transaction.userId !== userId) {
    throw new AppError('You do not have permission to access this ticket QR', 403, 'FORBIDDEN');
  }

  if (
    ticket.transaction.status !== TransactionStatus.VERIFIED ||
    ticket.status !== TicketStatus.VALID
  ) {
    throw new AppError(
      'QR code is unavailable for invalid, used, or unverified tickets',
      409,
      'TICKET_NOT_ACTIVE',
    );
  }

  return {
    ticketId: ticket.id,
    ticketCode: ticket.ticketCode,
    qrCode: ticket.qrCode,
  };
}

export async function buildDownloadableTicketHtml(
  ticketId: string,
  userId: string,
  isAdmin: boolean,
) {
  const ticket = await prisma.ticket.findUnique({
    where: { id: ticketId },
    select: {
      ...SAFE_TICKET_SELECT,
      qrCode: true,
    },
  });

  if (!ticket) {
    throw new AppError('Ticket not found', 404, 'TICKET_NOT_FOUND');
  }

  if (!isAdmin && ticket.transaction.userId !== userId) {
    throw new AppError('You do not have permission to download this ticket', 403, 'FORBIDDEN');
  }

  if (
    ticket.transaction.status !== TransactionStatus.VERIFIED ||
    ticket.status === TicketStatus.CANCELLED
  ) {
    throw new AppError(
      'E-ticket download is only available for verified non-cancelled tickets',
      409,
      'TICKET_NOT_AVAILABLE',
    );
  }

  const qrImageHtml =
    ticket.status === TicketStatus.VALID
      ? `<img src="${escapeHtml(ticket.qrCode)}" alt="Ticket QR Code" style="width:220px;height:220px;border:1px solid #e2e8f0;border-radius:12px;padding:8px;background:#fff;" />`
      : `<p style="color:#b91c1c;font-weight:600;">Ticket already used at ${escapeHtml(ticket.checkedInAt?.toISOString() ?? '')}</p>`;

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>StagePass E-Ticket ${escapeHtml(ticket.ticketCode)}</title>
</head>
<body style="font-family:Arial,sans-serif;background:#f0f6ff;color:#0f172a;padding:32px;">
  <div style="max-width:600px;margin:0 auto;background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:32px;">
    <p style="margin:0;color:#2563eb;font-weight:700;font-size:14px;">STAGEPASS E-TICKET</p>
    <h1 style="margin:8px 0 4px;font-size:24px;">${escapeHtml(ticket.event.eventName)}</h1>
    <p style="margin:0 0 20px;color:#475569;font-size:14px;">${escapeHtml(ticket.event.venue)}, ${escapeHtml(ticket.event.city)} · ${escapeHtml(ticket.event.eventDate.toISOString())}</p>
    <div style="display:flex;justify-content:space-between;align-items:center;gap:24px;border-top:1px solid #e2e8f0;padding-top:20px;">
      <div>
        <p style="margin:0;font-size:12px;color:#475569;">TICKET CODE</p>
        <p style="margin:4px 0 12px;font-family:monospace;font-size:18px;font-weight:700;">${escapeHtml(ticket.ticketCode)}</p>
        <p style="margin:0;font-size:12px;color:#475569;">ATTENDEE</p>
        <p style="margin:4px 0 12px;font-size:15px;font-weight:600;">${escapeHtml(ticket.transaction.attendeeName ?? 'Ticket Holder')}</p>
        <p style="margin:0;font-size:12px;color:#475569;">STATUS</p>
        <p style="margin:4px 0 0;font-size:14px;font-weight:700;">${escapeHtml(ticket.status)}</p>
      </div>
      <div>${qrImageHtml}</div>
    </div>
  </div>
</body>
</html>`;

  return {
    filename: `StagePass-${ticket.ticketCode}.html`,
    html,
  };
}

export async function verifyAndCheckInTicket(rawToken: string, administratorId: string) {
  const qrTokenHash = hashQrToken(rawToken);
  const now = new Date();

  return prisma.$transaction(
    async (tx) => {
      const ticket = await tx.ticket.findUnique({
        where: { qrTokenHash },
        select: SAFE_TICKET_SELECT,
      });

      if (!ticket) {
        throw new AppError('Invalid or unrecognized ticket QR token', 404, 'INVALID_TICKET');
      }

      if (ticket.transaction.status !== TransactionStatus.VERIFIED) {
        throw new AppError(
          'Ticket belongs to an unverified transaction',
          400,
          'TRANSACTION_NOT_VERIFIED',
        );
      }

      if (ticket.status === TicketStatus.CANCELLED) {
        throw new AppError('This ticket has been cancelled', 409, 'TICKET_CANCELLED');
      }

      if (ticket.status === TicketStatus.USED) {
        throw new AppError(
          'This ticket has already been checked in',
          409,
          'TICKET_ALREADY_USED',
          { checkedInAt: ticket.checkedInAt },
        );
      }

      if (ticket.event.status !== EventStatus.PUBLISHED) {
        throw new AppError(
          'This event is not currently eligible for check-in',
          400,
          'EVENT_NOT_ELIGIBLE',
        );
      }

      // Atomic conditional update prevents simultaneous double check-in.
      const updated = await tx.ticket.updateMany({
        where: {
          id: ticket.id,
          status: TicketStatus.VALID,
        },
        data: {
          status: TicketStatus.USED,
          checkedInAt: now,
          checkedInById: administratorId,
        },
      });

      if (updated.count !== 1) {
        throw new AppError('This ticket has already been checked in', 409, 'TICKET_ALREADY_USED');
      }

      return tx.ticket.findUnique({
        where: { id: ticket.id },
        select: SAFE_TICKET_SELECT,
      });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

export async function listAdminTickets(
  query: ListTicketsQuery,
): Promise<{ tickets: unknown[]; meta: PaginationMeta }> {
  const where = buildTicketWhere(query);
  const skip = (query.page - 1) * query.limit;

  const [tickets, total] = await Promise.all([
    prisma.ticket.findMany({
      where,
      orderBy: { issuedAt: 'desc' },
      skip,
      take: query.limit,
      select: SAFE_TICKET_SELECT,
    }),
    prisma.ticket.count({ where }),
  ]);

  return {
    tickets,
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getAdminTicketById(ticketId: string) {
  const ticket = await prisma.ticket.findUnique({
    where: { id: ticketId },
    select: SAFE_TICKET_SELECT,
  });

  if (!ticket) {
    throw new AppError('Ticket not found', 404, 'TICKET_NOT_FOUND');
  }

  return ticket;
}
