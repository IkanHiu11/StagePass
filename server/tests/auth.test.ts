import { Role } from '@prisma/client';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app';
import { env } from '../src/config/env';
import { prisma } from '../src/config/prisma';

interface MockUserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
  createdAt: Date;
  updatedAt: Date;
}

const mockUsers = new Map<string, MockUserRecord>();

function stripHash(user: MockUserRecord) {
  const { passwordHash: _passwordHash, ...safe } = user;
  return safe;
}

describe('StagePass Phase 2 Authentication & Authorization API', () => {
  beforeEach(() => {
    mockUsers.clear();

    vi.spyOn(prisma.user, 'findUnique').mockImplementation(((args: {
      where: { email?: string; id?: string };
      select?: Record<string, boolean>;
    }) => {
      let found: MockUserRecord | undefined;
      if (args.where.email) {
        found = Array.from(mockUsers.values()).find((u) => u.email === args.where.email);
      } else if (args.where.id) {
        found = mockUsers.get(args.where.id);
      }

      if (!found) {
        return Promise.resolve(null);
      }

      if (args.select?.passwordHash) {
        return Promise.resolve(found);
      }
      if (args.select && !args.select.email) {
        return Promise.resolve({ id: found.id });
      }
      return Promise.resolve(stripHash(found));
    }) as never);

    vi.spyOn(prisma.user, 'create').mockImplementation(((args: {
      data: { name: string; email: string; passwordHash: string; role: Role };
    }) => {
      const now = new Date();
      const record: MockUserRecord = {
        id: `00000000-0000-4000-8000-${String(mockUsers.size + 1).padStart(12, '0')}`,
        name: args.data.name,
        email: args.data.email,
        passwordHash: args.data.passwordHash,
        role: args.data.role,
        createdAt: now,
        updatedAt: now,
      };
      mockUsers.set(record.id, record);
      return Promise.resolve(stripHash(record));
    }) as never);
  });

  it('registers a new USER, ignores supplied ADMIN role, hashes password, and sets HTTP-only cookie', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'Alex Morgan',
      email: 'Alex@StagePass.io',
      password: 'Password123!',
      role: 'ADMIN',
    });

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.data.user).toMatchObject({
      name: 'Alex Morgan',
      email: 'alex@stagepass.io',
      role: 'USER',
    });
    expect(response.body.data.user.passwordHash).toBeUndefined();

    const setCookieHeader = response.headers['set-cookie']?.[0];
    expect(setCookieHeader).toContain(`${env.COOKIE_NAME}=`);
    expect(setCookieHeader).toContain('HttpOnly');
    expect(setCookieHeader).toContain('SameSite=Lax');

    const stored = Array.from(mockUsers.values())[0];
    expect(stored.role).toBe('USER');
    expect(stored.passwordHash).not.toBe('Password123!');
    expect(await bcrypt.compare('Password123!', stored.passwordHash)).toBe(true);
  });

  it('rejects duplicate email registration with 409', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Alex Morgan',
      email: 'alex@stagepass.io',
      password: 'Password123!',
    });

    const duplicate = await request(app).post('/api/auth/register').send({
      name: 'Alex Two',
      email: 'ALEX@stagepass.io',
      password: 'Password123!',
    });

    expect(duplicate.status).toBe(409);
    expect(duplicate.body).toMatchObject({
      success: false,
      code: 'EMAIL_EXISTS',
    });
  });

  it('rejects invalid registration data with 400 validation error', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'A',
      email: 'not-an-email',
      password: 'short',
    });

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      success: false,
      code: 'VALIDATION_ERROR',
    });
  });

  it('logs in an existing user with valid credentials and sets auth cookie', async () => {
    const passwordHash = await bcrypt.hash('StrongPass123!', 10);
    mockUsers.set('user-1', {
      id: 'user-1',
      name: 'Maya Chen',
      email: 'maya@stagepass.io',
      passwordHash,
      role: Role.USER,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const response = await request(app).post('/api/auth/login').send({
      email: 'maya@stagepass.io',
      password: 'StrongPass123!',
    });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.user).toMatchObject({
      id: 'user-1',
      email: 'maya@stagepass.io',
      role: 'USER',
    });
    expect(response.body.data.user.passwordHash).toBeUndefined();
    expect(response.headers['set-cookie']?.[0]).toContain(`${env.COOKIE_NAME}=`);
  });

  it('rejects login with incorrect password', async () => {
    const passwordHash = await bcrypt.hash('StrongPass123!', 10);
    mockUsers.set('user-1', {
      id: 'user-1',
      name: 'Maya Chen',
      email: 'maya@stagepass.io',
      passwordHash,
      role: Role.USER,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const response = await request(app).post('/api/auth/login').send({
      email: 'maya@stagepass.io',
      password: 'WrongPassword!',
    });

    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({
      success: false,
      code: 'INVALID_CREDENTIALS',
    });
  });

  it('rejects login for nonexistent account', async () => {
    const response = await request(app).post('/api/auth/login').send({
      email: 'nobody@stagepass.io',
      password: 'Password123!',
    });

    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({
      success: false,
      code: 'INVALID_CREDENTIALS',
    });
  });

  it('logs out and clears the authentication cookie', async () => {
    const response = await request(app).post('/api/auth/logout');

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({ loggedOut: true });
    const setCookieHeader = response.headers['set-cookie']?.[0] ?? '';
    expect(setCookieHeader).toContain(`${env.COOKIE_NAME}=;`);
  });

  it('retrieves authenticated session from GET /api/auth/me', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/register').send({
      name: 'Session User',
      email: 'session@stagepass.io',
      password: 'Password123!',
    });

    const meResponse = await agent.get('/api/auth/me');

    expect(meResponse.status).toBe(200);
    expect(meResponse.body.data.user).toMatchObject({
      name: 'Session User',
      email: 'session@stagepass.io',
      role: 'USER',
    });
    expect(meResponse.body.data.user.passwordHash).toBeUndefined();
  });

  it('rejects unauthenticated GET /api/auth/me with 401', async () => {
    const response = await request(app).get('/api/auth/me');

    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({
      success: false,
      code: 'UNAUTHORIZED',
    });
  });

  it('rejects expired or invalid JWT cookies with 401', async () => {
    const expiredToken = jwt.sign({ sub: 'user-1', role: Role.USER }, env.JWT_SECRET, {
      expiresIn: '-10s',
    });

    const expiredRes = await request(app)
      .get('/api/auth/me')
      .set('Cookie', `${env.COOKIE_NAME}=${expiredToken}`);

    expect(expiredRes.status).toBe(401);
    expect(expiredRes.body.code).toBe('INVALID_TOKEN');

    const tamperedRes = await request(app)
      .get('/api/auth/me')
      .set('Cookie', `${env.COOKIE_NAME}=invalid.jwt.token`);

    expect(tamperedRes.status).toBe(401);
    expect(tamperedRes.body.code).toBe('INVALID_TOKEN');
  });

  it('forbids USER from accessing ADMIN endpoints (403) and allows ADMIN (200)', async () => {
    const userToken = jwt.sign({ sub: 'user-1', role: Role.USER }, env.JWT_SECRET, {
      expiresIn: '1h',
    });
    const adminToken = jwt.sign({ sub: 'admin-1', role: Role.ADMIN }, env.JWT_SECRET, {
      expiresIn: '1h',
    });

    mockUsers.set('user-1', {
      id: 'user-1',
      name: 'Regular User',
      email: 'user@stagepass.io',
      passwordHash: 'hashed',
      role: Role.USER,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    mockUsers.set('admin-1', {
      id: 'admin-1',
      name: 'Admin User',
      email: 'admin@stagepass.io',
      passwordHash: 'hashed',
      role: Role.ADMIN,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const userRes = await request(app)
      .get('/api/admin/status')
      .set('Cookie', `${env.COOKIE_NAME}=${userToken}`);

    expect(userRes.status).toBe(403);
    expect(userRes.body.code).toBe('FORBIDDEN');

    const adminRes = await request(app)
      .get('/api/admin/status')
      .set('Cookie', `${env.COOKIE_NAME}=${adminToken}`);

    expect(adminRes.status).toBe(200);
    expect(adminRes.body.data).toMatchObject({
      authorized: true,
      role: 'ADMIN',
      userId: 'admin-1',
    });
  });

  it('rejects cross-origin state-changing requests via CSRF origin check', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .set('Origin', 'https://evil-site.example')
      .send({
        email: 'maya@stagepass.io',
        password: 'StrongPass123!',
      });

    expect(response.status).toBe(403);
    expect(response.body.code).toBe('CSRF_ORIGIN_MISMATCH');
  });
});
