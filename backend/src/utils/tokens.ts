import crypto from 'crypto';
import type { Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';

export interface AdminAccessTokenPayload {
  sub: string;
  sid: string;
  type: 'admin';
}

export function signAdminAccessToken(adminUserId: string, sessionId: string): string {
  const payload: AdminAccessTokenPayload = {
    sub: adminUserId,
    sid: sessionId,
    type: 'admin'
  };

  return jwt.sign(payload, env.adminJwtAccessSecret, {
    algorithm: 'HS256',
    expiresIn: env.adminAccessTokenTtlSeconds,
    issuer: 'divine-bharat-api',
    audience: 'divine-bharat-admin'
  });
}

export function verifyAdminAccessToken(token: string): AdminAccessTokenPayload | null {
  try {
    const decoded = jwt.verify(token, env.adminJwtAccessSecret, {
      algorithms: ['HS256'],
      issuer: 'divine-bharat-api',
      audience: 'divine-bharat-admin'
    });

    if (
      typeof decoded !== 'object' ||
      decoded === null ||
      decoded.type !== 'admin' ||
      typeof decoded.sub !== 'string' ||
      typeof decoded.sid !== 'string'
    ) {
      return null;
    }

    return {
      sub: decoded.sub,
      sid: decoded.sid,
      type: 'admin'
    };
  } catch {
    return null;
  }
}

export function generateOpaqueSessionToken(): string {
  return crypto.randomBytes(64).toString('hex');
}

export function hashSessionToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function computeSessionExpiry(): Date {
  return new Date(Date.now() + env.adminSessionTtlDays * 24 * 60 * 60 * 1000);
}

const ADMIN_REFRESH_COOKIE_PATH = '/api/v1/admin/auth';

export function setAdminRefreshCookie(res: Response, rawToken: string, expiresAt: Date): void {
  res.cookie(env.adminRefreshCookieName, rawToken, {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: env.adminCookieSameSite,
    path: ADMIN_REFRESH_COOKIE_PATH,
    expires: expiresAt
  });
}

export function clearAdminRefreshCookie(res: Response): void {
  res.clearCookie(env.adminRefreshCookieName, {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: env.adminCookieSameSite,
    path: ADMIN_REFRESH_COOKIE_PATH
  });
}
