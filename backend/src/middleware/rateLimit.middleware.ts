import type { NextFunction, Request, Response } from 'express';
import { getPrismaClient } from '../config/prisma';
import { AppError } from './error.middleware';

export interface FixedWindowLimitOptions {
  scope: string;
  windowSeconds: number;
  maxRequests: number;
  keyExtractor: (req: Request) => string;
}

interface BucketRow {
  count: number;
  retry_after_seconds: number;
}

/**
 * PostgreSQL-backed atomic fixed-window rate limiter.
 * Uses PostgreSQL NOW() for cross-instance clock consistency.
 */
export function createFixedWindowRateLimiter(options: FixedWindowLimitOptions) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const prisma = getPrismaClient();
    if (!prisma) {
      next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
      return;
    }

    try {
      const identifier = options.keyExtractor(req);
      const rows = await prisma.$queryRaw<BucketRow[]>`
        WITH clock AS (
          SELECT FLOOR(EXTRACT(EPOCH FROM NOW()) / ${options.windowSeconds})::bigint AS win_id
        ),
        params AS (
          SELECT
            (${options.scope} || ':' || ${identifier} || ':' || win_id::text) AS bucket_key,
            TO_TIMESTAMP((win_id + 1) * ${options.windowSeconds}) AS bucket_expiry
          FROM clock
        )
        INSERT INTO rate_limit_buckets ("key", "count", "expires_at")
        SELECT bucket_key, 1, bucket_expiry FROM params
        ON CONFLICT ("key") DO UPDATE
          SET "count" = CASE
                WHEN rate_limit_buckets."expires_at" <= NOW() THEN 1
                ELSE rate_limit_buckets."count" + 1
              END,
              "expires_at" = CASE
                WHEN rate_limit_buckets."expires_at" <= NOW() THEN EXCLUDED."expires_at"
                ELSE rate_limit_buckets."expires_at"
              END
        RETURNING
          "count",
          GREATEST(1, CEIL(EXTRACT(EPOCH FROM ("expires_at" - NOW()))))::int AS retry_after_seconds;
      `;

      const result = rows[0];
      if (!result) {
        next(new AppError(500, 'RATE_LIMIT_ERROR', 'Unable to evaluate rate limit'));
        return;
      }

      if (result.count > options.maxRequests) {
        res.setHeader('Retry-After', String(result.retry_after_seconds));
        next(
          new AppError(
            429,
            'TOO_MANY_REQUESTS',
            'Too many requests. Please wait before trying again.'
          )
        );
        return;
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}

export const adminLoginRateLimiter = createFixedWindowRateLimiter({
  scope: 'admin_login:ip',
  windowSeconds: 900, // 15 minutes
  maxRequests: 10,
  keyExtractor: (req) => req.ip || 'unknown'
});

export const publicEnquiryIpRateLimiter = createFixedWindowRateLimiter({
  scope: 'public_enquiry:ip',
  windowSeconds: 900, // 15 minutes
  maxRequests: 20,
  keyExtractor: (req) => req.ip || 'unknown'
});

export const publicEnquiryPhoneRateLimiter = createFixedWindowRateLimiter({
  scope: 'public_enquiry:phone',
  windowSeconds: 900, // 15 minutes
  maxRequests: 8,
  keyExtractor: (req) => {
    const phone =
      typeof req.body === 'object' && req.body !== null && 'guestPhoneE164' in req.body
        ? String((req.body as { guestPhoneE164?: unknown }).guestPhoneE164 ?? '').trim()
        : '';
    return phone || req.ip || 'unknown';
  }
});
