import { EventStatus, Prisma, Role } from '@prisma/client';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app';
import { env } from '../src/config/env';
import { prisma } from '../src/config/prisma';

interface MockEventRecord {
  id: string;
  eventName: string;
  description: string;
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
  createdAt: Date;
  updatedAt: Date;
  transactionCount: number;
  committedTickets: number;
}

const mockEvents = new Map<string, MockEventRecord>();

const adminToken = jwt.sign({ sub: 'admin-1', role: Role.ADMIN }, env.JWT_SECRET, {
  expiresIn: '1h',
});
const userToken = jwt.sign({ sub: 'user-1', role: Role.USER }, env.JWT_SECRET, {
  expiresIn: '1h',
});

function toPrismaEvent(record: MockEventRecord) {
  const { transactionCount: _tc, committedTickets: _ct, ...eventFields } = record;
  return eventFields;
}

function seedMockEvents() {
  const now = new Date();
  mockEvents.set('11111111-1111-4111-8111-111111111101', {
    id: '11111111-1111-4111-8111-111111111101',
    eventName: 'StagePass Tech Summit',
    description: 'Annual software and live event engineering conference.',
    eventDate: new Date('2027-04-10T09:00:00.000Z'),
    endDate: new Date('2027-04-10T17:00:00.000Z'),
    venue: 'Convention Center',
    city: 'Seattle',
    category: 'Technology',
    price: new Prisma.Decimal('150.00'),
    capacity: 100,
    availableTickets: 90,
    imageUrl: null,
    status: EventStatus.PUBLISHED,
    createdAt: now,
    updatedAt: now,
    transactionCount: 2,
    committedTickets: 10,
  });

  mockEvents.set('11111111-1111-4111-8111-111111111102', {
    id: '11111111-1111-4111-8111-111111111102',
    eventName: 'Neon Jazz Night',
    description: 'Evening jazz quartet showcase downtown.',
    eventDate: new Date('2027-05-12T20:00:00.000Z'),
    endDate: null,
    venue: 'Blue Note Hall',
    city: 'Austin',
    category: 'Music',
    price: new Prisma.Decimal('45.00'),
    capacity: 200,
    availableTickets: 200,
    imageUrl: null,
    status: EventStatus.PUBLISHED,
    createdAt: now,
    updatedAt: now,
    transactionCount: 0,
    committedTickets: 0,
  });

  mockEvents.set('11111111-1111-4111-8111-111111111103', {
    id: '11111111-1111-4111-8111-111111111103',
    eventName: 'Private Draft Gala',
    description: 'Unpublished draft gala event for testing visibility.',
    eventDate: new Date('2027-06-01T18:00:00.000Z'),
    endDate: null,
    venue: 'Grand Ballroom',
    city: 'Chicago',
    category: 'Arts & Theater',
    price: new Prisma.Decimal('95.00'),
    capacity: 80,
    availableTickets: 80,
    imageUrl: null,
    status: EventStatus.DRAFT,
    createdAt: now,
    updatedAt: now,
    transactionCount: 0,
    committedTickets: 0,
  });
}

describe('StagePass Phase 3 Events API', () => {
  beforeEach(() => {
    mockEvents.clear();
    seedMockEvents();

    vi.spyOn(prisma.user, 'findUnique').mockImplementation(((args: { where: { id: string } }) => {
      if (args.where.id === 'admin-1') {
        return Promise.resolve({
          id: 'admin-1',
          name: 'Admin User',
          email: 'admin@stagepass.io',
          role: Role.ADMIN,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      }
      if (args.where.id === 'user-1') {
        return Promise.resolve({
          id: 'user-1',
          name: 'Regular User',
          email: 'user@stagepass.io',
          role: Role.USER,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      }
      return Promise.resolve(null);
    }) as never);

    const filterEvents = (where: {
      status?: EventStatus;
      category?: { equals: string };
      city?: { contains: string };
      eventDate?: { gte?: Date; lte?: Date };
      OR?: Array<Record<string, { contains: string }>>;
    }) => {
      return Array.from(mockEvents.values()).filter((ev) => {
        if (where.status && ev.status !== where.status) return false;
        if (
          where.category &&
          ev.category.toLowerCase() !== where.category.equals.toLowerCase()
        ) {
          return false;
        }
        if (where.city && !ev.city.toLowerCase().includes(where.city.contains.toLowerCase())) {
          return false;
        }
        if (where.eventDate?.gte && ev.eventDate < where.eventDate.gte) return false;
        if (where.eventDate?.lte && ev.eventDate > where.eventDate.lte) return false;
        if (where.OR && where.OR.length > 0) {
          const term = Object.values(where.OR[0])[0].contains.toLowerCase();
          const matches =
            ev.eventName.toLowerCase().includes(term) ||
            ev.description.toLowerCase().includes(term) ||
            ev.venue.toLowerCase().includes(term);
          if (!matches) return false;
        }
        return true;
      });
    };

    const txClient = {
      event: {
        findUnique: (args: { where: { id: string }; include?: { _count?: unknown } }) => {
          const found = mockEvents.get(args.where.id);
          if (!found) return Promise.resolve(null);
          const base = toPrismaEvent(found);
          if (args.include?._count) {
            return Promise.resolve({ ...base, _count: { transactions: found.transactionCount } });
          }
          return Promise.resolve(base);
        },
        update: (args: { where: { id: string }; data: Partial<MockEventRecord> }) => {
          const found = mockEvents.get(args.where.id);
          if (!found) return Promise.reject(new Error('Not found'));
          Object.assign(found, args.data, { updatedAt: new Date() });
          return Promise.resolve(toPrismaEvent(found));
        },
        delete: (args: { where: { id: string } }) => {
          const found = mockEvents.get(args.where.id);
          if (!found) return Promise.reject(new Error('Not found'));
          mockEvents.delete(args.where.id);
          return Promise.resolve(toPrismaEvent(found));
        },
      },
      transaction: {
        aggregate: (args: { where: { eventId: string } }) => {
          const found = mockEvents.get(args.where.eventId);
          return Promise.resolve({
            _sum: { quantity: found?.committedTickets ?? 0 },
          });
        },
      },
    };

    vi.spyOn(prisma, '$transaction').mockImplementation(((cb: (tx: typeof txClient) => unknown) => {
      return Promise.resolve(cb(txClient));
    }) as never);

    vi.spyOn(prisma.event, 'findMany').mockImplementation(((args: {
      where?: Parameters<typeof filterEvents>[0];
      skip?: number;
      take?: number;
    }) => {
      const filtered = filterEvents(args.where ?? {});
      const sliced = filtered.slice(args.skip ?? 0, (args.skip ?? 0) + (args.take ?? 50));
      return Promise.resolve(sliced.map(toPrismaEvent));
    }) as never);

    vi.spyOn(prisma.event, 'count').mockImplementation(((args: {
      where?: Parameters<typeof filterEvents>[0];
    }) => {
      return Promise.resolve(filterEvents(args.where ?? {}).length);
    }) as never);

    vi.spyOn(prisma.event, 'findUnique').mockImplementation(((args: { where: { id: string } }) => {
      const found = mockEvents.get(args.where.id);
      return Promise.resolve(found ? toPrismaEvent(found) : null);
    }) as never);

    vi.spyOn(prisma.event, 'create').mockImplementation(((args: {
      data: Omit<MockEventRecord, 'id' | 'createdAt' | 'updatedAt' | 'transactionCount' | 'committedTickets'>;
    }) => {
      const now = new Date();
      const id = `11111111-1111-4111-8111-${String(mockEvents.size + 10).padStart(12, '0')}`;
      const record: MockEventRecord = {
        ...args.data,
        id,
        createdAt: now,
        updatedAt: now,
        transactionCount: 0,
        committedTickets: 0,
      };
      mockEvents.set(id, record);
      return Promise.resolve(toPrismaEvent(record));
    }) as never);
  });

  it('allows ADMIN to create an event successfully', async () => {
    const response = await request(app)
      .post('/api/events')
      .set('Cookie', `${env.COOKIE_NAME}=${adminToken}`)
      .send({
        eventName: 'Summer Indie Fest',
        description: 'Three-stage outdoor indie music festival.',
        eventDate: '2027-07-15T18:00:00.000Z',
        venue: 'Waterfront Park',
        city: 'Portland',
        category: 'Music',
        price: 75,
        capacity: 300,
        status: 'PUBLISHED',
      });

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.data.event).toMatchObject({
      eventName: 'Summer Indie Fest',
      city: 'Portland',
      capacity: 300,
      availableTickets: 300,
      status: 'PUBLISHED',
    });
  });

  it('rejects invalid event data, negative prices, and invalid capacity', async () => {
    const invalidRes = await request(app)
      .post('/api/events')
      .set('Cookie', `${env.COOKIE_NAME}=${adminToken}`)
      .send({
        eventName: 'Ab',
        description: 'Short',
        eventDate: 'not-a-date',
        venue: 'X',
        city: 'Y',
        category: 'Z',
        price: -10,
        capacity: 0,
      });

    expect(invalidRes.status).toBe(400);
    expect(invalidRes.body.code).toBe('VALIDATION_ERROR');
    expect(invalidRes.body.details.price).toBeDefined();
    expect(invalidRes.body.details.capacity).toBeDefined();
  });

  it('rejects unauthorized event creation, updates, and deletion', async () => {
    const unauthCreate = await request(app).post('/api/events').send({ eventName: 'No Auth' });
    expect(unauthCreate.status).toBe(401);

    const userCreate = await request(app)
      .post('/api/events')
      .set('Cookie', `${env.COOKIE_NAME}=${userToken}`)
      .send({
        eventName: 'User Attempt',
        description: 'Should be forbidden for regular users.',
        eventDate: '2027-07-15T18:00:00.000Z',
        venue: 'Hall A',
        city: 'Seattle',
        category: 'Music',
        price: 20,
        capacity: 50,
      });
    expect(userCreate.status).toBe(403);

    const userUpdate = await request(app)
      .put('/api/events/11111111-1111-4111-8111-111111111101')
      .set('Cookie', `${env.COOKIE_NAME}=${userToken}`)
      .send({ eventName: 'Updated Name' });
    expect(userUpdate.status).toBe(403);

    const userDelete = await request(app)
      .delete('/api/events/11111111-1111-4111-8111-111111111102')
      .set('Cookie', `${env.COOKIE_NAME}=${userToken}`);
    expect(userDelete.status).toBe(403);
  });

  it('retrieves only PUBLISHED events and details for public users, hiding DRAFT events', async () => {
    const listRes = await request(app).get('/api/events');
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.events).toHaveLength(2);

    const publishedDetail = await request(app).get(
      '/api/events/11111111-1111-4111-8111-111111111101',
    );
    expect(publishedDetail.status).toBe(200);
    expect(publishedDetail.body.data.event.eventName).toBe('StagePass Tech Summit');

    const draftDetailPublic = await request(app).get(
      '/api/events/11111111-1111-4111-8111-111111111103',
    );
    expect(draftDetailPublic.status).toBe(404);

    const draftDetailAdmin = await request(app)
      .get('/api/events/11111111-1111-4111-8111-111111111103')
      .set('Cookie', `${env.COOKIE_NAME}=${adminToken}`);
    expect(draftDetailAdmin.status).toBe(200);
  });

  it('supports search, category/city filters, and pagination', async () => {
    const searchRes = await request(app).get('/api/events?search=Jazz&city=Austin&category=Music');
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.events).toHaveLength(1);
    expect(searchRes.body.data.events[0].eventName).toBe('Neon Jazz Night');

    const pageRes = await request(app).get('/api/events?page=2&limit=1');
    expect(pageRes.status).toBe(200);
    expect(pageRes.body.data.events).toHaveLength(1);
    expect(pageRes.body.meta).toEqual({
      page: 2,
      limit: 1,
      total: 2,
      totalPages: 2,
    });
  });

  it('prevents unsafe deletion of events with existing transactions and allows safe deletion', async () => {
    const unsafeDelete = await request(app)
      .delete('/api/events/11111111-1111-4111-8111-111111111101')
      .set('Cookie', `${env.COOKIE_NAME}=${adminToken}`);

    expect(unsafeDelete.status).toBe(409);
    expect(unsafeDelete.body.code).toBe('EVENT_HAS_TRANSACTIONS');

    const safeDelete = await request(app)
      .delete('/api/events/11111111-1111-4111-8111-111111111102')
      .set('Cookie', `${env.COOKIE_NAME}=${adminToken}`);

    expect(safeDelete.status).toBe(200);
    expect(safeDelete.body.data.deleted).toBe(true);
  });

  it('prevents reducing capacity below committed ticket quantities and recalculates availability', async () => {
    const tooLow = await request(app)
      .put('/api/events/11111111-1111-4111-8111-111111111101')
      .set('Cookie', `${env.COOKIE_NAME}=${adminToken}`)
      .send({ capacity: 5 });

    expect(tooLow.status).toBe(400);
    expect(tooLow.body.code).toBe('CAPACITY_BELOW_COMMITTED');

    const validUpdate = await request(app)
      .put('/api/events/11111111-1111-4111-8111-111111111101')
      .set('Cookie', `${env.COOKIE_NAME}=${adminToken}`)
      .send({ capacity: 120 });

    expect(validUpdate.status).toBe(200);
    expect(validUpdate.body.data.event.capacity).toBe(120);
    expect(validUpdate.body.data.event.availableTickets).toBe(110);
  });

  it('enforces valid status transitions on PATCH /api/events/:id/status', async () => {
    const completeRes = await request(app)
      .patch('/api/events/11111111-1111-4111-8111-111111111101/status')
      .set('Cookie', `${env.COOKIE_NAME}=${adminToken}`)
      .send({ status: 'COMPLETED' });
    expect(completeRes.status).toBe(200);

    const invalidTransition = await request(app)
      .patch('/api/events/11111111-1111-4111-8111-111111111101/status')
      .set('Cookie', `${env.COOKIE_NAME}=${adminToken}`)
      .send({ status: 'PUBLISHED' });
    expect(invalidTransition.status).toBe(400);
    expect(invalidTransition.body.code).toBe('INVALID_STATUS_TRANSITION');
  });
});
