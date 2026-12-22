import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { getPrismaClient } from '../../../config/prisma';
import { AppError } from '../../../middleware/error.middleware';
import { validateParams } from '../../../middleware/validate.middleware';

const publicServicesRouter = Router();

const FUNCTIONAL_RELEASE1_SLUGS = new Set(['astrology', 'yoga-wellness']);

const serviceSlugParamsSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .regex(/^[a-z0-9-]+$/, 'Invalid service slug')
});

function getEnquirySchemaType(slug: string): 'ASTROLOGY' | 'YOGA_WELLNESS' | 'STANDARD' {
  if (slug === 'astrology') return 'ASTROLOGY';
  if (slug === 'yoga-wellness') return 'YOGA_WELLNESS';
  return 'STANDARD';
}

interface PublicServiceRecord {
  slug: string;
  name: string;
  shortDescription: string;
  introContent: string | null;
  status: string;
  enquiryEnabled: boolean;
  publicExperienceType: string;
  externalPagePath: string | null;
  displayOrder: number;
  offerings: {
    slug: string;
    title: string;
    offeringType: string;
    description: string | null;
    deliveryMode: string;
    durationLabel: string | null;
    scheduleText: string | null;
    displayOrder: number;
  }[];
}

function toPublicServicePayload(service: PublicServiceRecord) {
  return {
    slug: service.slug,
    name: service.name,
    shortDescription: service.shortDescription,
    introContent: service.introContent,
    status: service.status,
    enquiryEnabled: service.enquiryEnabled,
    publicExperienceType: service.publicExperienceType,
    externalPagePath: service.externalPagePath,
    displayOrder: service.displayOrder,
    isFunctionalRelease1:
      FUNCTIONAL_RELEASE1_SLUGS.has(service.slug) && service.status === 'ACTIVE',
    enquirySchemaType: getEnquirySchemaType(service.slug),
    offerings: service.offerings
  };
}

/**
 * GET /api/v1/public/services
 * Read-only public catalogue of visible Divine Bharat official services.
 * Never exposes HIDDEN services, internal admin IDs, enquiry counts, or PII.
 */
publicServicesRouter.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const prisma = getPrismaClient();
    if (!prisma) {
      next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
      return;
    }

    const services = await prisma.service.findMany({
      where: {
        status: { not: 'HIDDEN' }
      },
      orderBy: { displayOrder: 'asc' },
      select: {
        slug: true,
        name: true,
        shortDescription: true,
        introContent: true,
        status: true,
        enquiryEnabled: true,
        publicExperienceType: true,
        externalPagePath: true,
        displayOrder: true,
        offerings: {
          where: { isActive: true },
          orderBy: { displayOrder: 'asc' },
          select: {
            slug: true,
            title: true,
            offeringType: true,
            description: true,
            deliveryMode: true,
            durationLabel: true,
            scheduleText: true,
            displayOrder: true
          }
        }
      }
    });

    res.setHeader('Cache-Control', 'public, max-age=60');
    res.status(200).json({
      data: services.map(toPublicServicePayload),
      meta: {
        total: services.length
      }
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/v1/public/services/:slug
 * Read-only detail for a single publicly visible official service.
 * Returns 404 for unknown or HIDDEN services.
 */
publicServicesRouter.get(
  '/:slug',
  validateParams(serviceSlugParamsSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const { slug } = req.params as z.infer<typeof serviceSlugParamsSchema>;
      const service = await prisma.service.findFirst({
        where: {
          slug,
          status: { not: 'HIDDEN' }
        },
        select: {
          slug: true,
          name: true,
          shortDescription: true,
          introContent: true,
          status: true,
          enquiryEnabled: true,
          publicExperienceType: true,
          externalPagePath: true,
          displayOrder: true,
          offerings: {
            where: { isActive: true },
            orderBy: { displayOrder: 'asc' },
            select: {
              slug: true,
              title: true,
              offeringType: true,
              description: true,
              deliveryMode: true,
              durationLabel: true,
              scheduleText: true,
              displayOrder: true
            }
          }
        }
      });

      if (!service) {
        next(new AppError(404, 'SERVICE_NOT_FOUND', 'Requested service is not available'));
        return;
      }

      res.setHeader('Cache-Control', 'public, max-age=60');
      res.status(200).json({
        data: toPublicServicePayload(service)
      });
    } catch (err) {
      next(err);
    }
  }
);

export { publicServicesRouter };
