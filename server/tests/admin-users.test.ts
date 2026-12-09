import { Role } from '@prisma/client';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app';
import { env } from '../src/config/env';
import { prisma } from '../src/config/prisma';

const ADMIN_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const SECOND_ADMIN_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const USER_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const HISTORY_USER_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const adminCookie = `${env.COOKIE_NAME}=${jwt.sign({ sub: ADMIN_ID, role: Role.ADMIN }, env.JWT_SECRET, { expiresIn: '1h' })}`;
const userCookie = `${env.COOKIE_NAME}=${jwt.sign({ sub: USER_ID, role: Role.USER }, env.JWT_SECRET, { expiresIn: '1h' })}`;

interface MockUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
  createdAt: Date;
  updatedAt: Date;
}

const records = new Map<string, MockUser>();
const dependencies = new Map<string, { transactions: number; verifications: number; checkIns: number }>();
let adminCountOverride: number | null = null;
const safe = (record: MockUser) => ({
  id: record.id,
  name: record.name,
  email: record.email,
  role: record.role,
  createdAt: record.createdAt,
  updatedAt: record.updatedAt,
});

describe('Admin user management API', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    records.clear();
    dependencies.clear();
    adminCountOverride = null;
    const now = new Date('2026-12-09T12:00:00.000Z');
    for (const record of [
      { id: ADMIN_ID, name: 'Admin One', email: 'admin1@example.test', role: Role.ADMIN },
      { id: SECOND_ADMIN_ID, name: 'Admin Two', email: 'admin2@example.test', role: Role.ADMIN },
      { id: USER_ID, name: 'Regular User', email: 'user@example.test', role: Role.USER },
      { id: HISTORY_USER_ID, name: 'History User', email: 'history@example.test', role: Role.USER },
    ]) {
      records.set(record.id, { ...record, passwordHash: 'secret-hash-never-return', createdAt: now, updatedAt: now });
    }
    dependencies.set(HISTORY_USER_ID, { transactions: 1, verifications: 0, checkIns: 0 });

    vi.spyOn(prisma.user, 'findUnique').mockImplementation(((args: {
      where: { id?: string; email?: string };
      select?: { _count?: unknown };
    }) => {
      const found = args.where.id
        ? records.get(args.where.id)
        : Array.from(records.values()).find((row) => row.email === args.where.email);
      if (!found) return Promise.resolve(null);
      if (args.select?._count) {
        const refs = dependencies.get(found.id) ?? { transactions: 0, verifications: 0, checkIns: 0 };
        return Promise.resolve({
          ...safe(found),
          _count: {
            transactions: refs.transactions,
            paymentVerifications: refs.verifications,
            checkedInTickets: refs.checkIns,
          },
        });
      }
      if (args.select && Object.keys(args.select).length === 1 && 'id' in args.select) {
        return Promise.resolve({ id: found.id });
      }
      if (args.select && Object.keys(args.select).length === 2 && 'id' in args.select && 'role' in args.select) {
        return Promise.resolve({ id: found.id, role: found.role });
      }
      return Promise.resolve(safe(found));
    }) as never);

    vi.spyOn(prisma.user, 'findMany').mockImplementation(((args: {
      where?: { OR?: Array<Record<string, { contains: string }>> };
      skip?: number;
      take?: number;
    }) => {
      let list = Array.from(records.values());
      const term = args.where?.OR?.[0]?.name?.contains?.toLowerCase();
      const emailTerm = args.where?.OR?.[1]?.email?.contains?.toLowerCase();
      if (term || emailTerm) {
        const search = term ?? emailTerm ?? '';
        list = list.filter((row) => row.name.toLowerCase().includes(search) || row.email.toLowerCase().includes(search));
      }
      return Promise.resolve(list.slice(args.skip ?? 0, (args.skip ?? 0) + (args.take ?? 10)).map(safe));
    }) as never);
    vi.spyOn(prisma.user, 'count').mockImplementation(((args: { where?: { OR?: unknown } }) => {
      if (!args.where?.OR) return Promise.resolve(records.size);
      return Promise.resolve(Array.from(records.values()).filter((row) => row.name === 'Regular User' || row.email === 'user@example.test').length);
    }) as never);
    vi.spyOn(prisma.user, 'update').mockImplementation(((args: { where: { id: string }; data: Partial<MockUser> }) => {
      const found = records.get(args.where.id)!;
      Object.assign(found, args.data, { updatedAt: new Date() });
      return Promise.resolve(safe(found));
    }) as never);

    const tx = {
      user: {
        findUnique: ({ where: { id } }: { where: { id: string } }) => {
          const found = records.get(id);
          return Promise.resolve(found ? { id: found.id, role: found.role } : null);
        },
        count: ({ where }: { where: { role: Role } }) =>
          Promise.resolve(adminCountOverride ?? Array.from(records.values()).filter((row) => row.role === where.role).length),
        delete: ({ where: { id } }: { where: { id: string } }) => {
          const found = records.get(id)!;
          records.delete(id);
          return Promise.resolve(safe(found));
        },
      },
      transaction: { count: ({ where }: { where: { userId: string } }) => Promise.resolve(dependencies.get(where.userId)?.transactions ?? 0) },
      paymentVerificationLog: { count: ({ where }: { where: { administratorId: string } }) => Promise.resolve(dependencies.get(where.administratorId)?.verifications ?? 0) },
      ticket: { count: ({ where }: { where: { checkedInById: string } }) => Promise.resolve(dependencies.get(where.checkedInById)?.checkIns ?? 0) },
    };
    vi.spyOn(prisma, '$transaction').mockImplementation(((callback: (client: typeof tx) => unknown) =>
      Promise.resolve(callback(tx))) as never);
  });

  it('requires ADMIN access; USER and anonymous callers are denied', async () => {
    expect((await request(app).get('/api/admin/users').set('Cookie', userCookie)).status).toBe(403);
    expect((await request(app).get('/api/admin/users')).status).toBe(401);
  });

  it('lists/searches users and never returns password hashes', async () => {
    const response = await request(app).get('/api/admin/users?search=regular&page=1&limit=10').set('Cookie', adminCookie);
    expect(response.status).toBe(200);
    expect(response.body.data.users).toHaveLength(1);
    expect(response.body.data.users[0]).toMatchObject({ id: USER_ID, email: 'user@example.test' });
    expect(JSON.stringify(response.body)).not.toContain('passwordHash');
    expect(JSON.stringify(response.body)).not.toContain('secret-hash-never-return');
  });

  it('returns a user detail view with history counts and no password hash', async () => {
    const response = await request(app).get(`/api/admin/users/${HISTORY_USER_ID}`).set('Cookie', adminCookie);
    expect(response.status).toBe(200);
    expect(response.body.data.user._count.transactions).toBe(1);
    expect(response.body.data.user.passwordHash).toBeUndefined();
  });

  it('updates permitted profile fields and normalizes email', async () => {
    const response = await request(app).patch(`/api/admin/users/${USER_ID}`).set('Cookie', adminCookie)
      .send({ name: 'Updated User', email: ' UPDATED@Example.test ' });
    expect(response.status).toBe(200);
    expect(response.body.data.user).toMatchObject({ name: 'Updated User', email: 'updated@example.test', role: 'USER' });
    expect(response.body.data.user.passwordHash).toBeUndefined();
  });

  it('rejects invalid input and role assignment', async () => {
    const invalidId = await request(app).get('/api/admin/users/not-a-uuid').set('Cookie', adminCookie);
    expect(invalidId.status).toBe(400);
    const roleChange = await request(app).patch(`/api/admin/users/${USER_ID}`).set('Cookie', adminCookie).send({ role: 'ADMIN' });
    expect(roleChange.status).toBe(400);
    const emptyUpdate = await request(app).patch(`/api/admin/users/${USER_ID}`).set('Cookie', adminCookie).send({});
    expect(emptyUpdate.status).toBe(400);
    const badName = await request(app).patch(`/api/admin/users/${USER_ID}`).set('Cookie', adminCookie).send({ name: 'x' });
    expect(badName.status).toBe(400);
  });

  it('deletes an eligible user, but refuses users with historical records', async () => {
    const eligible = await request(app).delete(`/api/admin/users/${USER_ID}`).set('Cookie', adminCookie);
    expect(eligible.status).toBe(200);
    expect(records.has(USER_ID)).toBe(false);
    const protectedUser = await request(app).delete(`/api/admin/users/${HISTORY_USER_ID}`).set('Cookie', adminCookie);
    expect(protectedUser.status).toBe(409);
    expect(protectedUser.body.code).toBe('USER_HAS_HISTORY');
    expect(records.has(HISTORY_USER_ID)).toBe(true);

    dependencies.set(HISTORY_USER_ID, { transactions: 0, verifications: 1, checkIns: 0 });
    const paymentHistory = await request(app).delete(`/api/admin/users/${HISTORY_USER_ID}`).set('Cookie', adminCookie);
    expect(paymentHistory.body.code).toBe('USER_HAS_HISTORY');
    dependencies.set(HISTORY_USER_ID, { transactions: 0, verifications: 0, checkIns: 1 });
    const checkInHistory = await request(app).delete(`/api/admin/users/${HISTORY_USER_ID}`).set('Cookie', adminCookie);
    expect(checkInHistory.body.code).toBe('USER_HAS_HISTORY');
    expect(records.has(HISTORY_USER_ID)).toBe(true);
  });

  it('prevents self-deletion and deletion of the last administrator', async () => {
    const self = await request(app).delete(`/api/admin/users/${ADMIN_ID}`).set('Cookie', adminCookie);
    expect(self.status).toBe(409);
    expect(self.body.code).toBe('CANNOT_DELETE_SELF');

    adminCountOverride = 1;
    const lastAdmin = await request(app).delete(`/api/admin/users/${SECOND_ADMIN_ID}`).set('Cookie', adminCookie);
    expect(lastAdmin.status).toBe(409);
    expect(lastAdmin.body.code).toBe('LAST_ADMIN');
  });
});
