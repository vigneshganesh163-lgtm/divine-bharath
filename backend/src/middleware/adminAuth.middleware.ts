import type { NextFunction, Request, Response } from 'express';
import { getPrismaClient } from '../config/prisma';
import { verifyAdminAccessToken } from '../utils/tokens';
import {
  loadAdminProfileWithPermissions,
  type AuthenticatedAdminContext
} from '../services/adminAuth.service';
import { AppError } from './error.middleware';

declare global {
  namespace Express {
    interface Request {
      admin?: AuthenticatedAdminContext;
    }
  }
}

export async function requireAdminAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      next(new AppError(401, 'AUTHENTICATION_REQUIRED', 'Admin authentication is required'));
      return;
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      next(new AppError(401, 'AUTHENTICATION_REQUIRED', 'Admin authentication is required'));
      return;
    }

    const payload = verifyAdminAccessToken(token);
    if (!payload) {
      next(new AppError(401, 'INVALID_ACCESS_TOKEN', 'Invalid or expired access token'));
      return;
    }

    const prisma = getPrismaClient();
    if (!prisma) {
      next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
      return;
    }

    // Verify server-side session is active, unrevoked, and unexpired
    const session = await prisma.adminSession.findUnique({
      where: { id: payload.sid },
      select: {
        id: true,
        adminUserId: true,
        familyId: true,
        revokedAt: true,
        expiresAt: true
      }
    });

    if (
      !session ||
      session.adminUserId !== payload.sub ||
      session.revokedAt !== null ||
      session.expiresAt <= new Date()
    ) {
      next(new AppError(401, 'SESSION_INVALID', 'Admin session is no longer active'));
      return;
    }

    // Load live DB roles & permissions on every request
    const adminContext = await loadAdminProfileWithPermissions(
      prisma,
      payload.sub,
      session.id,
      session.familyId
    );

    if (!adminContext) {
      next(new AppError(401, 'ACCOUNT_INACTIVE', 'Admin account is inactive or unavailable'));
      return;
    }

    req.admin = adminContext;
    next();
  } catch (err) {
    next(err);
  }
}
