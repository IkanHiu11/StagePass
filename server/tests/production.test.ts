import express from 'express';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { env } from '../src/config/env';
import { errorHandler } from '../src/middleware/error.middleware';
import { createRateLimiter } from '../src/middleware/rateLimit.middleware';
import { getAuthCookieOptions } from '../src/utils/cookies';
import { loadReceiptFile, removeReceiptFile, saveReceiptFile } from '../src/utils/receiptStorage';

describe('StagePass Phase 10 Production Hardening & Storage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    delete process.env.ENABLE_RATE_LIMIT_IN_TEST;
  });

  it('enforces HttpOnly, SameSite=Lax, and production Secure cookie flag', () => {
    const devOpts = getAuthCookieOptions();
    expect(devOpts.httpOnly).toBe(true);
    expect(devOpts.sameSite).toBe('lax');
    expect(devOpts.path).toBe('/');
    expect(devOpts.secure).toBe(false);

    const prevEnv = env.NODE_ENV;
    (env as { NODE_ENV: string }).NODE_ENV = 'production';
    try {
      const prodOpts = getAuthCookieOptions();
      expect(prodOpts.secure).toBe(true);
      expect(prodOpts.httpOnly).toBe(true);
      expect(prodOpts.sameSite).toBe('lax');
    } finally {
      (env as { NODE_ENV: string }).NODE_ENV = prevEnv;
    }
  });

  it('rate limits repeated requests with 429 and Retry-After header when enabled', async () => {
    process.env.ENABLE_RATE_LIMIT_IN_TEST = 'true';
    const limiter = createRateLimiter({
      windowMs: 60_000,
      maxRequests: 2,
      keyPrefix: 'test-auth',
    });

    const miniApp = express();
    miniApp.set('trust proxy', 1);
    miniApp.post('/test-login', limiter, (_req, res) => {
      res.status(200).json({ ok: true });
    });
    miniApp.use(errorHandler);

    const r1 = await request(miniApp).post('/test-login').set('X-Forwarded-For', '203.0.113.10');
    const r2 = await request(miniApp).post('/test-login').set('X-Forwarded-For', '203.0.113.10');
    const r3 = await request(miniApp).post('/test-login').set('X-Forwarded-For', '203.0.113.10');

    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(r3.status).toBe(429);
    expect(r3.body.code).toBe('RATE_LIMIT_EXCEEDED');
    expect(Number(r3.headers['retry-after'])).toBeGreaterThanOrEqual(1);
  });

  it('uploads, loads, and removes private receipts via Supabase Storage REST API without public URLs', async () => {
    const prevDriver = env.STORAGE_DRIVER;
    const prevUrl = env.SUPABASE_URL;
    const prevKey = env.SUPABASE_SERVICE_ROLE_KEY;
    const prevBucket = env.SUPABASE_STORAGE_BUCKET;

    (env as { STORAGE_DRIVER: string }).STORAGE_DRIVER = 'supabase';
    (env as { SUPABASE_URL?: string }).SUPABASE_URL = 'https://example-ref.supabase.co';
    (env as { SUPABASE_SERVICE_ROLE_KEY?: string }).SUPABASE_SERVICE_ROLE_KEY =
      'service-role-test-key';
    (env as { SUPABASE_STORAGE_BUCKET: string }).SUPABASE_STORAGE_BUCKET = 'payment-proofs';

    const pngBytes = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify({ Key: 'test.png' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(pngBytes, { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify([]), { status: 200 }));

    try {
      await saveReceiptFile('receipt-123.png', pngBytes, 'image/png');
      const loaded = await loadReceiptFile('receipt-123.png');
      await removeReceiptFile('receipt-123.png');

      expect(loaded.equals(pngBytes)).toBe(true);
      expect(fetchMock).toHaveBeenCalledTimes(3);

      const [uploadUrl, uploadInit] = fetchMock.mock.calls[0];
      expect(String(uploadUrl)).toBe(
        'https://example-ref.supabase.co/storage/v1/object/payment-proofs/receipt-123.png',
      );
      expect(String(uploadUrl)).not.toContain('/public/');
      expect((uploadInit?.headers as Record<string, string>).Authorization).toBe(
        'Bearer service-role-test-key',
      );
    } finally {
      (env as { STORAGE_DRIVER: string }).STORAGE_DRIVER = prevDriver;
      (env as { SUPABASE_URL?: string }).SUPABASE_URL = prevUrl;
      (env as { SUPABASE_SERVICE_ROLE_KEY?: string }).SUPABASE_SERVICE_ROLE_KEY = prevKey;
      (env as { SUPABASE_STORAGE_BUCKET: string }).SUPABASE_STORAGE_BUCKET = prevBucket;
    }
  });

  it('rejects path traversal storage keys', async () => {
    await expect(saveReceiptFile('../secret.png', Buffer.from('x'), 'image/png')).rejects.toThrow(
      /invalid evidence location/i,
    );
    await expect(loadReceiptFile('sub/file.png')).rejects.toThrow(/invalid evidence location/i);
  });
});
