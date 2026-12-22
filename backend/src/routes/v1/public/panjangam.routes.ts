import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { getPrismaClient } from '../../../config/prisma';
import { AppError } from '../../../middleware/error.middleware';
import { parseLocalDateParts } from '../../../modules/panjangam/astronomyEngineProvider';
import { getPublicPanjangam, serializeLocation } from '../../../modules/panjangam/coordinator.service';
import { DEFAULT_CALCULATION_PROFILE } from '../../../modules/panjangam/types';

const publicPanjangamRouter = Router();

const publicQuerySchema = z.object({
  location: z
    .string({ required_error: 'Location code is required. Select a city to view Daily Panjangam.' })
    .trim()
    .min(2, 'Location code is required')
    .max(32),
  date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must use YYYY-MM-DD format')
    .optional()
});

publicPanjangamRouter.get('/locations', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const prisma = getPrismaClient();
    if (!prisma) {
      next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
      return;
    }

    const locations = await prisma.panjangamLocation.findMany({
      where: { isActive: true },
      orderBy: [{ displayOrder: 'asc' }, { nameEn: 'asc' }]
    });

    res.status(200).json({
      data: locations.map((loc) => ({
        code: loc.code,
        nameEn: loc.nameEn,
        nameTa: loc.nameTa,
        state: loc.state,
        timezone: loc.timezone,
        latitude: loc.latitude,
        longitude: loc.longitude,
        displayOrder: loc.displayOrder
      })),
      meta: {
        total: locations.length,
        selectionPolicy: 'VISITOR_SELECTED',
        calculationProfile: DEFAULT_CALCULATION_PROFILE
      }
    });
  } catch (err) {
    next(err);
  }
});

publicPanjangamRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const prisma = getPrismaClient();
    if (!prisma) {
      next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
      return;
    }

    const rawLocation = typeof req.query.location === 'string' ? req.query.location.trim() : '';
    if (!rawLocation) {
      next(
        new AppError(
          400,
          'LOCATION_REQUIRED',
          'Query parameter "location" is required. Select a supported Tamil Nadu location.'
        )
      );
      return;
    }

    const parsed = publicQuerySchema.safeParse({
      location: rawLocation,
      date: typeof req.query.date === 'string' && req.query.date.trim() ? req.query.date.trim() : undefined
    });

    if (!parsed.success) {
      next(
        new AppError(
          400,
          'VALIDATION_ERROR',
          parsed.error.issues[0]?.message ?? 'Invalid Panjangam query parameters'
        )
      );
      return;
    }

    if (parsed.data.date) {
      try {
        parseLocalDateParts(parsed.data.date);
      } catch (err) {
        next(
          new AppError(
            400,
            'INVALID_DATE',
            err instanceof Error ? err.message : 'Invalid calendar date'
          )
        );
        return;
      }
    }

    const data = await getPublicPanjangam(prisma, {
      locationCode: parsed.data.location.toUpperCase(),
      dateLocal: parsed.data.date
    });

    res.status(200).json({ data });
  } catch (err) {
    next(err);
  }
});

export { publicPanjangamRouter, serializeLocation };
