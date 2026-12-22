import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import { AppError } from './error.middleware';

export const ADMIN_CSRF_HEADER_NAME = 'x-requested-with';
export const ADMIN_CSRF_HEADER_VALUE = 'DivineBharatAdmin';

const allowedOriginSet = new Set(env.corsOrigins);

/**
 * Defense-in-depth CSRF guard for cookie-authenticated Admin auth endpoints
 * (/refresh, /logout, and browser-originated /login).
 */
export function requireAdminCsrf(req: Request, _res: Response, next: NextFunction): void {
  const origin = req.get('origin');

  if (origin) {
    if (!allowedOriginSet.has(origin)) {
      next(new AppError(403, 'CSRF_ORIGIN_DENIED', 'Request origin is not permitted'));
      return;
    }
  } else if (env.isProduction) {
    next(new AppError(403, 'CSRF_ORIGIN_REQUIRED', 'Origin header is required'));
    return;
  }

  const customHeader = req.get(ADMIN_CSRF_HEADER_NAME);
  if (customHeader !== ADMIN_CSRF_HEADER_VALUE) {
    next(
      new AppError(
        403,
        'CSRF_HEADER_REQUIRED',
        'Missing or invalid anti-CSRF request header'
      )
    );
    return;
  }

  next();
}
