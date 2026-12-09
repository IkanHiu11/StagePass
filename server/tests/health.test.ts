import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import * as prismaConfig from '../src/config/prisma';
import { app } from '../src/app';

describe('StagePass API Health & Error Handling', () => {
  it('GET /api/health returns 200 with connected database status when probe succeeds', async () => {
    const spy = vi.spyOn(prismaConfig, 'checkDatabaseConnection').mockResolvedValueOnce('connected');

    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe('StagePass API is healthy');
    expect(response.body.data).toMatchObject({
      status: 'ok',
      service: 'stagepass-api',
      version: '1.0.0',
      database: 'connected',
    });
    expect(typeof response.body.data.uptimeSeconds).toBe('number');
    expect(typeof response.body.data.timestamp).toBe('string');
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('GET /api/health degrades gracefully with disconnected database status when probe fails', async () => {
    const spy = vi
      .spyOn(prismaConfig, 'checkDatabaseConnection')
      .mockResolvedValueOnce('disconnected');

    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.database).toBe('disconnected');
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('GET /api/does-not-exist returns 404 with consistent error envelope', async () => {
    const response = await request(app).get('/api/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      success: false,
      message: 'Route GET /api/does-not-exist not found',
      code: 'NOT_FOUND',
    });
  });
});
