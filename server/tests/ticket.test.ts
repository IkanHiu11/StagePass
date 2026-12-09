import { EventStatus, Prisma, Role, TicketStatus, TransactionStatus } from '@prisma/client';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app';
import { env } from '../src/config/env';
import { prisma } from '../src/config/prisma';
import { verifyPayment } from '../src/services/payment.service';
import { hashQrToken } from '../src/utils/qrToken';

interface MockTicket {
  id: string;
  transactionId: string;
  eventId: string;
  ticketCode: string;
  qrTokenHash: string;
  qrCode: string;
  status: TicketStatus;
  issuedAt: Date;
  checkedInAt: Date | null;
  checkedInById: string | null;
  createdAt: Date;
}

interface MockTransaction {
  id: string;
  transactionCode: string;
  userId: string;
  eventId: string;
  quantity: number;
  status: TransactionStatus;
  attendeeName: string | null;
  attendeeEmail: string | null;
  bookedAt: Date;
  verifiedAt: Date | null;
  rejectionReason: string | null;
  paymentProofs: Array<{ id: string }>;
}

const mockEvents = new Map<
  string,
  {
    id: string;
    eventName: string;
    eventDate: Date;
    endDate: Date | null;
    venue: string;
    city: string;
    category: string;
    status: EventStatus;
  }
>();
const mockTransactions = new Map<string, MockTransaction>();
const mockTickets = new Map<string, MockTicket>();

const userAToken = jwt.sign({ sub: 'user-a', role: Role.USER }, env.JWT_SECRET, { expiresIn: '1h' });
const userBToken = jwt.sign({ sub: 'user-b', role: Role.USER }, env.JWT_SECRET, { expiresIn: '1h' });
const adminToken = jwt.sign({ sub: 'admin-1', role: Role.ADMIN }, env.JWT_SECRET, {
  expiresIn: '1h',
});

const EVENT_ID = '44444444-4444-4444-8444-444444444401';
const WAITING_TX_ID = '55555555-5555-4555-8555-555555555501';
const PENDING_TX_ID = '55555555-5555-4555-8555-555555555502';
const VERIFIED_TX_ID = '55555555-5555-4555-8555-555555555503';

const VALID_RAW_TOKEN = 'valid_raw_token_for_testing_stagepass_2026';
const CANCELLED_RAW_TOKEN = 'cancelled_raw_token_for_testing_stagepass_2026';
const UNVERIFIED_RAW_TOKEN = 'unverified_raw_token_for_testing_stagepass_2026';

const VALID_TICKET_ID = '66666666-6666-4666-8666-666666666601';
const CANCELLED_TICKET_ID = '66666666-6666-4666-8666-666666666602';

const MOCK_USERS: Record<string, { id: string; name: string; email: string; role: Role }> = {
  'user-a': { id: 'user-a', name: 'Alice User', email: 'alice@stagepass.io', role: Role.USER },
  'user-b': { id: 'user-b', name: 'Bob User', email: 'bob@stagepass.io', role: Role.USER },
  'admin-1': { id: 'admin-1', name: 'Admin User', email: 'admin@stagepass.io', role: Role.ADMIN },
};

describe('StagePass Phase 6 E-Ticket & QR Check-In API', () => {
  beforeEach(() => {
    mockEvents.clear();
    mockTransactions.clear();
    mockTickets.clear();

    mockEvents.set(EVENT_ID, {
      id: EVENT_ID,
      eventName: 'StagePass Live Concert',
      eventDate: new Date('2027-09-15T19:00:00.000Z'),
      endDate: null,
      venue: 'Symphony Hall',
      city: 'Seattle',
      category: 'Music',
      status: EventStatus.PUBLISHED,
    });

    mockTransactions.set(WAITING_TX_ID, {
      id: WAITING_TX_ID,
      transactionCode: 'SP-2027-WAIT01',
      userId: 'user-a',
      eventId: EVENT_ID,
      quantity: 3,
      status: TransactionStatus.WAITING_VERIFICATION,
      attendeeName: 'Alice User',
      attendeeEmail: 'alice@stagepass.io',
      bookedAt: new Date(),
      verifiedAt: null,
      rejectionReason: null,
      paymentProofs: [{ id: 'proof-1' }],
    });

    mockTransactions.set(PENDING_TX_ID, {
      id: PENDING_TX_ID,
      transactionCode: 'SP-2027-PEND01',
      userId: 'user-a',
      eventId: EVENT_ID,
      quantity: 1,
      status: TransactionStatus.PENDING_PAYMENT,
      attendeeName: 'Alice User',
      attendeeEmail: 'alice@stagepass.io',
      bookedAt: new Date(),
      verifiedAt: null,
      rejectionReason: null,
      paymentProofs: [],
    });

    mockTransactions.set(VERIFIED_TX_ID, {
      id: VERIFIED_TX_ID,
      transactionCode: 'SP-2027-VER01',
      userId: 'user-a',
      eventId: EVENT_ID,
      quantity: 1,
      status: TransactionStatus.VERIFIED,
      attendeeName: 'Alice User',
      attendeeEmail: 'alice@stagepass.io',
      bookedAt: new Date(),
      verifiedAt: new Date(),
      rejectionReason: null,
      paymentProofs: [{ id: 'proof-2' }],
    });

    mockTickets.set(VALID_TICKET_ID, {
      id: VALID_TICKET_ID,
      transactionId: VERIFIED_TX_ID,
      eventId: EVENT_ID,
      ticketCode: 'TKT-2027-VALID01',
      qrTokenHash: hashQrToken(VALID_RAW_TOKEN),
      qrCode: 'data:image/png;base64,VALIDQR',
      status: TicketStatus.VALID,
      issuedAt: new Date(),
      checkedInAt: null,
      checkedInById: null,
      createdAt: new Date(),
    });

    mockTickets.set(CANCELLED_TICKET_ID, {
      id: CANCELLED_TICKET_ID,
      transactionId: VERIFIED_TX_ID,
      eventId: EVENT_ID,
      ticketCode: 'TKT-2027-CANC01',
      qrTokenHash: hashQrToken(CANCELLED_RAW_TOKEN),
      qrCode: 'data:image/png;base64,CANCQR',
      status: TicketStatus.CANCELLED,
      issuedAt: new Date(),
      checkedInAt: null,
      checkedInById: null,
      createdAt: new Date(),
    });

    mockTickets.set('66666666-6666-4666-8666-666666666603', {
      id: '66666666-6666-4666-8666-666666666603',
      transactionId: PENDING_TX_ID,
      eventId: EVENT_ID,
      ticketCode: 'TKT-2027-UNVER01',
      qrTokenHash: hashQrToken(UNVERIFIED_RAW_TOKEN),
      qrCode: 'data:image/png;base64,UNVERQR',
      status: TicketStatus.VALID,
      issuedAt: new Date(),
      checkedInAt: null,
      checkedInById: null,
      createdAt: new Date(),
    });

    vi.spyOn(prisma.user, 'findUnique').mockImplementation(((args: { where: { id: string } }) => {
      const found = MOCK_USERS[args.where.id];
      if (!found) return Promise.resolve(null);
      return Promise.resolve({ ...found, createdAt: new Date(), updatedAt: new Date() });
    }) as never);

    const hydrateTicket = (t: MockTicket) => {
      const { qrTokenHash: _qrTokenHash, ...safeTicket } = t;
      return {
        ...safeTicket,
        event: mockEvents.get(t.eventId) ?? null,
        transaction: mockTransactions.get(t.transactionId) ?? null,
        checkedInBy: t.checkedInById ? MOCK_USERS[t.checkedInById] ?? null : null,
      };
    };

    const txClient = {
      transaction: {
        findUnique: (args: { where: { id: string } }) => {
          const found = mockTransactions.get(args.where.id);
          if (!found) return Promise.resolve(null);
          return Promise.resolve({
            ...found,
            tickets: Array.from(mockTickets.values()).filter((t) => t.transactionId === found.id),
          });
        },
        updateMany: (args: {
          where: { id: string; status: TransactionStatus };
          data: Partial<MockTransaction>;
        }) => {
          const found = mockTransactions.get(args.where.id);
          if (!found || found.status !== args.where.status) {
            return Promise.resolve({ count: 0 });
          }
          Object.assign(found, args.data);
          return Promise.resolve({ count: 1 });
        },
      },
      paymentVerificationLog: {
        create: () => Promise.resolve({ id: 'log-1' }),
      },
      ticket: {
        findMany: (args: { where: { transactionId?: string } }) => {
          const list = Array.from(mockTickets.values()).filter(
            (t) => !args.where.transactionId || t.transactionId === args.where.transactionId,
          );
          return Promise.resolve(list.map(hydrateTicket));
        },
        create: (args: { data: Omit<MockTicket, 'id' | 'checkedInAt' | 'checkedInById' | 'createdAt'> }) => {
          const id = `66666666-6666-4666-8666-${String(mockTickets.size + 10).padStart(12, '0')}`;
          const record: MockTicket = {
            ...args.data,
            id,
            checkedInAt: null,
            checkedInById: null,
            createdAt: new Date(),
          };
          mockTickets.set(id, record);
          return Promise.resolve(hydrateTicket(record));
        },
        findUnique: (args: { where: { id?: string; qrTokenHash?: string } }) => {
          let found: MockTicket | undefined;
          if (args.where.id) found = mockTickets.get(args.where.id);
          if (args.where.qrTokenHash) {
            found = Array.from(mockTickets.values()).find(
              (t) => t.qrTokenHash === args.where.qrTokenHash,
            );
          }
          return Promise.resolve(found ? hydrateTicket(found) : null);
        },
        updateMany: (args: {
          where: { id: string; status: TicketStatus };
          data: Partial<MockTicket>;
        }) => {
          const found = mockTickets.get(args.where.id);
          if (!found || found.status !== args.where.status) {
            return Promise.resolve({ count: 0 });
          }
          Object.assign(found, args.data);
          return Promise.resolve({ count: 1 });
        },
      },
    };

    vi.spyOn(prisma, '$transaction').mockImplementation(((cb: (tx: typeof txClient) => unknown) => {
      return Promise.resolve(cb(txClient));
    }) as never);

    vi.spyOn(prisma.ticket, 'findMany').mockImplementation(((args: {
      where?: { transaction?: { userId?: string }; status?: TicketStatus };
      skip?: number;
      take?: number;
    }) => {
      const filtered = Array.from(mockTickets.values()).filter((t) => {
        const tx = mockTransactions.get(t.transactionId);
        if (args.where?.transaction?.userId && tx?.userId !== args.where.transaction.userId) {
          return false;
        }
        if (args.where?.status && t.status !== args.where.status) {
          return false;
        }
        return true;
      });
      return Promise.resolve(
        filtered.slice(args.skip ?? 0, (args.skip ?? 0) + (args.take ?? 50)).map(hydrateTicket),
      );
    }) as never);

    vi.spyOn(prisma.ticket, 'count').mockImplementation(((args: {
      where?: { transaction?: { userId?: string }; status?: TicketStatus };
    }) => {
      const filtered = Array.from(mockTickets.values()).filter((t) => {
        const tx = mockTransactions.get(t.transactionId);
        if (args.where?.transaction?.userId && tx?.userId !== args.where.transaction.userId) {
          return false;
        }
        if (args.where?.status && t.status !== args.where.status) {
          return false;
        }
        return true;
      });
      return Promise.resolve(filtered.length);
    }) as never);

    vi.spyOn(prisma.ticket, 'findUnique').mockImplementation(((args: { where: { id: string } }) => {
      const found = mockTickets.get(args.where.id);
      return Promise.resolve(found ? hydrateTicket(found) : null);
    }) as never);
  });

  it('issues exact ticket quantity on payment approval and prevents duplicates on retry', async () => {
    const result = (await verifyPayment(WAITING_TX_ID, 'admin-1', true)) as unknown as {
      status: TransactionStatus;
      tickets: Array<{ id: string }>;
    };

    expect(result.status).toBe(TransactionStatus.VERIFIED);
    const issued = Array.from(mockTickets.values()).filter((t) => t.transactionId === WAITING_TX_ID);
    expect(issued).toHaveLength(3);
    expect(new Set(issued.map((t) => t.qrTokenHash)).size).toBe(3);
    expect(new Set(issued.map((t) => t.ticketCode)).size).toBe(3);

    // Retry verification should be idempotent and not duplicate tickets
    await verifyPayment(WAITING_TX_ID, 'admin-1', true);
    const afterRetry = Array.from(mockTickets.values()).filter(
      (t) => t.transactionId === WAITING_TX_ID,
    );
    expect(afterRetry).toHaveLength(3);
  });

  it('does not issue tickets on rejected or pending transactions', async () => {
    await verifyPayment(WAITING_TX_ID, 'admin-1', false, 'Blurry receipt');
    expect(mockTransactions.get(WAITING_TX_ID)?.status).toBe(TransactionStatus.REJECTED);
    const issuedOnReject = Array.from(mockTickets.values()).filter(
      (t) => t.transactionId === WAITING_TX_ID,
    );
    expect(issuedOnReject).toHaveLength(0);

    await expect(verifyPayment(PENDING_TX_ID, 'admin-1', true)).rejects.toThrow(
      /no longer awaiting verification/i,
    );
  });

  it('enforces ticket ownership and blocks non-owner access', async () => {
    const ownerList = await request(app)
      .get('/api/tickets')
      .set('Cookie', `${env.COOKIE_NAME}=${userAToken}`);
    expect(ownerList.status).toBe(200);
    expect(ownerList.body.data.tickets.length).toBeGreaterThanOrEqual(2);
    expect(ownerList.body.data.tickets[0].qrTokenHash).toBeUndefined();

    const ownerDetail = await request(app)
      .get(`/api/tickets/${VALID_TICKET_ID}`)
      .set('Cookie', `${env.COOKIE_NAME}=${userAToken}`);
    expect(ownerDetail.status).toBe(200);
    expect(ownerDetail.body.data.ticket.qrCode).toBe('data:image/png;base64,VALIDQR');

    const otherUserDetail = await request(app)
      .get(`/api/tickets/${VALID_TICKET_ID}`)
      .set('Cookie', `${env.COOKIE_NAME}=${userBToken}`);
    expect(otherUserDetail.status).toBe(403);

    const otherUserQr = await request(app)
      .get(`/api/tickets/${VALID_TICKET_ID}/qr`)
      .set('Cookie', `${env.COOKIE_NAME}=${userBToken}`);
    expect(otherUserQr.status).toBe(403);

    const cancelledQr = await request(app)
      .get(`/api/tickets/${CANCELLED_TICKET_ID}/qr`)
      .set('Cookie', `${env.COOKIE_NAME}=${userAToken}`);
    expect(cancelledQr.status).toBe(409);
  });

  it('restricts admin check-in and admin ticket endpoints to ADMIN role', async () => {
    const userVerify = await request(app)
      .post('/api/admin/tickets/verify')
      .set('Cookie', `${env.COOKIE_NAME}=${userAToken}`)
      .send({ token: VALID_RAW_TOKEN });
    expect(userVerify.status).toBe(403);

    const userList = await request(app)
      .get('/api/admin/tickets')
      .set('Cookie', `${env.COOKIE_NAME}=${userAToken}`);
    expect(userList.status).toBe(403);
  });

  it('verifies valid QR token once, records admin & timestamp, and rejects reuse', async () => {
    const res = await request(app)
      .post('/api/admin/tickets/verify')
      .set('Cookie', `${env.COOKIE_NAME}=${adminToken}`)
      .send({ token: VALID_RAW_TOKEN });

    expect(res.status).toBe(200);
    expect(res.body.data.ticket.status).toBe('USED');
    expect(res.body.data.ticket.checkedInById).toBe('admin-1');
    expect(res.body.data.ticket.checkedInAt).toBeTruthy();

    // Reuse must be rejected
    const reuseRes = await request(app)
      .post('/api/admin/tickets/verify')
      .set('Cookie', `${env.COOKIE_NAME}=${adminToken}`)
      .send({ token: VALID_RAW_TOKEN });
    expect(reuseRes.status).toBe(409);
    expect(reuseRes.body.code).toBe('TICKET_ALREADY_USED');
  });

  it('rejects invalid, cancelled, and unverified transaction QR tokens', async () => {
    const invalidRes = await request(app)
      .post('/api/admin/tickets/verify')
      .set('Cookie', `${env.COOKIE_NAME}=${adminToken}`)
      .send({ token: 'unknown_token_that_does_not_exist_123456' });
    expect(invalidRes.status).toBe(404);
    expect(invalidRes.body.code).toBe('INVALID_TICKET');

    const cancelledRes = await request(app)
      .post('/api/admin/tickets/verify')
      .set('Cookie', `${env.COOKIE_NAME}=${adminToken}`)
      .send({ token: CANCELLED_RAW_TOKEN });
    expect(cancelledRes.status).toBe(409);
    expect(cancelledRes.body.code).toBe('TICKET_CANCELLED');

    const unverifiedRes = await request(app)
      .post('/api/admin/tickets/verify')
      .set('Cookie', `${env.COOKIE_NAME}=${adminToken}`)
      .send({ token: UNVERIFIED_RAW_TOKEN });
    expect(unverifiedRes.status).toBe(400);
    expect(unverifiedRes.body.code).toBe('TRANSACTION_NOT_VERIFIED');
  });

  it('prevents simultaneous double check-in under concurrent requests', async () => {
    const [res1, res2] = await Promise.all([
      request(app)
        .post('/api/admin/tickets/verify')
        .set('Cookie', `${env.COOKIE_NAME}=${adminToken}`)
        .send({ token: VALID_RAW_TOKEN }),
      request(app)
        .post('/api/admin/tickets/verify')
        .set('Cookie', `${env.COOKIE_NAME}=${adminToken}`)
        .send({ token: VALID_RAW_TOKEN }),
    ]);

    const statuses = [res1.status, res2.status].sort();
    expect(statuses).toEqual([200, 409]);
  });

  it('maps Prisma P2034 serialization conflicts to 409 CONCURRENCY_CONFLICT', async () => {
    vi.spyOn(prisma, '$transaction').mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('Write conflict', {
        code: 'P2034',
        clientVersion: '6.19.3',
      }),
    );

    const res = await request(app)
      .post('/api/admin/tickets/verify')
      .set('Cookie', `${env.COOKIE_NAME}=${adminToken}`)
      .send({ token: VALID_RAW_TOKEN });

    expect(res.status).toBe(409);
    expect(res.body.code).toBe('CONCURRENCY_CONFLICT');
  });
});
