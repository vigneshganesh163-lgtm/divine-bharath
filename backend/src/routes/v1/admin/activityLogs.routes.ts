import { Router, type NextFunction, type Request, type Response } from 'express';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { getPrismaClient } from '../../../config/prisma';
import { AppError } from '../../../middleware/error.middleware';
import { requireAdminAuth } from '../../../middleware/adminAuth.middleware';
import { requirePermission } from '../../../middleware/permission.middleware';
import { validateQuery } from '../../../middleware/validate.middleware';
import { dateOnlyRegex } from '../../../validation/enquiry.validation';

const adminActivityLogsRouter = Router();

const SENSITIVE_KEY_PATTERNS = [
  /password/i,
  /token/i,
  /secret/i,
  /cookie/i,
  /authorization/i,
  /^otp$/i,
  /birth.?date/i,
  /birth.?time/i,
  /birth.?place/i,
  /astrology.?detail/i
];

export function sanitizeAuditMetadata(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeAuditMetadata(item));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERNS.some((pattern) => pattern.test(key))) {
        out[key] = '[REDACTED]';
      } else {
        out[key] = sanitizeAuditMetadata(val);
      }
    }
    return out;
  }
  return value;
}

const listLogsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  actorId: z.string().uuid('actorId must be a valid UUID').optional(),
  module: z.string().trim().max(80).optional(),
  action: z.string().trim().max(80).optional(),
  dateFrom: z.string().regex(dateOnlyRegex, 'dateFrom must be YYYY-MM-DD').optional(),
  dateTo: z.string().regex(dateOnlyRegex, 'dateTo must be YYYY-MM-DD').optional(),
  search: z.string().trim().max(120).optional()
});

/**
 * GET /api/v1/admin/activity-logs
 * Strictly read-only immutable audit log viewer with confidentiality redaction.
 */
adminActivityLogsRouter.get(
  '/',
  requireAdminAuth,
  requirePermission('activity_logs:view'),
  validateQuery(listLogsQuerySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const { page, limit, actorId, module, action, dateFrom, dateTo, search } =
        req.query as unknown as z.infer<typeof listLogsQuerySchema>;

      const createdAtFilter: Prisma.DateTimeFilter = {};
      if (dateFrom) {
        createdAtFilter.gte = new Date(`${dateFrom}T00:00:00.000Z`);
      }
      if (dateTo) {
        createdAtFilter.lte = new Date(`${dateTo}T23:59:59.999Z`);
      }

      const where: Prisma.ActivityLogWhereInput = {
        ...(actorId ? { actorId } : {}),
        ...(module ? { module } : {}),
        ...(action ? { action } : {}),
        ...(dateFrom || dateTo ? { createdAt: createdAtFilter } : {}),
        ...(search
          ? {
              OR: [
                { action: { contains: search, mode: 'insensitive' } },
                { module: { contains: search, mode: 'insensitive' } },
                { entityType: { contains: search, mode: 'insensitive' } },
                { entityId: { contains: search, mode: 'insensitive' } },
                { actor: { fullName: { contains: search, mode: 'insensitive' } } },
                { actor: { email: { contains: search, mode: 'insensitive' } } }
              ]
            }
          : {})
      };

      const [total, logs, distinctModules, distinctActions, actors] = await Promise.all([
        prisma.activityLog.count({ where }),
        prisma.activityLog.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
          include: {
            actor: { select: { id: true, email: true, fullName: true } }
          }
        }),
        prisma.activityLog.findMany({
          distinct: ['module'],
          select: { module: true },
          orderBy: { module: 'asc' }
        }),
        prisma.activityLog.findMany({
          distinct: ['action'],
          select: { action: true },
          orderBy: { action: 'asc' }
        }),
        prisma.adminUser.findMany({
          select: { id: true, fullName: true, email: true },
          orderBy: { fullName: 'asc' }
        })
      ]);

      const sanitizedLogs = logs.map((log) => ({
        id: log.id,
        actorId: log.actorId,
        actorType: log.actorType,
        actor: log.actor,
        module: log.module,
        action: log.action,
        entityType: log.entityType,
        entityId: log.entityId,
        beforeJson: sanitizeAuditMetadata(log.beforeJson),
        afterJson: sanitizeAuditMetadata(log.afterJson),
        ipAddress: log.ipAddress,
        createdAt: log.createdAt
      }));

      res.status(200).json({
        data: sanitizedLogs,
        meta: {
          page,
          limit,
          total,
          filters: {
            modules: distinctModules.map((m) => m.module),
            actions: distinctActions.map((a) => a.action),
            actors
          }
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

export { adminActivityLogsRouter };
