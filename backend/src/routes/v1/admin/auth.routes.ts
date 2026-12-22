import crypto from 'crypto';
import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { env } from '../../../config/env';
import { getPrismaClient } from '../../../config/prisma';
import { AppError } from '../../../middleware/error.middleware';
import { validateBody } from '../../../middleware/validate.middleware';
import { requireAdminAuth } from '../../../middleware/adminAuth.middleware';
import { requireAdminCsrf } from '../../../middleware/csrf.middleware';
import { adminLoginRateLimiter } from '../../../middleware/rateLimit.middleware';
import { verifyDummyPassword, verifyPassword } from '../../../utils/password';
import {
  clearAdminRefreshCookie,
  computeSessionExpiry,
  generateOpaqueSessionToken,
  hashSessionToken,
  setAdminRefreshCookie,
  signAdminAccessToken
} from '../../../utils/tokens';
import { loadAdminProfileWithPermissions } from '../../../services/adminAuth.service';
import { writeActivityLog } from '../../../services/activityLog.service';

const adminAuthRouter = Router();

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000;

const loginSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address').max(255).toLowerCase(),
  password: z.string().min(1, 'Password is required').max(128)
});

adminAuthRouter.post(
  '/login',
  requireAdminCsrf,
  adminLoginRateLimiter,
  validateBody(loginSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const { email, password } = req.body as z.infer<typeof loginSchema>;
      const user = await prisma.adminUser.findUnique({ where: { email } });

      if (!user) {
        await verifyDummyPassword(password);
        next(new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password'));
        return;
      }

      if (!user.isActive) {
        await verifyDummyPassword(password);
        next(new AppError(403, 'ACCOUNT_INACTIVE', 'This admin account has been deactivated'));
        return;
      }

      const now = new Date();
      if (user.lockedUntil && user.lockedUntil > now) {
        next(
          new AppError(
            423,
            'ACCOUNT_LOCKED',
            'Account is temporarily locked due to repeated failed login attempts. Please try again later.'
          )
        );
        return;
      }

      const valid = await verifyPassword(user.passwordHash, password);
      if (!valid) {
        const nextFailed = user.failedLoginAttempts + 1;
        const shouldLock = nextFailed >= MAX_FAILED_ATTEMPTS;

        await prisma.adminUser.update({
          where: { id: user.id },
          data: {
            failedLoginAttempts: nextFailed,
            lockedUntil: shouldLock ? new Date(now.getTime() + LOCKOUT_DURATION_MS) : null
          }
        });

        await writeActivityLog({
          actorId: user.id,
          actorType: 'ADMIN',
          module: 'admin_auth',
          action: shouldLock ? 'login_locked' : 'login_failed',
          entityType: 'AdminUser',
          entityId: user.id,
          afterJson: { failedLoginAttempts: nextFailed, locked: shouldLock },
          req
        });

        next(new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password'));
        return;
      }

      const rawRefreshToken = generateOpaqueSessionToken();
      const tokenHash = hashSessionToken(rawRefreshToken);
      const familyId = crypto.randomUUID();
      const expiresAt = computeSessionExpiry();

      const session = await prisma.$transaction(async (tx) => {
        await tx.adminUser.update({
          where: { id: user.id },
          data: {
            failedLoginAttempts: 0,
            lockedUntil: null,
            lastLoginAt: now
          }
        });

        return tx.adminSession.create({
          data: {
            adminUserId: user.id,
            tokenHash,
            familyId,
            expiresAt,
            ipAddress: req.ip?.slice(0, 64) ?? null,
            userAgent: req.get('user-agent')?.slice(0, 512) ?? null,
            lastUsedAt: now
          }
        });
      });

      const adminProfile = await loadAdminProfileWithPermissions(
        prisma,
        user.id,
        session.id,
        session.familyId
      );

      if (!adminProfile) {
        next(new AppError(403, 'ACCOUNT_INACTIVE', 'This admin account is not active'));
        return;
      }

      const accessToken = signAdminAccessToken(user.id, session.id);
      setAdminRefreshCookie(res, rawRefreshToken, expiresAt);

      await writeActivityLog({
        actorId: user.id,
        actorType: 'ADMIN',
        module: 'admin_auth',
        action: 'login_success',
        entityType: 'AdminSession',
        entityId: session.id,
        req
      });

      res.status(200).json({
        data: {
          accessToken,
          expiresInSeconds: env.adminAccessTokenTtlSeconds,
          admin: {
            id: adminProfile.id,
            email: adminProfile.email,
            fullName: adminProfile.fullName,
            phoneE164: adminProfile.phoneE164,
            roles: adminProfile.roles,
            permissions: adminProfile.permissions
          }
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

adminAuthRouter.post(
  '/refresh',
  requireAdminCsrf,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const rawCookie = req.cookies?.[env.adminRefreshCookieName] as string | undefined;
      if (!rawCookie || typeof rawCookie !== 'string') {
        clearAdminRefreshCookie(res);
        next(new AppError(401, 'SESSION_MISSING', 'No active admin session cookie found'));
        return;
      }

      const incomingHash = hashSessionToken(rawCookie);
      const existing = await prisma.adminSession.findUnique({
        where: { tokenHash: incomingHash }
      });

      if (!existing) {
        clearAdminRefreshCookie(res);
        next(new AppError(401, 'SESSION_INVALID', 'Invalid admin session'));
        return;
      }

      const now = new Date();

      // Reuse detection: if an already-revoked refresh token is presented, revoke the entire session family
      if (existing.revokedAt !== null) {
        await prisma.adminSession.updateMany({
          where: { familyId: existing.familyId, revokedAt: null },
          data: { revokedAt: now }
        });

        await writeActivityLog({
          actorId: existing.adminUserId,
          actorType: 'ADMIN',
          module: 'admin_auth',
          action: 'session_reuse_detected',
          entityType: 'AdminSession',
          entityId: existing.id,
          afterJson: { familyId: existing.familyId },
          req
        });

        clearAdminRefreshCookie(res);
        next(
          new AppError(
            401,
            'SESSION_REUSE_DETECTED',
            'Session has been revoked for security reasons. Please sign in again.'
          )
        );
        return;
      }

      if (existing.expiresAt <= now) {
        clearAdminRefreshCookie(res);
        next(new AppError(401, 'SESSION_EXPIRED', 'Admin session has expired'));
        return;
      }

      const nextRawToken = generateOpaqueSessionToken();
      const nextTokenHash = hashSessionToken(nextRawToken);
      const nextExpiresAt = computeSessionExpiry();

      const rotatedSession = await prisma.$transaction(async (tx) => {
        const created = await tx.adminSession.create({
          data: {
            adminUserId: existing.adminUserId,
            tokenHash: nextTokenHash,
            familyId: existing.familyId,
            expiresAt: nextExpiresAt,
            ipAddress: req.ip?.slice(0, 64) ?? null,
            userAgent: req.get('user-agent')?.slice(0, 512) ?? null,
            lastUsedAt: now
          }
        });

        // Conditional atomic update ensures a concurrent replay cannot rotate the same token twice
        const updated = await tx.adminSession.updateMany({
          where: { id: existing.id, revokedAt: null },
          data: {
            revokedAt: now,
            replacedBySessionId: created.id
          }
        });

        if (updated.count !== 1) {
          throw new AppError(
            401,
            'SESSION_REUSE_DETECTED',
            'Session token was already rotated. Please sign in again.'
          );
        }

        return created;
      });

      const adminProfile = await loadAdminProfileWithPermissions(
        prisma,
        existing.adminUserId,
        rotatedSession.id,
        rotatedSession.familyId
      );

      if (!adminProfile) {
        await prisma.adminSession.updateMany({
          where: { familyId: existing.familyId, revokedAt: null },
          data: { revokedAt: now }
        });
        clearAdminRefreshCookie(res);
        next(new AppError(401, 'ACCOUNT_INACTIVE', 'Admin account is inactive'));
        return;
      }

      const accessToken = signAdminAccessToken(adminProfile.id, rotatedSession.id);
      setAdminRefreshCookie(res, nextRawToken, nextExpiresAt);

      res.status(200).json({
        data: {
          accessToken,
          expiresInSeconds: env.adminAccessTokenTtlSeconds,
          admin: {
            id: adminProfile.id,
            email: adminProfile.email,
            fullName: adminProfile.fullName,
            phoneE164: adminProfile.phoneE164,
            roles: adminProfile.roles,
            permissions: adminProfile.permissions
          }
        }
      });
    } catch (err) {
      if (err instanceof AppError && err.code === 'SESSION_REUSE_DETECTED') {
        clearAdminRefreshCookie(res);
      }
      next(err);
    }
  }
);

adminAuthRouter.post(
  '/logout',
  requireAdminCsrf,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      const rawCookie = req.cookies?.[env.adminRefreshCookieName] as string | undefined;

      if (prisma && rawCookie && typeof rawCookie === 'string') {
        const tokenHash = hashSessionToken(rawCookie);
        const session = await prisma.adminSession.findUnique({ where: { tokenHash } });
        if (session) {
          await prisma.adminSession.updateMany({
            where: { familyId: session.familyId, revokedAt: null },
            data: { revokedAt: new Date() }
          });

          await writeActivityLog({
            actorId: session.adminUserId,
            actorType: 'ADMIN',
            module: 'admin_auth',
            action: 'logout',
            entityType: 'AdminSession',
            entityId: session.id,
            req
          });
        }
      }

      clearAdminRefreshCookie(res);
      res.status(200).json({ data: { loggedOut: true } });
    } catch (err) {
      next(err);
    }
  }
);

adminAuthRouter.get('/me', requireAdminAuth, (req: Request, res: Response) => {
  const admin = req.admin!;
  res.status(200).json({
    data: {
      admin: {
        id: admin.id,
        email: admin.email,
        fullName: admin.fullName,
        phoneE164: admin.phoneE164,
        roles: admin.roles,
        permissions: admin.permissions
      }
    }
  });
});

export { adminAuthRouter };
