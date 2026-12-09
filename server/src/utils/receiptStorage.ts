import fs from 'node:fs/promises';
import path from 'node:path';
import { env } from '../config/env';
import { AppError } from './apiError';

function proofDirectory(): string {
  return path.resolve(__dirname, '../..', env.UPLOAD_DIR, 'payment-proofs');
}

function assertSafeStorageKey(storageKey: string): string {
  if (
    !storageKey ||
    storageKey.includes('/') ||
    storageKey.includes('\\') ||
    storageKey.includes('..')
  ) {
    throw new AppError('Invalid evidence location', 400, 'INVALID_FILE_PATH');
  }
  return storageKey;
}

function buildSupabaseObjectUrl(storageKey: string): string {
  const baseUrl = (env.SUPABASE_URL || '').replace(/\/+$/, '');
  const bucket = encodeURIComponent(env.SUPABASE_STORAGE_BUCKET);
  const key = encodeURIComponent(storageKey);
  return `${baseUrl}/storage/v1/object/${bucket}/${key}`;
}

function supabaseAuthHeaders(): Record<string, string> {
  const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY || '';
  return {
    Authorization: `Bearer ${serviceRoleKey}`,
    apikey: serviceRoleKey,
  };
}

async function writeLocalReceipt(storageKey: string, buffer: Buffer): Promise<void> {
  const directory = proofDirectory();
  await fs.mkdir(directory, { recursive: true });
  const filePath = path.resolve(directory, storageKey);
  const root = directory + path.sep;
  if (!filePath.startsWith(root)) {
    throw new AppError('Invalid evidence location', 400, 'INVALID_FILE_PATH');
  }
  await fs.writeFile(filePath, buffer, { flag: 'wx', mode: 0o600 });
}

async function readLocalReceipt(storageKey: string): Promise<Buffer> {
  const directory = proofDirectory();
  const filePath = path.resolve(directory, storageKey);
  const root = directory + path.sep;
  if (!filePath.startsWith(root)) {
    throw new AppError('Invalid evidence location', 400, 'INVALID_FILE_PATH');
  }
  return fs.readFile(filePath).catch(() => {
    throw new AppError('Payment evidence is unavailable', 404, 'PROOF_NOT_FOUND');
  });
}

async function deleteLocalReceipt(storageKey: string): Promise<void> {
  const directory = proofDirectory();
  const filePath = path.resolve(directory, storageKey);
  const root = directory + path.sep;
  if (filePath.startsWith(root)) {
    await fs.unlink(filePath).catch(() => undefined);
  }
}

export async function saveReceiptFile(
  storageKey: string,
  buffer: Buffer,
  mimeType: string,
): Promise<void> {
  const safeKey = assertSafeStorageKey(storageKey);

  if (env.STORAGE_DRIVER === 'supabase') {
    const response = await fetch(buildSupabaseObjectUrl(safeKey), {
      method: 'POST',
      headers: {
        ...supabaseAuthHeaders(),
        'Content-Type': mimeType,
        'x-upsert': 'false',
      },
      body: new Uint8Array(buffer),
    }).catch(() => {
      throw new AppError('Failed to upload payment evidence to storage', 502, 'STORAGE_ERROR');
    });

    if (!response.ok) {
      throw new AppError('Failed to store payment evidence securely', 502, 'STORAGE_ERROR');
    }
    return;
  }

  await writeLocalReceipt(safeKey, buffer);
}

export async function loadReceiptFile(storageKey: string): Promise<Buffer> {
  const safeKey = assertSafeStorageKey(storageKey);

  if (env.STORAGE_DRIVER === 'supabase') {
    const response = await fetch(buildSupabaseObjectUrl(safeKey), {
      method: 'GET',
      headers: supabaseAuthHeaders(),
    }).catch(() => {
      throw new AppError('Payment evidence storage is unreachable', 502, 'STORAGE_ERROR');
    });

    if (response.ok) {
      return Buffer.from(await response.arrayBuffer());
    }

    if (response.status === 404 || response.status === 400) {
      // Fall back to local disk only if an older pre-migration receipt exists locally.
      return readLocalReceipt(safeKey);
    }

    throw new AppError('Unable to retrieve payment evidence from storage', 502, 'STORAGE_ERROR');
  }

  return readLocalReceipt(safeKey);
}

export async function removeReceiptFile(storageKey: string): Promise<void> {
  const safeKey = assertSafeStorageKey(storageKey);

  if (env.STORAGE_DRIVER === 'supabase') {
    const baseUrl = (env.SUPABASE_URL || '').replace(/\/+$/, '');
    const bucket = encodeURIComponent(env.SUPABASE_STORAGE_BUCKET);
    await fetch(`${baseUrl}/storage/v1/object/${bucket}`, {
      method: 'DELETE',
      headers: {
        ...supabaseAuthHeaders(),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ prefixes: [safeKey] }),
    }).catch(() => undefined);
    return;
  }

  await deleteLocalReceipt(safeKey);
}
