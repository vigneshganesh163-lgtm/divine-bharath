import { Router, type NextFunction, type Request, type Response } from 'express';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { getPrismaClient } from '../../../config/prisma';
import { AppError } from '../../../middleware/error.middleware';
import { requireAdminAuth } from '../../../middleware/adminAuth.middleware';
import { requirePermission } from '../../../middleware/permission.middleware';
import { validateParams, validateQuery } from '../../../middleware/validate.middleware';

const adminCustomersRouter = Router();

const listCustomersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120).optional()
});

const customerIdParamsSchema = z.object({
  id: z.string().uuid('Customer ID must be a valid UUID')
});

/**
 * GET /api/v1/admin/customers
 * Lists ONLY verified customer accounts (isPhoneVerified = true).
 * Unverified guest enquiries are strictly isolated and never auto-converted here.
 */
adminCustomersRouter.get(
  '/',
  requireAdminAuth,
  requirePermission('customers:view'),
  validateQuery(listCustomersQuerySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const { page, limit, search } = req.query as unknown as z.infer<
        typeof listCustomersQuerySchema
      >;

      const where: Prisma.CustomerWhereInput = {
        isPhoneVerified: true,
        ...(search
          ? {
              OR: [
                { fullName: { contains: search, mode: 'insensitive' } },
                { primaryPhoneE164: { contains: search, mode: 'insensitive' } },
                { email: { contains: search, mode: 'insensitive' } },
                { city: { contains: search, mode: 'insensitive' } }
              ]
            }
          : {})
      };

      const [total, customers, isolatedGuestEnquiriesCount] = await Promise.all([
        prisma.customer.count({ where }),
        prisma.customer.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
          select: {
            id: true,
            fullName: true,
            primaryPhoneE164: true,
            isPhoneVerified: true,
            email: true,
            isEmailVerified: true,
            city: true,
            preferredLanguage: true,
            isActive: true,
            privacyNoticeVersion: true,
            consentAcceptedAt: true,
            createdAt: true,
            updatedAt: true,
            _count: {
              select: { enquiries: true }
            },
            enquiries: {
              orderBy: { createdAt: 'desc' },
              take: 1,
              select: { createdAt: true, referenceCode: true }
            }
          }
        }),
        prisma.enquiry.count({
          where: { isGuestEnquiry: true, customerId: null }
        })
      ]);

      const formatted = customers.map((c) => ({
        id: c.id,
        fullName: c.fullName,
        primaryPhoneE164: c.primaryPhoneE164,
        isPhoneVerified: c.isPhoneVerified,
        email: c.email,
        isEmailVerified: c.isEmailVerified,
        city: c.city,
        preferredLanguage: c.preferredLanguage,
        isActive: c.isActive,
        privacyNoticeVersion: c.privacyNoticeVersion,
        consentAcceptedAt: c.consentAcceptedAt,
        enquiriesCount: c._count.enquiries,
        lastEnquiryAt: c.enquiries[0]?.createdAt ?? null,
        lastEnquiryReference: c.enquiries[0]?.referenceCode ?? null,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt
      }));

      res.status(200).json({
        data: formatted,
        meta: {
          page,
          limit,
          total,
          isolatedGuestEnquiriesCount
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/v1/admin/customers/:id
 * Returns verified customer details, related enquiries, and enquiry history.
 * Astrology birth details are NOT included here; view those via Enquiries with enquiries:view_astrology.
 */
adminCustomersRouter.get(
  '/:id',
  requireAdminAuth,
  requirePermission('customers:view'),
  validateParams(customerIdParamsSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const { id } = req.params as z.infer<typeof customerIdParamsSchema>;
      const customer = await prisma.customer.findFirst({
        where: { id, isPhoneVerified: true },
        select: {
          id: true,
          fullName: true,
          primaryPhoneE164: true,
          isPhoneVerified: true,
          email: true,
          isEmailVerified: true,
          city: true,
          preferredLanguage: true,
          isActive: true,
          privacyNoticeVersion: true,
          consentAcceptedAt: true,
          createdAt: true,
          updatedAt: true,
          enquiries: {
            orderBy: { createdAt: 'desc' },
            select: {
              id: true,
              referenceCode: true,
              status: true,
              priority: true,
              source: true,
              preferredLanguage: true,
              message: true,
              nextFollowUpAt: true,
              lastContactedAt: true,
              closedAt: true,
              createdAt: true,
              service: { select: { id: true, slug: true, name: true } },
              assignedTo: { select: { id: true, fullName: true, email: true } },
              _count: { select: { followUps: true, internalNotes: true } },
              statusHistory: {
                orderBy: { createdAt: 'desc' },
                take: 10,
                select: {
                  id: true,
                  fromStatus: true,
                  toStatus: true,
                  reason: true,
                  createdAt: true,
                  changedBy: { select: { id: true, fullName: true } }
                }
              }
            }
          }
        }
      });

      if (!customer) {
        next(new AppError(404, 'CUSTOMER_NOT_FOUND', 'Verified customer record not found'));
        return;
      }

      res.status(200).json({
        data: {
          ...customer,
          enquiries: customer.enquiries.map((enq) => ({
            id: enq.id,
            referenceCode: enq.referenceCode,
            status: enq.status,
            priority: enq.priority,
            source: enq.source,
            preferredLanguage: enq.preferredLanguage,
            message: enq.message,
            service: enq.service,
            assignedTo: enq.assignedTo,
            followUpsCount: enq._count.followUps,
            notesCount: enq._count.internalNotes,
            nextFollowUpAt: enq.nextFollowUpAt,
            lastContactedAt: enq.lastContactedAt,
            closedAt: enq.closedAt,
            createdAt: enq.createdAt,
            statusHistory: enq.statusHistory
          }))
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

export { adminCustomersRouter };
