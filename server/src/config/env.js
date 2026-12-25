import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  MONGODB_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/cloudops'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters long'),
  JWT_EXPIRES_IN: z.string().min(2).default('24h'),
  CLIENT_URL: z.string().default('http://localhost:5173'),
  COOKIE_NAME: z.string().min(1).default('cloudops_token'),
  COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
  RATE_LIMIT_WINDOW_MS: z.coerce
    .number()
    .int()
    .positive()
    .default(15 * 60 * 1000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(300),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),
  BCRYPT_SALT_ROUNDS: z.coerce.number().int().min(4).max(15).default(12),
});

export function loadEnv(overrides = {}) {
  const merged = { ...process.env, ...overrides };

  if (merged.NODE_ENV === 'production') {
    if (!merged.MONGODB_URI) {
      throw new Error('MONGODB_URI is required in production.');
    }
    if (!merged.JWT_SECRET || merged.JWT_SECRET.length < 32) {
      throw new Error('JWT_SECRET must be at least 32 characters long in production.');
    }
  }

  const parsed = envSchema.safeParse(merged);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${issues}`);
  }

  const data = parsed.data;
  const allowedOrigins = data.CLIENT_URL.split(',')
    .map((origin) => origin.trim().replace(/\/$/, ''))
    .filter(Boolean);

  return {
    ...data,
    isProd: data.NODE_ENV === 'production',
    isTest: data.NODE_ENV === 'test',
    allowedOrigins,
  };
}

let cachedEnv = null;

export function getEnv() {
  if (!cachedEnv) {
    cachedEnv = loadEnv();
  }
  return cachedEnv;
}

export function resetEnvCache() {
  cachedEnv = null;
}
