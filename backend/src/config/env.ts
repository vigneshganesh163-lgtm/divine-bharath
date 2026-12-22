import path from 'path';
import dotenv from 'dotenv';
import { z } from 'zod';

// Load backend/.env when present (never overrides already-injected process.env variables)
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const postgresUrlSchema = z
  .string()
  .trim()
  .refine(
    (val) => val.startsWith('postgresql://') || val.startsWith('postgres://'),
    'DATABASE_URL must be a valid PostgreSQL connection string (postgresql:// or postgres://)'
  );

const rawEnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .optional(),
    DATABASE_URL: z.string().trim().optional(),
    CORS_ORIGINS: z.string().trim().optional(),
    TRUST_PROXY: z.coerce.number().int().min(0).max(10).default(0),
    REQUEST_BODY_LIMIT: z.string().trim().min(2).default('256kb'),
    ADMIN_JWT_ACCESS_SECRET: z.string().trim().optional(),
    ADMIN_ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().min(60).max(3600).default(900),
    ADMIN_SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(30).default(7),
    ADMIN_COOKIE_SAME_SITE: z.enum(['lax', 'none']).default('lax')
  })
  .superRefine((data, ctx) => {
    if (data.DATABASE_URL && data.DATABASE_URL.length > 0) {
      const urlCheck = postgresUrlSchema.safeParse(data.DATABASE_URL);
      if (!urlCheck.success) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['DATABASE_URL'],
          message: urlCheck.error.issues[0]?.message ?? 'Invalid DATABASE_URL'
        });
      }
    } else if (data.NODE_ENV === 'production') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['DATABASE_URL'],
        message: 'DATABASE_URL is required in production'
      });
    }

    if (data.NODE_ENV === 'production') {
      if (!data.CORS_ORIGINS || data.CORS_ORIGINS.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['CORS_ORIGINS'],
          message: 'CORS_ORIGINS must be explicitly configured in production'
        });
      } else if (data.CORS_ORIGINS.split(',').some((origin) => origin.trim() === '*')) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['CORS_ORIGINS'],
          message: 'Wildcard (*) is not permitted in CORS_ORIGINS in production'
        });
      }

      if (!data.ADMIN_JWT_ACCESS_SECRET || data.ADMIN_JWT_ACCESS_SECRET.length < 32) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['ADMIN_JWT_ACCESS_SECRET'],
          message: 'ADMIN_JWT_ACCESS_SECRET must be set to at least 32 characters in production'
        });
      }
    } else if (data.ADMIN_JWT_ACCESS_SECRET && data.ADMIN_JWT_ACCESS_SECRET.length < 32) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['ADMIN_JWT_ACCESS_SECRET'],
        message: 'ADMIN_JWT_ACCESS_SECRET must be at least 32 characters when provided'
      });
    }
  });

const parsed = rawEnvSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `  - ${issue.path.join('.') || 'env'}: ${issue.message}`)
    .join('\n');
  throw new Error(`Invalid backend environment configuration:\n${details}`);
}

const data = parsed.data;

const defaultCorsOrigins =
  data.NODE_ENV === 'production'
    ? ''
    : 'http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173,http://127.0.0.1:5173';

const corsOrigins = (data.CORS_ORIGINS ?? defaultCorsOrigins)
  .split(',')
  .map((origin) => origin.trim())
  .filter((origin) => origin.length > 0);

const devFallbackSecret = 'divine-bharat-dev-only-admin-jwt-secret-do-not-use-in-prod-0001';

export const env = {
  nodeEnv: data.NODE_ENV,
  isProduction: data.NODE_ENV === 'production',
  isDevelopment: data.NODE_ENV === 'development',
  isTest: data.NODE_ENV === 'test',
  port: data.PORT,
  logLevel: data.LOG_LEVEL ?? (data.NODE_ENV === 'production' ? 'info' : 'debug'),
  databaseUrl: data.DATABASE_URL && data.DATABASE_URL.length > 0 ? data.DATABASE_URL : null,
  corsOrigins,
  trustProxy: data.TRUST_PROXY,
  requestBodyLimit: data.REQUEST_BODY_LIMIT,
  adminJwtAccessSecret: data.ADMIN_JWT_ACCESS_SECRET ?? devFallbackSecret,
  adminAccessTokenTtlSeconds: data.ADMIN_ACCESS_TOKEN_TTL_SECONDS,
  adminSessionTtlDays: data.ADMIN_SESSION_TTL_DAYS,
  adminCookieSameSite: data.ADMIN_COOKIE_SAME_SITE,
  adminRefreshCookieName:
    data.NODE_ENV === 'production' ? '__Secure-db_admin_refresh' : 'db_admin_refresh'
} as const;
