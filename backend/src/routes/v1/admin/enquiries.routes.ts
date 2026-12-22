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
import {
  adminCreateGuestEnquirySchema,
  dateOnlyRegex,
  generateEnquiryReferenceCode
} from '../../../validation/enquiry.validation';

const adminEnquiriesRouter = Router();

const enquiryIdParamsSchema = z.object({
  id: z.string().uuid('Enquiry ID must be a valid UUID')
});

const listEnquiriesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120).optional(),
  serviceSlug: z.string().trim().max(120).optional(),
  status: z
    .enum(['NEW', 'ASSIGNED', 'CONTACTED', 'IN_PROGRESS', 'CONFIRMED', 'COMPLETED', 'CANCELLED'])
    .optional(),
  priority: z.enum(['LOW', 'NORMAL', 'HIGH', 'URGENT']).optional(),
  assignedToId: z.string().trim().max(40).optional(),
  isGuestEnquiry: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  dateFrom: z.string().regex(dateOnlyRegex, 'dateFrom must be YYYY-MM-DD').optional(),
  dateTo: z.string().regex(dateOnlyRegex, 'dateTo must be YYYY-MM-DD').optional()
});

const updateStatusSchema = z.object({
  status: z.enum([
    'NEW',
    'ASSIGNED',
    'CONTACTED',
    'IN_PROGRESS',
    'CONFIRMED',
    'COMPLETED',
    'CANCELLED'
  ]),
  priority: z.enum(['LOW', 'NORMAL', 'HIGH', 'URGENT']).optional(),
  reason: z.string().trim().max(500).optional()
});

const assignEnquirySchema = z.object({
  assignedToId: z.string().uuid('Assignee ID must be a valid UUID').nullable()
});

const createInternalNoteSchema = z.object({
  note: z.string().trim().min(1, 'Note cannot be empty').max(4000)
});

adminEnquiriesRouter.get(
  '/assignees',
  requireAdminAuth,
  requirePermission('enquiries:view'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const users = await prisma.adminUser.findMany({
        where: { isActive: true },
        orderBy: { fullName: 'asc' },
        select: { id: true, fullName: true, email: true }
      });

      res.status(200).json({ data: users });
    } catch (err) {
      next(err);
    }
  }
);

adminEnquiriesRouter.get(
  '/',
  requireAdminAuth,
  requirePermission('enquiries:view'),
  validateQuery(listEnquiriesQuerySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const {
        page,
        limit,
        search,
        serviceSlug,
        status,
        priority,
        assignedToId,
        isGuestEnquiry,
        dateFrom,
        dateTo
      } = req.query as unknown as z.infer<typeof listEnquiriesQuerySchema>;

      const where: Prisma.EnquiryWhereInput = {
        ...(status ? { status } : {}),
        ...(priority ? { priority } : {}),
        ...(isGuestEnquiry !== undefined ? { isGuestEnquiry } : {}),
        ...(serviceSlug ? { service: { slug: serviceSlug } } : {})
      };

      if (assignedToId === 'unassigned') {
        where.assignedToId = null;
      } else if (assignedToId) {
        where.assignedToId = assignedToId;
      }

      if (dateFrom || dateTo) {
        const createdAtFilter: Prisma.DateTimeFilter = {};
        if (dateFrom) {
          createdAtFilter.gte = new Date(`${dateFrom}T00:00:00.000Z`);
        }
        if (dateTo) {
          createdAtFilter.lte = new Date(`${dateTo}T23:59:59.999Z`);
        }
        where.createdAt = createdAtFilter;
      }

      if (search && search.length > 0) {
        where.OR = [
          { referenceCode: { contains: search, mode: 'insensitive' } },
          { guestFullName: { contains: search, mode: 'insensitive' } },
          { guestPhoneE164: { contains: search, mode: 'insensitive' } },
          { guestEmail: { contains: search, mode: 'insensitive' } },
          { customer: { fullName: { contains: search, mode: 'insensitive' } } },
          { customer: { primaryPhoneE164: { contains: search, mode: 'insensitive' } } },
          { customer: { email: { contains: search, mode: 'insensitive' } } }
        ];
      }

      const [total, items] = await Promise.all([
        prisma.enquiry.count({ where }),
        prisma.enquiry.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
          include: {
            service: { select: { id: true, slug: true, name: true } },
            customer: {
              select: {
                id: true,
                fullName: true,
                primaryPhoneE164: true,
                isPhoneVerified: true,
                email: true
              }
            },
            assignedTo: { select: { id: true, fullName: true, email: true } },
            astrologyDetail: { select: { id: true } },
            yogaWellnessDetail: { select: { id: true } },
            _count: { select: { followUps: true, internalNotes: true } }
          }
        })
      ]);

      const formatted = items.map((enq) => ({
        id: enq.id,
        referenceCode: enq.referenceCode,
        service: enq.service,
        isGuestEnquiry: enq.isGuestEnquiry,
        contactVerificationStatus: enq.contactVerificationStatus,
        guestContact: enq.isGuestEnquiry
          ? {
              fullName: enq.guestFullName,
              phoneE164: enq.guestPhoneE164,
              email: enq.guestEmail,
              city: enq.guestCity
            }
          : null,
        customer: enq.customer,
        source: enq.source,
        preferredLanguage: enq.preferredLanguage,
        message: enq.message,
        status: enq.status,
        priority: enq.priority,
        assignedTo: enq.assignedTo,
        hasAstrologyDetails: Boolean(enq.astrologyDetail),
        hasYogaWellnessDetails: Boolean(enq.yogaWellnessDetail),
        followUpsCount: enq._count.followUps,
        notesCount: enq._count.internalNotes,
        nextFollowUpAt: enq.nextFollowUpAt,
        createdAt: enq.createdAt,
        updatedAt: enq.updatedAt
      }));

      res.status(200).json({
        data: formatted,
        meta: { page, limit, total }
      });
    } catch (err) {
      next(err);
    }
  }
);

adminEnquiriesRouter.get(
  '/:id',
  requireAdminAuth,
  requirePermission('enquiries:view'),
  validateParams(enquiryIdParamsSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const { id } = req.params as z.infer<typeof enquiryIdParamsSchema>;
      const enquiry = await prisma.enquiry.findUnique({
        where: { id },
        include: {
          service: { select: { id: true, slug: true, name: true, status: true } },
          offering: { select: { id: true, slug: true, title: true } },
          customer: {
            select: {
              id: true,
              fullName: true,
              primaryPhoneE164: true,
              isPhoneVerified: true,
              email: true,
              city: true
            }
          },
          assignedTo: { select: { id: true, fullName: true, email: true } },
          astrologyDetail: true,
          yogaWellnessDetail: true,
          statusHistory: {
            orderBy: { createdAt: 'desc' },
            include: { changedBy: { select: { id: true, fullName: true, email: true } } }
          },
          internalNotes: {
            orderBy: { createdAt: 'desc' },
            include: { author: { select: { id: true, fullName: true, email: true } } }
          },
          followUps: {
            orderBy: { createdAt: 'desc' },
            include: { author: { select: { id: true, fullName: true, email: true } } }
          }
        }
      });

      if (!enquiry) {
        next(new AppError(404, 'ENQUIRY_NOT_FOUND', 'Enquiry not found'));
        return;
      }

      const canViewAstrology = req.admin!.permissions.includes('enquiries:view_astrology');
      const hasAstrologyDetails = Boolean(enquiry.astrologyDetail);

      if (hasAstrologyDetails && canViewAstrology) {
        await writeActivityLog({
          actorId: req.admin!.id,
          actorType: 'ADMIN',
          module: 'enquiries',
          action: 'view_astrology_details',
          entityType: 'Enquiry',
          entityId: enquiry.id,
          afterJson: { referenceCode: enquiry.referenceCode },
          req
        });
      }

      res.status(200).json({
        data: {
          id: enquiry.id,
          referenceCode: enquiry.referenceCode,
          service: enquiry.service,
          offering: enquiry.offering,
          isGuestEnquiry: enquiry.isGuestEnquiry,
          contactVerificationStatus: enquiry.contactVerificationStatus,
          guestContact: enquiry.isGuestEnquiry
            ? {
                fullName: enquiry.guestFullName,
                phoneE164: enquiry.guestPhoneE164,
                email: enquiry.guestEmail,
                city: enquiry.guestCity
              }
            : null,
          customer: enquiry.customer,
          source: enquiry.source,
          preferredLanguage: enquiry.preferredLanguage,
          message: enquiry.message,
          status: enquiry.status,
          priority: enquiry.priority,
          assignedTo: enquiry.assignedTo,
          nextFollowUpAt: enquiry.nextFollowUpAt,
          lastContactedAt: enquiry.lastContactedAt,
          closedAt: enquiry.closedAt,
          createdAt: enquiry.createdAt,
          updatedAt: enquiry.updatedAt,
          astrologyDetails:
            hasAstrologyDetails && canViewAstrology && enquiry.astrologyDetail
              ? {
                  consultationType: enquiry.astrologyDetail.consultationType,
                  birthDate: enquiry.astrologyDetail.birthDate.toISOString().slice(0, 10),
                  birthTime: enquiry.astrologyDetail.birthTime,
                  birthPlace: enquiry.astrologyDetail.birthPlace,
                  requestDescription: enquiry.astrologyDetail.requestDescription
                }
              : null,
          astrologyDetailsRestricted: hasAstrologyDetails && !canViewAstrology,
          yogaWellnessDetails: enquiry.yogaWellnessDetail
            ? {
                requestedProgram: enquiry.yogaWellnessDetail.requestedProgram,
                preferredSchedule: enquiry.yogaWellnessDetail.preferredSchedule,
                enquiryDescription: enquiry.yogaWellnessDetail.enquiryDescription
              }
            : null,
          statusHistory: enquiry.statusHistory,
          internalNotes: enquiry.internalNotes,
          followUps: enquiry.followUps
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

adminEnquiriesRouter.post(
  '/',
  requireAdminAuth,
  requirePermission('enquiries:create'),
  validateBody(adminCreateGuestEnquirySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const body = req.body as z.infer<typeof adminCreateGuestEnquirySchema>;
      const service = await prisma.service.findUnique({ where: { slug: body.serviceSlug } });

      if (!service) {
        next(new AppError(404, 'SERVICE_NOT_FOUND', `Service "${body.serviceSlug}" not found`));
        return;
      }

      if (!service.enquiryEnabled || service.status === 'HIDDEN') {
        next(
          new AppError(
            400,
            'SERVICE_ENQUIRIES_DISABLED',
            `Enquiries are currently disabled for service "${service.name}"`
          )
        );
        return;
      }

      const created = await prisma.$transaction(async (tx) => {
        const enquiry = await tx.enquiry.create({
          data: {
            referenceCode: generateEnquiryReferenceCode(service.slug),
            serviceId: service.id,
            customerId: null,
            isGuestEnquiry: true,
            contactVerificationStatus: 'UNVERIFIED',
            guestFullName: body.guestFullName,
            guestPhoneE164: body.guestPhoneE164,
            guestEmail: body.guestEmail ?? null,
            guestCity: body.guestCity ?? null,
            source: body.source,
            preferredLanguage: body.preferredLanguage,
            message: body.message ?? null,
            status: 'NEW',
            priority: body.priority,
            ...(body.astrologyDetails
              ? {
                  astrologyDetail: {
                    create: {
                      consultationType: body.astrologyDetails.consultationType ?? null,
                      birthDate: new Date(`${body.astrologyDetails.birthDate}T00:00:00.000Z`),
                      birthTime: body.astrologyDetails.birthTime ?? null,
                      birthPlace: body.astrologyDetails.birthPlace,
                      requestDescription: body.astrologyDetails.requestDescription ?? null
                    }
                  }
                }
              : {}),
            ...(body.yogaWellnessDetails
              ? {
                  yogaWellnessDetail: {
                    create: {
                      requestedProgram: body.yogaWellnessDetails.requestedProgram,
                      preferredSchedule: body.yogaWellnessDetails.preferredSchedule,
                      enquiryDescription: body.yogaWellnessDetails.enquiryDescription ?? null
                    }
                  }
                }
              : {})
          },
          include: {
            service: { select: { id: true, slug: true, name: true } },
            astrologyDetail: true,
            yogaWellnessDetail: true
          }
        });

        await tx.enquiryStatusHistory.create({
          data: {
            enquiryId: enquiry.id,
            fromStatus: null,
            toStatus: 'NEW',
            changedById: req.admin!.id,
            reason: 'Initial enquiry logged'
          }
        });

        return enquiry;
      });

      await writeActivityLog({
        actorId: req.admin!.id,
        actorType: 'ADMIN',
        module: 'enquiries',
        action: 'create_guest_enquiry',
        entityType: 'Enquiry',
        entityId: created.id,
        afterJson: {
          referenceCode: created.referenceCode,
          serviceSlug: service.slug,
          isGuestEnquiry: true
        },
        req
      });

      res.status(201).json({
        data: {
          id: created.id,
          referenceCode: created.referenceCode,
          service: created.service,
          isGuestEnquiry: created.isGuestEnquiry,
          contactVerificationStatus: created.contactVerificationStatus,
          customerId: created.customerId,
          guestContact: {
            fullName: created.guestFullName,
            phoneE164: created.guestPhoneE164,
            email: created.guestEmail,
            city: created.guestCity
          },
          status: created.status,
          priority: created.priority,
          hasAstrologyDetails: Boolean(created.astrologyDetail),
          hasYogaWellnessDetails: Boolean(created.yogaWellnessDetail),
          createdAt: created.createdAt
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

adminEnquiriesRouter.patch(
  '/:id/status',
  requireAdminAuth,
  requirePermission('enquiries:edit'),
  validateParams(enquiryIdParamsSchema),
  validateBody(updateStatusSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const { id } = req.params as z.infer<typeof enquiryIdParamsSchema>;
      const body = req.body as z.infer<typeof updateStatusSchema>;

      const existing = await prisma.enquiry.findUnique({ where: { id } });
      if (!existing) {
        next(new AppError(404, 'ENQUIRY_NOT_FOUND', 'Enquiry not found'));
        return;
      }

      const isTerminal = body.status === 'COMPLETED' || body.status === 'CANCELLED';

      const updated = await prisma.$transaction(async (tx) => {
        const enquiry = await tx.enquiry.update({
          where: { id },
          data: {
            status: body.status,
            ...(body.priority !== undefined ? { priority: body.priority } : {}),
            closedAt: isTerminal ? new Date() : null
          }
        });

        await tx.enquiryStatusHistory.create({
          data: {
            enquiryId: id,
            fromStatus: existing.status,
            toStatus: body.status,
            changedById: req.admin!.id,
            reason: body.reason ?? null
          }
        });

        return enquiry;
      });

      await writeActivityLog({
        actorId: req.admin!.id,
        actorType: 'ADMIN',
        module: 'enquiries',
        action: 'update_status',
        entityType: 'Enquiry',
        entityId: id,
        beforeJson: { status: existing.status, priority: existing.priority },
        afterJson: { status: updated.status, priority: updated.priority, reason: body.reason ?? null },
        req
      });

      res.status(200).json({
        data: {
          id: updated.id,
          referenceCode: updated.referenceCode,
          status: updated.status,
          priority: updated.priority,
          closedAt: updated.closedAt,
          updatedAt: updated.updatedAt
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

adminEnquiriesRouter.patch(
  '/:id/assign',
  requireAdminAuth,
  requirePermission('enquiries:manage'),
  validateParams(enquiryIdParamsSchema),
  validateBody(assignEnquirySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const { id } = req.params as z.infer<typeof enquiryIdParamsSchema>;
      const { assignedToId } = req.body as z.infer<typeof assignEnquirySchema>;

      const existing = await prisma.enquiry.findUnique({ where: { id } });
      if (!existing) {
        next(new AppError(404, 'ENQUIRY_NOT_FOUND', 'Enquiry not found'));
        return;
      }

      let assignee: { id: string; fullName: string; email: string } | null = null;
      if (assignedToId) {
        assignee = await prisma.adminUser.findFirst({
          where: { id: assignedToId, isActive: true },
          select: { id: true, fullName: true, email: true }
        });

        if (!assignee) {
          next(new AppError(404, 'ASSIGNEE_NOT_FOUND', 'Target active admin user not found'));
          return;
        }
      }

      const shouldAutoAdvance = existing.status === 'NEW' && assignedToId !== null;

      const updated = await prisma.$transaction(async (tx) => {
        const enquiry = await tx.enquiry.update({
          where: { id },
          data: {
            assignedToId,
            ...(shouldAutoAdvance ? { status: 'ASSIGNED' } : {})
          },
          include: {
            assignedTo: { select: { id: true, fullName: true, email: true } }
          }
        });

        if (shouldAutoAdvance) {
          await tx.enquiryStatusHistory.create({
            data: {
              enquiryId: id,
              fromStatus: 'NEW',
              toStatus: 'ASSIGNED',
              changedById: req.admin!.id,
              reason: `Assigned to ${assignee!.fullName}`
            }
          });
        }

        return enquiry;
      });

      await writeActivityLog({
        actorId: req.admin!.id,
        actorType: 'ADMIN',
        module: 'enquiries',
        action: assignedToId ? 'assign_enquiry' : 'unassign_enquiry',
        entityType: 'Enquiry',
        entityId: id,
        beforeJson: { assignedToId: existing.assignedToId, status: existing.status },
        afterJson: { assignedToId: updated.assignedToId, status: updated.status },
        req
      });

      res.status(200).json({
        data: {
          id: updated.id,
          referenceCode: updated.referenceCode,
          status: updated.status,
          assignedTo: updated.assignedTo,
          updatedAt: updated.updatedAt
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

adminEnquiriesRouter.post(
  '/:id/notes',
  requireAdminAuth,
  requirePermission('enquiries:edit'),
  validateParams(enquiryIdParamsSchema),
  validateBody(createInternalNoteSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const { id } = req.params as z.infer<typeof enquiryIdParamsSchema>;
      const { note } = req.body as z.infer<typeof createInternalNoteSchema>;

      const existing = await prisma.enquiry.findUnique({ where: { id }, select: { id: true } });
      if (!existing) {
        next(new AppError(404, 'ENQUIRY_NOT_FOUND', 'Enquiry not found'));
        return;
      }

      const createdNote = await prisma.enquiryInternalNote.create({
        data: {
          enquiryId: id,
          authorId: req.admin!.id,
          note
        },
        include: {
          author: { select: { id: true, fullName: true, email: true } }
        }
      });

      await writeActivityLog({
        actorId: req.admin!.id,
        actorType: 'ADMIN',
        module: 'enquiries',
        action: 'add_internal_note',
        entityType: 'EnquiryInternalNote',
        entityId: createdNote.id,
        afterJson: { enquiryId: id },
        req
      });

      res.status(201).json({ data: createdNote });
    } catch (err) {
      next(err);
    }
  }
);

export { adminEnquiriesRouter };
