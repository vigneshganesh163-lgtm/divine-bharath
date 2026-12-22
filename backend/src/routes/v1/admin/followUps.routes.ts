import { Router, type NextFunction, type Request, type Response } from 'express';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { getPrismaClient } from '../../../config/prisma';
import { AppError } from '../../../middleware/error.middleware';
import { requireAdminAuth } from '../../../middleware/adminAuth.middleware';
import { requirePermission } from '../../../middleware/permission.middleware';
import {
  validateBody,
  validateParams,
  validateQuery
} from '../../../middleware/validate.middleware';
import { writeActivityLog } from '../../../services/activityLog.service';

const adminFollowUpsRouter = Router();

const listFollowUpsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  bucket: z.enum(['all', 'overdue', 'upcoming', 'completed']).default('all'),
  enquiryId: z.string().uuid().optional()
});

const enquiryIdParamsSchema = z.object({
  enquiryId: z.string().uuid('Enquiry ID must be a valid UUID')
});

const followUpIdParamsSchema = z.object({
  id: z.string().uuid('Follow-up ID must be a valid UUID')
});

const createFollowUpSchema = z.object({
  channel: z.enum(['CALL', 'WHATSAPP', 'EMAIL', 'INTERNAL_NOTE']),
  outcome: z.enum([
    'CONNECTED',
    'NO_ANSWER',
    'CALLBACK_REQUESTED',
    'INFO_SENT',
    'CONFIRMED',
    'DECLINED'
  ]),
  notes: z.string().trim().min(1, 'Follow-up notes are required').max(4000),
  nextFollowUpAt: z
    .string()
    .datetime({ offset: true, message: 'nextFollowUpAt must be a valid ISO-8601 timestamp' })
    .nullable()
    .optional()
});

const updateFollowUpSchema = z
  .object({
    isCompleted: z.boolean().optional(),
    notes: z.string().trim().min(1).max(4000).optional(),
    nextFollowUpAt: z
      .string()
      .datetime({ offset: true, message: 'nextFollowUpAt must be a valid ISO-8601 timestamp' })
      .nullable()
      .optional()
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one field must be provided'
  });

async function recomputeEnquiryNextFollowUp(
  tx: Prisma.TransactionClient,
  enquiryId: string
): Promise<void> {
  const earliestOpen = await tx.enquiryFollowUp.findFirst({
    where: {
      enquiryId,
      isCompleted: false,
      nextFollowUpAt: { not: null }
    },
    orderBy: { nextFollowUpAt: 'asc' },
    select: { nextFollowUpAt: true }
  });

  await tx.enquiry.update({
    where: { id: enquiryId },
    data: { nextFollowUpAt: earliestOpen?.nextFollowUpAt ?? null }
  });
}

adminFollowUpsRouter.get(
  '/follow-ups',
  requireAdminAuth,
  requirePermission('follow_ups:view'),
  validateQuery(listFollowUpsQuerySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const { page, limit, bucket, enquiryId } = req.query as unknown as z.infer<
        typeof listFollowUpsQuerySchema
      >;
      const now = new Date();

      const baseWhere: Prisma.EnquiryFollowUpWhereInput = {
        ...(enquiryId ? { enquiryId } : {})
      };

      const where: Prisma.EnquiryFollowUpWhereInput = { ...baseWhere };
      if (bucket === 'overdue') {
        where.isCompleted = false;
        where.nextFollowUpAt = { lt: now };
      } else if (bucket === 'upcoming') {
        where.isCompleted = false;
        where.nextFollowUpAt = { gte: now };
      } else if (bucket === 'completed') {
        where.isCompleted = true;
      }

      const [total, overdueCount, upcomingCount, completedCount, items] = await Promise.all([
        prisma.enquiryFollowUp.count({ where }),
        prisma.enquiryFollowUp.count({
          where: { ...baseWhere, isCompleted: false, nextFollowUpAt: { lt: now } }
        }),
        prisma.enquiryFollowUp.count({
          where: { ...baseWhere, isCompleted: false, nextFollowUpAt: { gte: now } }
        }),
        prisma.enquiryFollowUp.count({
          where: { ...baseWhere, isCompleted: true }
        }),
        prisma.enquiryFollowUp.findMany({
          where,
          orderBy: [
            { isCompleted: 'asc' },
            { nextFollowUpAt: 'asc' },
            { createdAt: 'desc' }
          ],
          skip: (page - 1) * limit,
          take: limit,
          include: {
            author: { select: { id: true, fullName: true, email: true } },
            enquiry: {
              select: {
                id: true,
                referenceCode: true,
                status: true,
                isGuestEnquiry: true,
                guestFullName: true,
                guestPhoneE164: true,
                customer: { select: { id: true, fullName: true, primaryPhoneE164: true } },
                service: { select: { id: true, slug: true, name: true } }
              }
            }
          }
        })
      ]);

      const formatted = items.map((fu) => ({
        id: fu.id,
        enquiryId: fu.enquiryId,
        channel: fu.channel,
        outcome: fu.outcome,
        notes: fu.notes,
        nextFollowUpAt: fu.nextFollowUpAt,
        isCompleted: fu.isCompleted,
        completedAt: fu.completedAt,
        isOverdue: !fu.isCompleted && fu.nextFollowUpAt !== null && fu.nextFollowUpAt < now,
        createdAt: fu.createdAt,
        author: fu.author,
        enquiry: {
          id: fu.enquiry.id,
          referenceCode: fu.enquiry.referenceCode,
          status: fu.enquiry.status,
          service: fu.enquiry.service,
          isGuestEnquiry: fu.enquiry.isGuestEnquiry,
          contactName: fu.enquiry.isGuestEnquiry
            ? fu.enquiry.guestFullName
            : fu.enquiry.customer?.fullName ?? null,
          contactPhoneE164: fu.enquiry.isGuestEnquiry
            ? fu.enquiry.guestPhoneE164
            : fu.enquiry.customer?.primaryPhoneE164 ?? null
        }
      }));

      res.status(200).json({
        data: formatted,
        meta: {
          page,
          limit,
          total,
          summary: {
            overdueCount,
            upcomingCount,
            completedCount
          }
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

adminFollowUpsRouter.post(
  '/enquiries/:enquiryId/follow-ups',
  requireAdminAuth,
  requirePermission('follow_ups:create'),
  validateParams(enquiryIdParamsSchema),
  validateBody(createFollowUpSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const { enquiryId } = req.params as z.infer<typeof enquiryIdParamsSchema>;
      const body = req.body as z.infer<typeof createFollowUpSchema>;

      const enquiry = await prisma.enquiry.findUnique({
        where: { id: enquiryId },
        select: { id: true, referenceCode: true }
      });

      if (!enquiry) {
        next(new AppError(404, 'ENQUIRY_NOT_FOUND', 'Enquiry not found'));
        return;
      }

      const nextDate = body.nextFollowUpAt ? new Date(body.nextFollowUpAt) : null;

      const created = await prisma.$transaction(async (tx) => {
        const followUp = await tx.enquiryFollowUp.create({
          data: {
            enquiryId,
            authorId: req.admin!.id,
            channel: body.channel,
            outcome: body.outcome,
            notes: body.notes,
            nextFollowUpAt: nextDate,
            isCompleted: nextDate === null
          },
          include: {
            author: { select: { id: true, fullName: true, email: true } }
          }
        });

        await tx.enquiry.update({
          where: { id: enquiryId },
          data: { lastContactedAt: new Date() }
        });

        await recomputeEnquiryNextFollowUp(tx, enquiryId);
        return followUp;
      });

      await writeActivityLog({
        actorId: req.admin!.id,
        actorType: 'ADMIN',
        module: 'follow_ups',
        action: 'create_follow_up',
        entityType: 'EnquiryFollowUp',
        entityId: created.id,
        afterJson: {
          enquiryId,
          channel: created.channel,
          outcome: created.outcome,
          nextFollowUpAt: created.nextFollowUpAt
        },
        req
      });

      res.status(201).json({ data: created });
    } catch (err) {
      next(err);
    }
  }
);

adminFollowUpsRouter.patch(
  '/follow-ups/:id',
  requireAdminAuth,
  requirePermission('follow_ups:edit'),
  validateParams(followUpIdParamsSchema),
  validateBody(updateFollowUpSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const { id } = req.params as z.infer<typeof followUpIdParamsSchema>;
      const body = req.body as z.infer<typeof updateFollowUpSchema>;

      const existing = await prisma.enquiryFollowUp.findUnique({ where: { id } });
      if (!existing) {
        next(new AppError(404, 'FOLLOW_UP_NOT_FOUND', 'Follow-up not found'));
        return;
      }

      const updated = await prisma.$transaction(async (tx) => {
        const followUp = await tx.enquiryFollowUp.update({
          where: { id },
          data: {
            ...(body.notes !== undefined ? { notes: body.notes } : {}),
            ...(body.nextFollowUpAt !== undefined
              ? { nextFollowUpAt: body.nextFollowUpAt ? new Date(body.nextFollowUpAt) : null }
              : {}),
            ...(body.isCompleted !== undefined
              ? {
                  isCompleted: body.isCompleted,
                  completedAt: body.isCompleted ? new Date() : null
                }
              : {})
          },
          include: {
            author: { select: { id: true, fullName: true, email: true } }
          }
        });

        await recomputeEnquiryNextFollowUp(tx, existing.enquiryId);
        return followUp;
      });

      await writeActivityLog({
        actorId: req.admin!.id,
        actorType: 'ADMIN',
        module: 'follow_ups',
        action: 'update_follow_up',
        entityType: 'EnquiryFollowUp',
        entityId: id,
        beforeJson: {
          isCompleted: existing.isCompleted,
          nextFollowUpAt: existing.nextFollowUpAt
        },
        afterJson: {
          isCompleted: updated.isCompleted,
          nextFollowUpAt: updated.nextFollowUpAt
        },
        req
      });

      res.status(200).json({ data: updated });
    } catch (err) {
      next(err);
    }
  }
);

export { adminFollowUpsRouter };
