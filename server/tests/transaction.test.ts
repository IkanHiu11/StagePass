import { EventStatus, Prisma, Role, TransactionStatus } from '@prisma/client';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app';
import { env } from '../src/config/env';
import { prisma } from '../src/config/prisma';

interface MockEvent {
  id: string;
  eventName: string;
  eventDate: Date;
  endDate: Date | null;
  venue: string;
  city: string;
  category: string;
  price: Prisma.Decimal;
  capacity: number;
  availableTickets: number;
  imageUrl: string | null;
  status: EventStatus;
}

interface MockTransaction {
  id: string;
  transactionCode: string;
  userId: string;
  eventId: string;
  quantity: number;
  unitPrice: Prisma.Decimal;
  totalAmount: Prisma.Decimal;
  status: TransactionStatus;
  paymentMethod: string | null;
  paymentProof: string | null;
  paymentProofMime: string | null;
  attendeeName: string | null;
  attendeeEmail: string | null;
  attendeePhone: string | null;
  rejectionReason: string | null;
  bookedAt: Date;
  paymentSubmittedAt: Date | null;
  verifiedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const mockEvents = new Map<string, MockEvent>();
const mockTransactions = new Map<string, MockTransaction>();

const userAToken = jwt.sign({ sub: 'user-a', role: Role.USER }, env.JWT_SECRET, { expiresIn: '1h' });
const userBToken = jwt.sign({ sub: 'user-b', role: Role.USER }, env.JWT_SECRET, { expiresIn: '1h' });
const adminToken = jwt.sign({ sub: 'admin-1', role: Role.ADMIN }, env.JWT_SECRET, {
  expiresIn: '1h',
});

const PUBLISHED_EVENT_ID = '22222222-2222-4222-8222-222222222201';
const DRAFT_EVENT_ID = '22222222-2222-4222-8222-222222222202';
const CANCELLED_EVENT_ID = '22222222-2222-4222-8222-222222222203';
const VERIFIED_TX_ID = '33333333-3333-4333-8333-333333333301';

const MOCK_USERS: Record<string, { id: string; name: string; email: string; role: Role }> = {
  'user-a': { id: 'user-a', name: 'Alice User', email: 'alice@stagepass.io', role: Role.USER },
  'user-b': { id: 'user-b', name: 'Bob User', email: 'bob@stagepass.io', role: Role.USER },
  'admin-1': { id: 'admin-1', name: 'Admin User', email: 'admin@stagepass.io', role: Role.ADMIN },
};

describe('StagePass Phase 4 Booking & Transaction Management API', () => {
  beforeEach(() => {
    mockEvents.clear();
    mockTransactions.clear();

    mockEvents.set(PUBLISHED_EVENT_ID, {
      id: PUBLISHED_EVENT_ID,
      eventName: 'StagePass Live Summit',
      eventDate: new Date('2027-08-15T10:00:00.000Z'),
      endDate: null,
      venue: 'Main Arena',
      city: 'Seattle',
      category: 'Conference',
      price: new Prisma.Decimal('120.00'),
      capacity: 10,
      availableTickets: 5,
      imageUrl: null,
      status: EventStatus.PUBLISHED,
    });

    mockEvents.set(DRAFT_EVENT_ID, {
      id: DRAFT_EVENT_ID,
      eventName: 'Draft Event',
      eventDate: new Date('2027-09-01T10:00:00.000Z'),
      endDate: null,
      venue: 'Studio B',
      city: 'Austin',
      category: 'Music',
      price: new Prisma.Decimal('50.00'),
      capacity: 50,
      availableTickets: 50,
      imageUrl: null,
      status: EventStatus.DRAFT,
    });

    mockEvents.set(CANCELLED_EVENT_ID, {
      id: CANCELLED_EVENT_ID,
      eventName: 'Cancelled Show',
      eventDate: new Date('2027-09-10T10:00:00.000Z'),
      endDate: null,
      venue: 'Theater X',
      city: 'Chicago',
      category: 'Comedy',
      price: new Prisma.Decimal('40.00'),
      capacity: 50,
      availableTickets: 50,
      imageUrl: null,
      status: EventStatus.CANCELLED,
    });

    mockTransactions.set(VERIFIED_TX_ID, {
      id: VERIFIED_TX_ID,
      transactionCode: 'SP-2027-VERIFIED1',
      userId: 'user-a',
      eventId: PUBLISHED_EVENT_ID,
      quantity: 2,
      unitPrice: new Prisma.Decimal('120.00'),
      totalAmount: new Prisma.Decimal('240.00'),
      status: TransactionStatus.VERIFIED,
      paymentMethod: 'BANK_TRANSFER',
      paymentProof: 'proof.png',
      paymentProofMime: 'image/png',
      attendeeName: 'Alice User',
      attendeeEmail: 'alice@stagepass.io',
      attendeePhone: null,
      rejectionReason: null,
      bookedAt: new Date('2027-01-10T10:00:00.000Z'),
      paymentSubmittedAt: new Date('2027-01-10T10:10:00.000Z'),
      verifiedAt: new Date('2027-01-10T11:00:00.000Z'),
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    vi.spyOn(prisma.user, 'findUnique').mockImplementation(((args: { where: { id: string } }) => {
      const found = MOCK_USERS[args.where.id];
      if (!found) return Promise.resolve(null);
      return Promise.resolve({ ...found, createdAt: new Date(), updatedAt: new Date() });
    }) as never);

    const attachRelations = (tx: MockTransaction, include?: { event?: unknown; user?: unknown }) => {
      const result: Record<string, unknown> = { ...tx };
      if (include?.event) {
        result.event = mockEvents.get(tx.eventId) ?? null;
      }
      if (include?.user) {
        result.user = MOCK_USERS[tx.userId] ?? null;
      }
      return result;
    };

    const filterTransactions = (where: {
      userId?: string;
      status?: TransactionStatus;
      eventId?: string;
      OR?: Array<Record<string, unknown>>;
    }) => {
      return Array.from(mockTransactions.values()).filter((tx) => {
        if (where.userId && tx.userId !== where.userId) return false;
        if (where.status && tx.status !== where.status) return false;
        if (where.eventId && tx.eventId !== where.eventId) return false;
        if (where.OR && where.OR.length > 0) {
          const codeClause = where.OR[0] as { transactionCode?: { contains: string } };
          const term = codeClause.transactionCode?.contains?.toLowerCase() ?? '';
          const ev = mockEvents.get(tx.eventId);
          const usr = MOCK_USERS[tx.userId];
          const matches =
            tx.transactionCode.toLowerCase().includes(term) ||
            (ev?.eventName.toLowerCase().includes(term) ?? false) ||
            (usr?.email.toLowerCase().includes(term) ?? false);
          if (!matches) return false;
        }
        return true;
      });
    };

    const txClient = {
      event: {
        findUnique: (args: { where: { id: string } }) =>
          Promise.resolve(mockEvents.get(args.where.id) ?? null),
        updateMany: (args: {
          where: { id: string; status?: EventStatus; availableTickets?: { gte: number } };
          data: { availableTickets: { decrement: number } };
        }) => {
          const ev = mockEvents.get(args.where.id);
          if (!ev) return Promise.resolve({ count: 0 });
          if (args.where.status && ev.status !== args.where.status) {
            return Promise.resolve({ count: 0 });
          }
          const minNeeded = args.where.availableTickets?.gte ?? 0;
          if (ev.availableTickets < minNeeded) {
            return Promise.resolve({ count: 0 });
          }
          ev.availableTickets -= args.data.availableTickets.decrement;
          return Promise.resolve({ count: 1 });
        },
        update: (args: {
          where: { id: string };
          data: { availableTickets: { increment: number } };
        }) => {
          const ev = mockEvents.get(args.where.id);
          if (!ev) return Promise.reject(new Error('Event not found'));
          ev.availableTickets += args.data.availableTickets.increment;
          return Promise.resolve(ev);
        },
      },
      transaction: {
        create: (args: {
          data: Omit<MockTransaction, 'id' | 'createdAt' | 'updatedAt' | 'paymentMethod' | 'paymentProof' | 'paymentProofMime' | 'rejectionReason' | 'paymentSubmittedAt' | 'verifiedAt'>;
          include?: { event?: unknown };
        }) => {
          const now = new Date();
          const id = `33333333-3333-4333-8333-${String(mockTransactions.size + 10).padStart(12, '0')}`;
          const record: MockTransaction = {
            ...args.data,
            id,
            paymentMethod: null,
            paymentProof: null,
            paymentProofMime: null,
            rejectionReason: null,
            paymentSubmittedAt: null,
            verifiedAt: null,
            createdAt: now,
            updatedAt: now,
          };
          mockTransactions.set(id, record);
          return Promise.resolve(attachRelations(record, args.include));
        },
        findUnique: (args: { where: { id: string }; include?: { event?: unknown; user?: unknown } }) => {
          const found = mockTransactions.get(args.where.id);
          return Promise.resolve(found ? attachRelations(found, args.include) : null);
        },
        updateMany: (args: {
          where: { id: string; userId?: string; status?: { in: TransactionStatus[] } };
          data: { status: TransactionStatus };
        }) => {
          const found = mockTransactions.get(args.where.id);
          if (!found) return Promise.resolve({ count: 0 });
          if (args.where.userId && found.userId !== args.where.userId) {
            return Promise.resolve({ count: 0 });
          }
          if (args.where.status?.in && !args.where.status.in.includes(found.status)) {
            return Promise.resolve({ count: 0 });
          }
          found.status = args.data.status;
          found.updatedAt = new Date();
          return Promise.resolve({ count: 1 });
        },
      },
    };

    vi.spyOn(prisma, '$transaction').mockImplementation(((cb: (tx: typeof txClient) => unknown) => {
      return Promise.resolve(cb(txClient));
    }) as never);

    vi.spyOn(prisma.transaction, 'findFirst').mockImplementation(((args: {
      where: { id?: string; userId?: string };
      include?: { event?: unknown };
    }) => {
      const found = args.where.id ? mockTransactions.get(args.where.id) : undefined;
      if (!found || (args.where.userId && found.userId !== args.where.userId)) {
        return Promise.resolve(null);
      }
      return Promise.resolve(attachRelations(found, args.include));
    }) as never);

    vi.spyOn(prisma.transaction, 'findUnique').mockImplementation(((args: {
      where: { id: string };
      include?: { event?: unknown; user?: unknown };
    }) => {
      const found = mockTransactions.get(args.where.id);
      return Promise.resolve(found ? attachRelations(found, args.include) : null);
    }) as never);

    vi.spyOn(prisma.transaction, 'findMany').mockImplementation(((args: {
      where?: Parameters<typeof filterTransactions>[0];
      skip?: number;
      take?: number;
      include?: { event?: unknown; user?: unknown };
    }) => {
      const filtered = filterTransactions(args.where ?? {});
      const sliced = filtered.slice(args.skip ?? 0, (args.skip ?? 0) + (args.take ?? 50));
      return Promise.resolve(sliced.map((t) => attachRelations(t, args.include)));
    }) as never);

    vi.spyOn(prisma.transaction, 'count').mockImplementation(((args: {
      where?: Parameters<typeof filterTransactions>[0];
    }) => {
      return Promise.resolve(filterTransactions(args.where ?? {}).length);
    }) as never);
  });

  it('creates a booking, calculates total on backend, ignores client price, and reduces inventory', async () => {
    const res = await request(app)
      .post('/api/transactions')
      .set('Cookie', `${env.COOKIE_NAME}=${userAToken}`)
      .send({
        eventId: PUBLISHED_EVENT_ID,
        quantity: 2,
        attendeeName: 'Alice User',
        attendeeEmail: 'alice@stagepass.io',
        price: 1,
        unitPrice: 1,
        totalAmount: 2,
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    const tx = res.body.data.transaction;
    expect(tx.transactionCode).toMatch(/^SP-\d{4}-[A-F0-9]{8}$/);
    expect(tx.status).toBe('PENDING_PAYMENT');
    expect(Number(tx.unitPrice)).toBe(120);
    expect(Number(tx.totalAmount)).toBe(240);
    expect(mockEvents.get(PUBLISHED_EVENT_ID)?.availableTickets).toBe(3);
  });

  it('rejects unauthenticated booking and invalid quantities', async () => {
    const unauth = await request(app).post('/api/transactions').send({
      eventId: PUBLISHED_EVENT_ID,
      quantity: 1,
      attendeeName: 'Anon',
      attendeeEmail: 'anon@stagepass.io',
    });
    expect(unauth.status).toBe(401);

    const invalidQty = await request(app)
      .post('/api/transactions')
      .set('Cookie', `${env.COOKIE_NAME}=${userAToken}`)
      .send({
        eventId: PUBLISHED_EVENT_ID,
        quantity: 0,
        attendeeName: 'Alice',
        attendeeEmail: 'alice@stagepass.io',
      });
    expect(invalidQty.status).toBe(400);
    expect(invalidQty.body.code).toBe('VALIDATION_ERROR');
  });

  it('rejects booking for insufficient inventory, unpublished events, and cancelled events', async () => {
    const insufficient = await request(app)
      .post('/api/transactions')
      .set('Cookie', `${env.COOKIE_NAME}=${userAToken}`)
      .send({
        eventId: PUBLISHED_EVENT_ID,
        quantity: 6,
        attendeeName: 'Alice',
        attendeeEmail: 'alice@stagepass.io',
      });
    expect(insufficient.status).toBe(409);
    expect(insufficient.body.code).toBe('INSUFFICIENT_TICKETS');

    const draft = await request(app)
      .post('/api/transactions')
      .set('Cookie', `${env.COOKIE_NAME}=${userAToken}`)
      .send({
        eventId: DRAFT_EVENT_ID,
        quantity: 1,
        attendeeName: 'Alice',
        attendeeEmail: 'alice@stagepass.io',
      });
    expect(draft.status).toBe(400);
    expect(draft.body.code).toBe('EVENT_NOT_BOOKABLE');

    const cancelled = await request(app)
      .post('/api/transactions')
      .set('Cookie', `${env.COOKIE_NAME}=${userAToken}`)
      .send({
        eventId: CANCELLED_EVENT_ID,
        quantity: 1,
        attendeeName: 'Alice',
        attendeeEmail: 'alice@stagepass.io',
      });
    expect(cancelled.status).toBe(400);
    expect(cancelled.body.code).toBe('EVENT_NOT_BOOKABLE');
  });

  it('prevents overselling on concurrent booking requests and generates unique codes', async () => {
    const [res1, res2] = await Promise.all([
      request(app)
        .post('/api/transactions')
        .set('Cookie', `${env.COOKIE_NAME}=${userAToken}`)
        .send({
          eventId: PUBLISHED_EVENT_ID,
          quantity: 3,
          attendeeName: 'Alice',
          attendeeEmail: 'alice@stagepass.io',
        }),
      request(app)
        .post('/api/transactions')
        .set('Cookie', `${env.COOKIE_NAME}=${userBToken}`)
        .send({
          eventId: PUBLISHED_EVENT_ID,
          quantity: 3,
          attendeeName: 'Bob',
          attendeeEmail: 'bob@stagepass.io',
        }),
    ]);

    const statuses = [res1.status, res2.status].sort();
    expect(statuses).toEqual([201, 409]);
    expect(mockEvents.get(PUBLISHED_EVENT_ID)?.availableTickets).toBe(2);
  });

  it('supports idempotency key to prevent duplicate submissions', async () => {
    const key = 'idem-key-12345';
    const first = await request(app)
      .post('/api/transactions')
      .set('Cookie', `${env.COOKIE_NAME}=${userAToken}`)
      .set('Idempotency-Key', key)
      .send({
        eventId: PUBLISHED_EVENT_ID,
        quantity: 2,
        attendeeName: 'Alice',
        attendeeEmail: 'alice@stagepass.io',
      });

    const second = await request(app)
      .post('/api/transactions')
      .set('Cookie', `${env.COOKIE_NAME}=${userAToken}`)
      .set('Idempotency-Key', key)
      .send({
        eventId: PUBLISHED_EVENT_ID,
        quantity: 2,
        attendeeName: 'Alice',
        attendeeEmail: 'alice@stagepass.io',
      });

    expect(first.status).toBe(201);
    expect(second.status).toBe(200);
    expect(second.body.data.transaction.id).toBe(first.body.data.transaction.id);
    expect(mockEvents.get(PUBLISHED_EVENT_ID)?.availableTickets).toBe(3);
  });

  it('cancels eligible booking once, restores inventory, and blocks cancelling verified or duplicate', async () => {
    const booking = await request(app)
      .post('/api/transactions')
      .set('Cookie', `${env.COOKIE_NAME}=${userAToken}`)
      .send({
        eventId: PUBLISHED_EVENT_ID,
        quantity: 2,
        attendeeName: 'Alice',
        attendeeEmail: 'alice@stagepass.io',
      });
    const txId = booking.body.data.transaction.id as string;
    expect(mockEvents.get(PUBLISHED_EVENT_ID)?.availableTickets).toBe(3);

    const cancelRes = await request(app)
      .patch(`/api/transactions/${txId}/cancel`)
      .set('Cookie', `${env.COOKIE_NAME}=${userAToken}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.transaction.status).toBe('CANCELLED');
    expect(mockEvents.get(PUBLISHED_EVENT_ID)?.availableTickets).toBe(5);

    const duplicateCancel = await request(app)
      .patch(`/api/transactions/${txId}/cancel`)
      .set('Cookie', `${env.COOKIE_NAME}=${userAToken}`);
    expect(duplicateCancel.status).toBe(409);
    expect(duplicateCancel.body.code).toBe('ALREADY_CANCELLED');
    expect(mockEvents.get(PUBLISHED_EVENT_ID)?.availableTickets).toBe(5);

    const verifiedCancel = await request(app)
      .patch(`/api/transactions/${VERIFIED_TX_ID}/cancel`)
      .set('Cookie', `${env.COOKIE_NAME}=${userAToken}`);
    expect(verifiedCancel.status).toBe(400);
    expect(verifiedCancel.body.code).toBe('CANNOT_CANCEL_VERIFIED');
  });

  it('enforces transaction ownership and admin authorization', async () => {
    const ownerView = await request(app)
      .get(`/api/transactions/${VERIFIED_TX_ID}`)
      .set('Cookie', `${env.COOKIE_NAME}=${userAToken}`);
    expect(ownerView.status).toBe(200);

    const otherUserView = await request(app)
      .get(`/api/transactions/${VERIFIED_TX_ID}`)
      .set('Cookie', `${env.COOKIE_NAME}=${userBToken}`);
    expect(otherUserView.status).toBe(403);

    const otherUserCancel = await request(app)
      .patch(`/api/transactions/${VERIFIED_TX_ID}/cancel`)
      .set('Cookie', `${env.COOKIE_NAME}=${userBToken}`);
    expect(otherUserCancel.status).toBe(403);

    const historyRes = await request(app)
      .get('/api/transactions')
      .set('Cookie', `${env.COOKIE_NAME}=${userAToken}`);
    expect(historyRes.status).toBe(200);
    expect(historyRes.body.data.transactions).toHaveLength(1);

    const userAdminRes = await request(app)
      .get('/api/admin/transactions')
      .set('Cookie', `${env.COOKIE_NAME}=${userAToken}`);
    expect(userAdminRes.status).toBe(403);

    const adminListRes = await request(app)
      .get('/api/admin/transactions')
      .set('Cookie', `${env.COOKIE_NAME}=${adminToken}`);
    expect(adminListRes.status).toBe(200);
    expect(adminListRes.body.data.transactions).toHaveLength(1);

    const adminDetailRes = await request(app)
      .get(`/api/admin/transactions/${VERIFIED_TX_ID}`)
      .set('Cookie', `${env.COOKIE_NAME}=${adminToken}`);
    expect(adminDetailRes.status).toBe(200);
    expect(adminDetailRes.body.data.transaction.user.email).toBe('alice@stagepass.io');
  });
});
