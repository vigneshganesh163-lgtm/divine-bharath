import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { getPrismaClient } from '../../../config/prisma';
import { AppError } from '../../../middleware/error.middleware';
import { requireAdminAuth } from '../../../middleware/adminAuth.middleware';
import { requirePermission } from '../../../middleware/permission.middleware';
import { validateBody, validateParams } from '../../../middleware/validate.middleware';
import { writeActivityLog } from '../../../services/activityLog.service';

const adminServicesRouter = Router();

const FUNCTIONAL_R1_SERVICE_SLUGS = new Set(['astrology', 'yoga-wellness']);

const serviceIdParamsSchema = z.object({
  id: z.string().uuid('Service ID must be a valid UUID')
});

const updateServiceSchema = z
  .object({
    shortDescription: z.string().trim().min(10).max(500).optional(),
    introContent: z.string().trim().max(4000).nullable().optional(),
    status: z.enum(['ACTIVE', 'ENQUIRY_ONLY', 'COMING_SOON', 'HIDDEN']).optional(),
    enquiryEnabled: z.boolean().optional(),
    displayOrder: z.number().int().min(1).max(100).optional()
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one updatable service field must be provided'
  });

const reorderServicesSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.string().uuid(),
        displayOrder: z.number().int().min(1).max(100)
      })
    )
    .min(1)
    .max(50)
});

function formatService(svc: {
  id: string;
  slug: string;
  name: string;
  shortDescription: string;
  introContent: string | null;
  status: string;
  enquiryEnabled: boolean;
  publicExperienceType: string;
  externalPagePath: string | null;
  displayOrder: number;
  updatedAt: Date;
  _count?: { offerings: number; enquiries: number };
}) {
  return {
    id: svc.id,
    slug: svc.slug,
    name: svc.name,
    shortDescription: svc.shortDescription,
    introContent: svc.introContent,
    status: svc.status,
    enquiryEnabled: svc.enquiryEnabled,
    isPubliclyVisible: svc.status !== 'HIDDEN',
    isRelease1Functional: FUNCTIONAL_R1_SERVICE_SLUGS.has(svc.slug),
    publicExperienceType: svc.publicExperienceType,
    externalPagePath: svc.externalPagePath,
    displayOrder: svc.displayOrder,
    offeringsCount: svc._count?.offerings ?? 0,
    enquiriesCount: svc._count?.enquiries ?? 0,
    updatedAt: svc.updatedAt
  };
}

adminServicesRouter.get(
  '/',
  requireAdminAuth,
  requirePermission('service_management:view'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const services = await prisma.service.findMany({
        orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
        include: {
          _count: {
            select: {
              offerings: true,
              enquiries: true
            }
          }
        }
      });

      const formatted = services.map(formatService);
      res.status(200).json({
        data: formatted,
        meta: { total: formatted.length }
      });
    } catch (err) {
      next(err);
    }
  }
);

adminServicesRouter.put(
  '/reorder',
  requireAdminAuth,
  requirePermission('service_management:manage'),
  validateBody(reorderServicesSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const { items } = req.body as z.infer<typeof reorderServicesSchema>;
      const uniqueIds = new Set(items.map((i) => i.id));
      if (uniqueIds.size !== items.length) {
        next(new AppError(400, 'DUPLICATE_SERVICE_IDS', 'Duplicate service IDs in reorder payload'));
        return;
      }

      const existing = await prisma.service.findMany({
        where: { id: { in: Array.from(uniqueIds) } },
        select: { id: true, slug: true, displayOrder: true }
      });

      if (existing.length !== uniqueIds.size) {
        next(new AppError(404, 'SERVICE_NOT_FOUND', 'One or more service IDs were not found'));
        return;
      }

      await prisma.$transaction(
        items.map((item) =>
          prisma.service.update({
            where: { id: item.id },
            data: { displayOrder: item.displayOrder }
          })
        )
      );

      await writeActivityLog({
        actorId: req.admin!.id,
        actorType: 'ADMIN',
        module: 'service_management',
        action: 'reorder_services',
        entityType: 'Service',
        beforeJson: existing.map((s) => ({ slug: s.slug, displayOrder: s.displayOrder })),
        afterJson: items.map((i) => ({ id: i.id, displayOrder: i.displayOrder })),
        req
      });

      const updated = await prisma.service.findMany({
        orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
        include: {
          _count: { select: { offerings: true, enquiries: true } }
        }
      });

      res.status(200).json({
        data: updated.map(formatService),
        meta: { total: updated.length }
      });
    } catch (err) {
      next(err);
    }
  }
);

adminServicesRouter.get(
  '/:id',
  requireAdminAuth,
  requirePermission('service_management:view'),
  validateParams(serviceIdParamsSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const { id } = req.params as z.infer<typeof serviceIdParamsSchema>;
      const service = await prisma.service.findUnique({
        where: { id },
        include: {
          offerings: { orderBy: { displayOrder: 'asc' } },
          _count: { select: { offerings: true, enquiries: true } }
        }
      });

      if (!service) {
        next(new AppError(404, 'SERVICE_NOT_FOUND', 'Service not found'));
        return;
      }

      res.status(200).json({
        data: {
          ...formatService(service),
          offerings: service.offerings
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

adminServicesRouter.patch(
  '/:id',
  requireAdminAuth,
  validateParams(serviceIdParamsSchema),
  validateBody(updateServiceSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const { id } = req.params as z.infer<typeof serviceIdParamsSchema>;
      const body = req.body as z.infer<typeof updateServiceSchema>;
      const perms = new Set(req.admin!.permissions);

      const touchesCopy =
        body.shortDescription !== undefined || body.introContent !== undefined;
      const touchesAvailability =
        body.status !== undefined ||
        body.enquiryEnabled !== undefined ||
        body.displayOrder !== undefined;

      if (touchesCopy && !perms.has('service_management:edit') && !perms.has('service_management:manage')) {
        next(
          new AppError(
            403,
            'INSUFFICIENT_PERMISSIONS',
            'You do not have permission to edit service content'
          )
        );
        return;
      }

      if (touchesAvailability && !perms.has('service_management:manage')) {
        next(
          new AppError(
            403,
            'INSUFFICIENT_PERMISSIONS',
            'You do not have permission to manage service visibility, status, or ordering'
          )
        );
        return;
      }

      const existing = await prisma.service.findUnique({ where: { id } });
      if (!existing) {
        next(new AppError(404, 'SERVICE_NOT_FOUND', 'Service not found'));
        return;
      }

      const nextStatus = body.status ?? existing.status;
      const nextEnquiryEnabled = body.enquiryEnabled ?? existing.enquiryEnabled;

      // Preserve Release 1 scope rule: only Astrology and Yoga & Wellness may be ACTIVE in R1
      if (nextStatus === 'ACTIVE' && !FUNCTIONAL_R1_SERVICE_SLUGS.has(existing.slug)) {
        next(
          new AppError(
            400,
            'RELEASE1_FUNCTIONAL_SCOPE_LOCKED',
            `Only Astrology and Yoga & Wellness can be set to ACTIVE in Release 1. "${existing.name}" supports ENQUIRY_ONLY, COMING_SOON, or HIDDEN.`
          )
        );
        return;
      }

      // Enforce authoritative (status, enquiryEnabled) consistency rules
      if (nextStatus === 'ENQUIRY_ONLY' && !nextEnquiryEnabled) {
        next(
          new AppError(
            400,
            'INVALID_SERVICE_STATE',
            'Services with status ENQUIRY_ONLY must have enquiryEnabled set to true'
          )
        );
        return;
      }
      if (nextStatus === 'HIDDEN' && nextEnquiryEnabled) {
        next(
          new AppError(
            400,
            'INVALID_SERVICE_STATE',
            'Services with status HIDDEN must have enquiryEnabled set to false'
          )
        );
        return;
      }

      const updated = await prisma.service.update({
        where: { id },
        data: {
          ...(body.shortDescription !== undefined ? { shortDescription: body.shortDescription } : {}),
          ...(body.introContent !== undefined ? { introContent: body.introContent } : {}),
          ...(body.status !== undefined ? { status: body.status } : {}),
          ...(body.enquiryEnabled !== undefined ? { enquiryEnabled: body.enquiryEnabled } : {}),
          ...(body.displayOrder !== undefined ? { displayOrder: body.displayOrder } : {})
        },
        include: {
          _count: { select: { offerings: true, enquiries: true } }
        }
      });

      await writeActivityLog({
        actorId: req.admin!.id,
        actorType: 'ADMIN',
        module: 'service_management',
        action: 'update_service',
        entityType: 'Service',
        entityId: updated.id,
        beforeJson: {
          slug: existing.slug,
          status: existing.status,
          enquiryEnabled: existing.enquiryEnabled,
          displayOrder: existing.displayOrder,
          shortDescription: existing.shortDescription
        },
        afterJson: {
          slug: updated.slug,
          status: updated.status,
          enquiryEnabled: updated.enquiryEnabled,
          displayOrder: updated.displayOrder,
          shortDescription: updated.shortDescription
        },
        req
      });

      res.status(200).json({ data: formatService(updated) });
    } catch (err) {
      next(err);
    }
  }
);

export { adminServicesRouter };
