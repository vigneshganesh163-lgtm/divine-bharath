import { Router, type NextFunction, type Request, type Response } from 'express';
import { Prisma } from '@prisma/client';
import type { z } from 'zod';
import { getPrismaClient } from '../../../config/prisma';
import { AppError } from '../../../middleware/error.middleware';
import {
  publicEnquiryIpRateLimiter,
  publicEnquiryPhoneRateLimiter
} from '../../../middleware/rateLimit.middleware';
import { validateBody } from '../../../middleware/validate.middleware';
import { writeActivityLog } from '../../../services/activityLog.service';
import {
  generateEnquiryReferenceCode,
  idempotencyKeyRegex,
  publicCreateEnquirySchema
} from '../../../validation/enquiry.validation';

const publicEnquiriesRouter = Router();

const MAX_PUBLIC_ENQUIRY_BYTES = 16 * 1024; // 16 KB strict payload ceiling for public enquiries
const DUPLICATE_WINDOW_MS = 60 * 1000; // 60 seconds accidental double-submit guard

function enforcePublicEnquirySizeLimit(req: Request, _res: Response, next: NextFunction): void {
  const contentLengthHeader = req.get('content-length');
  if (contentLengthHeader) {
    const declaredBytes = Number.parseInt(contentLengthHeader, 10);
    if (Number.isFinite(declaredBytes) && declaredBytes > MAX_PUBLIC_ENQUIRY_BYTES) {
      next(
        new AppError(
          413,
          'PAYLOAD_TOO_LARGE',
          'Enquiry request exceeds the maximum permitted payload size'
        )
      );
      return;
    }
  }

  if (req.body !== undefined) {
    const actualBytes = Buffer.byteLength(JSON.stringify(req.body), 'utf8');
    if (actualBytes > MAX_PUBLIC_ENQUIRY_BYTES) {
      next(
        new AppError(
          413,
          'PAYLOAD_TOO_LARGE',
          'Enquiry request exceeds the maximum permitted payload size'
        )
      );
      return;
    }
  }

  next();
}

function buildPublicConfirmation(enquiry: {
  referenceCode: string;
  status: string;
  createdAt: Date;
  service: { slug: string; name: string };
}, duplicate: boolean) {
  return {
    referenceCode: enquiry.referenceCode,
    serviceSlug: enquiry.service.slug,
    serviceName: enquiry.service.name,
    status: enquiry.status,
    submittedAt: enquiry.createdAt.toISOString(),
    duplicate
  };
}

/**
 * POST /api/v1/public/enquiries
 * Public visitor enquiry submission endpoint (no admin authentication required).
 * - Strict payload size guard (16 KB) & PostgreSQL-backed IP + phone rate limits
 * - Strict Zod validation (.strict() prevents mass assignment)
 * - Rejects hidden or enquiry-disabled services
 * - Isolates unverified guest contact details from verified Customer accounts
 * - Supports Idempotency-Key deduplication + short-window duplicate protection
 * - Never returns sensitive birth details or internal admin data
 */
publicEnquiriesRouter.post(
  '/',
  enforcePublicEnquirySizeLimit,
  publicEnquiryIpRateLimiter,
  validateBody(publicCreateEnquirySchema),
  publicEnquiryPhoneRateLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const rawIdempotencyKey = req.get('Idempotency-Key')?.trim();
      let idempotencyKey: string | null = null;
      if (rawIdempotencyKey && rawIdempotencyKey.length > 0) {
        if (!idempotencyKeyRegex.test(rawIdempotencyKey)) {
          next(
            new AppError(
              400,
              'INVALID_IDEMPOTENCY_KEY',
              'Idempotency-Key must be 8 to 100 alphanumeric, hyphen, underscore, or colon characters'
            )
          );
          return;
        }
        idempotencyKey = rawIdempotencyKey;
      }

      const body = req.body as z.infer<typeof publicCreateEnquirySchema>;

      // 1. Validate that the target service exists, is publicly visible, and accepts enquiries
      const service = await prisma.service.findFirst({
        where: {
          slug: body.serviceSlug,
          status: { not: 'HIDDEN' }
        },
        select: {
          id: true,
          slug: true,
          name: true,
          status: true,
          enquiryEnabled: true
        }
      });

      if (!service) {
        next(new AppError(404, 'SERVICE_NOT_FOUND', 'Selected service is not available'));
        return;
      }

      if (!service.enquiryEnabled) {
        next(
          new AppError(
            400,
            'SERVICE_ENQUIRY_DISABLED',
            'Enquiries are currently closed for this service'
          )
        );
        return;
      }

      // 2. Idempotency-Key lookup (prevents duplicate submissions on double-click or network retry)
      if (idempotencyKey) {
        const existingByKey = await prisma.enquiry.findUnique({
          where: { idempotencyKey },
          select: {
            referenceCode: true,
            status: true,
            createdAt: true,
            guestPhoneE164: true,
            service: { select: { slug: true, name: true } }
          }
        });

        if (existingByKey) {
          if (
            existingByKey.service.slug !== service.slug ||
            existingByKey.guestPhoneE164 !== body.guestPhoneE164
          ) {
            next(
              new AppError(
                409,
                'IDEMPOTENCY_KEY_CONFLICT',
                'Idempotency-Key was already used for a different enquiry'
              )
            );
            return;
          }

          res.status(200).json({
            data: buildPublicConfirmation(existingByKey, true)
          });
          return;
        }
      }

      // 3. Short-window accidental duplicate guard (even if no Idempotency-Key was sent)
      const normalizedMessage =
        body.message ??
        body.astrologyDetails?.requestDescription ??
        body.yogaWellnessDetails?.enquiryDescription ??
        null;

      const recentThreshold = new Date(Date.now() - DUPLICATE_WINDOW_MS);
      const recentDuplicate = await prisma.enquiry.findFirst({
        where: {
          serviceId: service.id,
          isGuestEnquiry: true,
          guestPhoneE164: body.guestPhoneE164,
          guestFullName: body.guestFullName,
          message: normalizedMessage,
          createdAt: { gte: recentThreshold }
        },
        orderBy: { createdAt: 'desc' },
        select: {
          referenceCode: true,
          status: true,
          createdAt: true,
          service: { select: { slug: true, name: true } }
        }
      });

      if (recentDuplicate) {
        res.status(409).json({
          error: {
            code: 'DUPLICATE_ENQUIRY',
            message: `This enquiry was already submitted moments ago (Reference: ${recentDuplicate.referenceCode}). Please wait before submitting again.`
          },
          data: buildPublicConfirmation(recentDuplicate, true)
        });
        return;
      }

      const referenceCode = generateEnquiryReferenceCode(service.slug);

      try {
        const created = await prisma.$transaction(async (tx) => {
          const enquiry = await tx.enquiry.create({
            data: {
              referenceCode,
              idempotencyKey,
              serviceId: service.id,
              customerId: null,
              isGuestEnquiry: true,
              contactVerificationStatus: 'UNVERIFIED',
              guestFullName: body.guestFullName,
              guestPhoneE164: body.guestPhoneE164,
              guestEmail: body.guestEmail ?? null,
              guestCity: body.guestCity ?? null,
              source: 'WEBSITE',
              preferredLanguage: body.preferredLanguage,
              message: normalizedMessage,
              status: 'NEW',
              priority: 'NORMAL',
              assignedToId: null,
              astrologyDetail: body.astrologyDetails
                ? {
                    create: {
                      consultationType: body.astrologyDetails.consultationType ?? null,
                      birthDate: new Date(`${body.astrologyDetails.birthDate}T00:00:00.000Z`),
                      birthTime: body.astrologyDetails.birthTime ?? null,
                      birthPlace: body.astrologyDetails.birthPlace,
                      requestDescription:
                        body.astrologyDetails.requestDescription ?? body.message ?? null
                    }
                  }
                : undefined,
              yogaWellnessDetail: body.yogaWellnessDetails
                ? {
                    create: {
                      requestedProgram: body.yogaWellnessDetails.requestedProgram,
                      preferredSchedule: body.yogaWellnessDetails.preferredSchedule,
                      enquiryDescription:
                        body.yogaWellnessDetails.enquiryDescription ?? body.message ?? null
                    }
                  }
                : undefined
            },
            select: {
              id: true,
              referenceCode: true,
              status: true,
              createdAt: true,
              service: { select: { slug: true, name: true } }
            }
          });

          await tx.enquiryStatusHistory.create({
            data: {
              enquiryId: enquiry.id,
              fromStatus: null,
              toStatus: 'NEW',
              changedById: null,
              reason: 'Submitted via public website'
            }
          });

          return enquiry;
        });

        await writeActivityLog({
          actorId: null,
          actorType: 'SYSTEM',
          module: 'enquiries',
          action: 'public_submit',
          entityType: 'Enquiry',
          entityId: created.id,
          afterJson: {
            referenceCode: created.referenceCode,
            serviceSlug: created.service.slug,
            source: 'WEBSITE',
            isGuestEnquiry: true
          },
          req
        });

        res.status(201).json({
          data: buildPublicConfirmation(created, false)
        });
      } catch (createErr) {
        // Handle concurrent race on unique idempotency_key cleanly
        if (
          idempotencyKey &&
          createErr instanceof Prisma.PrismaClientKnownRequestError &&
          createErr.code === 'P2002'
        ) {
          const raced = await prisma.enquiry.findUnique({
            where: { idempotencyKey },
            select: {
              referenceCode: true,
              status: true,
              createdAt: true,
              guestPhoneE164: true,
              service: { select: { slug: true, name: true } }
            }
          });

          if (
            raced &&
            raced.service.slug === service.slug &&
            raced.guestPhoneE164 === body.guestPhoneE164
          ) {
            res.status(200).json({
              data: buildPublicConfirmation(raced, true)
            });
            return;
          }
        }
        throw createErr;
      }
    } catch (err) {
      next(err);
    }
  }
);

export { publicEnquiriesRouter };
