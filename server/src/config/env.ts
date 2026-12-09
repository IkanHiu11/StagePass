import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const isTest = process.env.NODE_ENV === 'test';

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    DATABASE_URL: z
      .string()
      .min(1, 'DATABASE_URL is required')
      .default(
        isTest
          ? 'postgresql://stagepass:stagepass_dev_password@localhost:5432/stagepass_test?schema=public'
          : '',
      ),
    CLIENT_URL: z.string().min(1).default('http://localhost:5173'),
    TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(1),
    JWT_SECRET: z
      .string()
      .min(32, 'JWT_SECRET must be at least 32 characters')
      .default(isTest ? 'stagepass-test-jwt-secret-placeholder-minimum-32-chars' : ''),
    JWT_EXPIRES_IN: z.string().min(1).default('7d'),
    COOKIE_NAME: z.string().min(1).default('stagepass_token'),
    UPLOAD_DIR: z.string().min(1).default('uploads'),
    MAX_UPLOAD_SIZE_MB: z.coerce.number().positive().max(25).default(5),
    STORAGE_DRIVER: z.enum(['local', 'supabase']).default('local'),
    SUPABASE_URL: z.string().url().optional(),
    SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
    SUPABASE_STORAGE_BUCKET: z.string().min(1).default('payment-proofs'),
    PAYMENT_BANK_NAME: z.string().default('Demo StagePass Bank'),
    PAYMENT_ACCOUNT_HOLDER: z.string().default('StagePass Demonstration Account'),
    PAYMENT_ACCOUNT_NUMBER: z.string().default('DEMO-0000-0000'),
    PAYMENT_INSTRUCTIONS: z.string().default('Demonstration only. Do not transfer real funds.'),
  })
  .superRefine((value, context) => {
    const clientUrls = value.CLIENT_URL.split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    if (clientUrls.length === 0) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['CLIENT_URL'],
        message: 'CLIENT_URL must include at least one valid origin',
      });
    } else {
      for (const rawUrl of clientUrls) {
        try {
          new URL(rawUrl);
        } catch {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['CLIENT_URL'],
            message: `Invalid origin URL in CLIENT_URL: ${rawUrl}`,
          });
        }
      }
    }

    if (value.STORAGE_DRIVER === 'supabase') {
      if (!value.SUPABASE_URL) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['SUPABASE_URL'],
          message: 'SUPABASE_URL is required when STORAGE_DRIVER=supabase',
        });
      }
      if (!value.SUPABASE_SERVICE_ROLE_KEY) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['SUPABASE_SERVICE_ROLE_KEY'],
          message: 'SUPABASE_SERVICE_ROLE_KEY is required when STORAGE_DRIVER=supabase',
        });
      }
    }

    if (value.NODE_ENV === 'production') {
      for (const key of [
        'PAYMENT_BANK_NAME',
        'PAYMENT_ACCOUNT_HOLDER',
        'PAYMENT_ACCOUNT_NUMBER',
        'PAYMENT_INSTRUCTIONS',
      ] as const) {
        if (!process.env[key]?.trim()) {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            path: [key],
            message: `${key} is required in production`,
          });
        }
      }
    }
  });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  throw new Error('Environment validation failed');
}

export const env = parsed.data;

export const allowedClientOrigins: string[] = env.CLIENT_URL.split(',')
  .map((item) => item.trim())
  .filter(Boolean)
  .map((raw) => new URL(raw).origin);
