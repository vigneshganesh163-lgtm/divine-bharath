import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { getPrismaClient } from '../../../config/prisma';
import { AppError } from '../../../middleware/error.middleware';
import { requireAdminAuth } from '../../../middleware/adminAuth.middleware';
import { requirePermission } from '../../../middleware/permission.middleware';
import { validateBody } from '../../../middleware/validate.middleware';
import { parseLocalDateParts } from '../../../modules/panjangam/astronomyEngineProvider';
import {
  activatePublicationOverride,
  applyOverrideToPayload,
  calculateAndPersistPanjangam,
  formatUtcDateOnly,
  promoteCalculationResult,
  publishDraftCalculationResult,
  revertPublicationOverride,
  serializeAdminActor,
  serializeLocation,
  syncRollingPanjangamWindow,
  toUtcDateOnly
} from '../../../modules/panjangam/coordinator.service';
import {
  DEFAULT_CALCULATION_PROFILE,
  type PanjangamCalculationPayload,
  type PanjangamOverridePayload
} from '../../../modules/panjangam/types';
import { writeActivityLog } from '../../../services/activityLog.service';

const adminPanjangamRouter = Router();

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;
const hhmmRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

const bilingualSchema = z
  .object({
    en: z.string().trim().min(1).max(120),
    ta: z.string().trim().min(1).max(120)
  })
  .strict();

const timeWindowOverrideSchema = z
  .object({
    startLocalHHMM: z.string().regex(hhmmRegex, 'Use 24-hour HH:MM format'),
    endLocalHHMM: z.string().regex(hhmmRegex, 'Use 24-hour HH:MM format')
  })
  .strict();

const recalculateSchema = z.discriminatedUnion('mode', [
  z
    .object({
      mode: z.literal('SINGLE'),
      date: z.string().trim().regex(isoDateRegex, 'Date must be YYYY-MM-DD'),
      locationCode: z.string().trim().min(2).max(32),
      force: z.boolean().optional().default(false),
      adminRequestId: z.string().trim().min(4).max(120).optional(),
      reason: z.string().trim().min(3).max(500).optional()
    })
    .strict(),
  z
    .object({
      mode: z.literal('ROLLING_WINDOW'),
      daysBack: z.number().int().min(0).max(7).optional().default(1),
      daysAhead: z.number().int().min(0).max(30).optional().default(14),
      locationCode: z.string().trim().min(2).max(32).optional(),
      force: z.boolean().optional().default(false),
      reason: z.string().trim().min(3).max(500).optional()
    })
    .strict()
]);

const publishDraftSchema = z
  .object({
    reason: z.string().trim().min(5, 'Audit reason must be at least 5 characters').max(500)
  })
  .strict();

const promoteSchema = z
  .object({
    resultId: z.string().uuid('Valid calculation result ID is required'),
    expectedVersion: z.number().int().min(1),
    reason: z.string().trim().min(5, 'Audit reason must be at least 5 characters').max(500),
    allowHistoricalRollback: z.boolean().optional().default(false)
  })
  .strict();

const overridePayloadSchema = z
  .object({
    sunriseLocalHHMM: z.string().regex(hhmmRegex, 'Use 24-hour HH:MM format').optional(),
    sunsetLocalHHMM: z.string().regex(hhmmRegex, 'Use 24-hour HH:MM format').optional(),
    tithiLabel: bilingualSchema.optional(),
    tithiEndsAtLocalHHMM: z.string().regex(hhmmRegex, 'Use 24-hour HH:MM format').optional(),
    nakshatraLabel: bilingualSchema.optional(),
    nakshatraEndsAtLocalHHMM: z.string().regex(hhmmRegex, 'Use 24-hour HH:MM format').optional(),
    yogaLabel: bilingualSchema.optional(),
    yogaEndsAtLocalHHMM: z.string().regex(hhmmRegex, 'Use 24-hour HH:MM format').optional(),
    karanaLabel: bilingualSchema.optional(),
    karanaEndsAtLocalHHMM: z.string().regex(hhmmRegex, 'Use 24-hour HH:MM format').optional(),
    rahuKalam: timeWindowOverrideSchema.optional(),
    yamagandam: timeWindowOverrideSchema.optional(),
    gulikai: timeWindowOverrideSchema.optional(),
    editorialNoteEn: z.string().trim().min(1).max(400).optional(),
    editorialNoteTa: z.string().trim().min(1).max(400).optional()
  })
  .strict()
  .refine((val) => Object.keys(val).length > 0, {
    message: 'At least one override field must be provided'
  });

const createOverrideSchema = z
  .object({
    expectedVersion: z.number().int().min(1),
    reason: z.string().trim().min(5, 'Override reason must be at least 5 characters').max(500),
    overridePayload: overridePayloadSchema
  })
  .strict();

const revertOverrideSchema = z
  .object({
    expectedVersion: z.number().int().min(1),
    reason: z.string().trim().min(5, 'Reversion reason must be at least 5 characters').max(500)
  })
  .strict();

const uuidParamSchema = z.string().uuid('Invalid publication ID');

adminPanjangamRouter.get(
  '/locations',
  requireAdminAuth,
  requirePermission('daily_panjangam:view'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const locations = await prisma.panjangamLocation.findMany({
        orderBy: [{ displayOrder: 'asc' }, { nameEn: 'asc' }]
      });

      res.status(200).json({
        data: locations.map(serializeLocation)
      });
    } catch (err) {
      next(err);
    }
  }
);

adminPanjangamRouter.get(
  '/drafts',
  requireAdminAuth,
  requirePermission('daily_panjangam:view'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const locationCode =
        typeof req.query.locationCode === 'string' && req.query.locationCode.trim()
          ? req.query.locationCode.trim().toUpperCase()
          : undefined;
      const fromDate =
        typeof req.query.fromDate === 'string' && isoDateRegex.test(req.query.fromDate.trim())
          ? req.query.fromDate.trim()
          : undefined;
      const toDate =
        typeof req.query.toDate === 'string' && isoDateRegex.test(req.query.toDate.trim())
          ? req.query.toDate.trim()
          : undefined;

      const page = Math.max(1, Number(req.query.page ?? 1) || 1);
      const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize ?? 25) || 25));

      const dateFilter =
        fromDate || toDate
          ? {
              panjangamDate: {
                ...(fromDate ? { gte: toUtcDateOnly(fromDate) } : {}),
                ...(toDate ? { lte: toUtcDateOnly(toDate) } : {})
              }
            }
          : {};

      const locationFilter = locationCode ? { location: { code: locationCode } } : {};

      const [existingPublications, succeededRuns] = await Promise.all([
        prisma.dailyPanjangamPublication.findMany({
          where: {
            calculationProfile: DEFAULT_CALCULATION_PROFILE,
            ...locationFilter,
            ...dateFilter
          },
          select: {
            panjangamDate: true,
            locationId: true,
            calculationProfile: true
          }
        }),
        prisma.panjangamCalculationResult.findMany({
          where: {
            calculationProfile: DEFAULT_CALCULATION_PROFILE,
            status: 'SUCCEEDED',
            ...locationFilter,
            ...dateFilter
          },
          include: {
            location: true,
            triggeredBy: { select: { id: true, fullName: true, email: true } }
          },
          orderBy: [
            { panjangamDate: 'asc' },
            { location: { displayOrder: 'asc' } },
            { fencingToken: 'desc' },
            { calculatedAt: 'desc' }
          ]
        })
      ]);

      const publishedKeys = new Set(
        existingPublications.map(
          (p) => `${formatUtcDateOnly(p.panjangamDate)}:${p.locationId}:${p.calculationProfile}`
        )
      );

      // Keep the latest SUCCEEDED draft candidate for each unpublished (date, location, profile) slot
      const latestDraftBySlot = new Map<string, (typeof succeededRuns)[number]>();
      for (const run of succeededRuns) {
        const key = `${formatUtcDateOnly(run.panjangamDate)}:${run.locationId}:${run.calculationProfile}`;
        if (publishedKeys.has(key) || latestDraftBySlot.has(key)) {
          continue;
        }
        latestDraftBySlot.set(key, run);
      }

      const allDrafts = Array.from(latestDraftBySlot.values());
      const total = allDrafts.length;
      const paged = allDrafts.slice((page - 1) * pageSize, page * pageSize);

      const data = paged.map((run) => {
        const payload = run.payloadJson as unknown as PanjangamCalculationPayload;
        return {
          resultId: run.id,
          date: formatUtcDateOnly(run.panjangamDate),
          calculationProfile: run.calculationProfile,
          status: run.status,
          engineName: run.engineName,
          engineVersion: run.engineVersion,
          ephemerisVersion: run.ephemerisVersion,
          fencingToken: run.fencingToken.toString(),
          triggerSource: run.triggerSource,
          triggeredBy: serializeAdminActor(run.triggeredBy),
          calculatedAt: run.calculatedAt.toISOString(),
          location: serializeLocation(run.location),
          summary: {
            vara: payload.vara,
            sunriseLocalHHMM: payload.sunrise.localHHMM,
            sunsetLocalHHMM: payload.sunset.localHHMM,
            tithi: payload.tithi.label,
            nakshatra: payload.nakshatra.label,
            yoga: payload.yoga.label,
            karana: payload.karana.label,
            rahuKalam: payload.timings.rahuKalam
          }
        };
      });

      res.status(200).json({
        data,
        meta: {
          page,
          pageSize,
          total,
          totalPages: Math.max(1, Math.ceil(total / pageSize))
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

adminPanjangamRouter.post(
  '/results/:resultId/publish',
  requireAdminAuth,
  requirePermission('daily_panjangam:publish'),
  validateBody(publishDraftSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const idCheck = uuidParamSchema.safeParse(req.params.resultId);
      if (!idCheck.success) {
        next(new AppError(400, 'INVALID_ID', 'Invalid calculation result ID'));
        return;
      }

      const body = req.body as z.infer<typeof publishDraftSchema>;
      const outcome = await publishDraftCalculationResult(prisma, {
        resultId: idCheck.data,
        reason: body.reason,
        actorId: req.admin!.id
      });

      await writeActivityLog({
        actorId: req.admin!.id,
        actorType: 'ADMIN',
        module: 'daily_panjangam',
        action: 'publish_draft_result',
        entityType: 'DailyPanjangamPublication',
        entityId: outcome.publication.id,
        afterJson: {
          activeResultId: outcome.publication.activeResultId,
          date: formatUtcDateOnly(outcome.publication.panjangamDate),
          locationId: outcome.publication.locationId,
          version: outcome.publication.version,
          reason: body.reason
        },
        req
      });

      res.status(201).json({
        data: {
          id: outcome.publication.id,
          date: formatUtcDateOnly(outcome.publication.panjangamDate),
          version: outcome.publication.version,
          activeResultId: outcome.publication.activeResultId,
          lastAppliedFencingToken: outcome.publication.lastAppliedFencingToken.toString(),
          publishedAt: outcome.publication.publishedAt.toISOString()
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

adminPanjangamRouter.get(
  '/publications',
  requireAdminAuth,
  requirePermission('daily_panjangam:view'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const locationCode =
        typeof req.query.locationCode === 'string' && req.query.locationCode.trim()
          ? req.query.locationCode.trim().toUpperCase()
          : undefined;
      const fromDate =
        typeof req.query.fromDate === 'string' && isoDateRegex.test(req.query.fromDate.trim())
          ? req.query.fromDate.trim()
          : undefined;
      const toDate =
        typeof req.query.toDate === 'string' && isoDateRegex.test(req.query.toDate.trim())
          ? req.query.toDate.trim()
          : undefined;
      const overriddenOnly = req.query.overriddenOnly === 'true';

      const page = Math.max(1, Number(req.query.page ?? 1) || 1);
      const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize ?? 25) || 25));

      const where = {
        calculationProfile: DEFAULT_CALCULATION_PROFILE,
        ...(locationCode ? { location: { code: locationCode } } : {}),
        ...(fromDate || toDate
          ? {
              panjangamDate: {
                ...(fromDate ? { gte: toUtcDateOnly(fromDate) } : {}),
                ...(toDate ? { lte: toUtcDateOnly(toDate) } : {})
              }
            }
          : {}),
        ...(overriddenOnly ? { activeOverrideId: { not: null } } : {})
      };

      const [total, rows] = await Promise.all([
        prisma.dailyPanjangamPublication.count({ where }),
        prisma.dailyPanjangamPublication.findMany({
          where,
          include: {
            location: true,
            activeResult: true,
            activeOverride: {
              include: {
                createdBy: { select: { id: true, fullName: true, email: true } }
              }
            }
          },
          orderBy: [{ panjangamDate: 'asc' }, { location: { displayOrder: 'asc' } }],
          skip: (page - 1) * pageSize,
          take: pageSize
        })
      ]);

      const data = rows.map((row) => {
        const basePayload = row.activeResult.payloadJson as unknown as PanjangamCalculationPayload;
        const overridePayload =
          row.activeOverride && row.activeOverride.status === 'APPROVED'
            ? (row.activeOverride.overridePayloadJson as unknown as PanjangamOverridePayload)
            : null;
        const merged = applyOverrideToPayload(basePayload, overridePayload);

        return {
          id: row.id,
          date: formatUtcDateOnly(row.panjangamDate),
          calculationProfile: row.calculationProfile,
          version: row.version,
          lastAppliedFencingToken: row.lastAppliedFencingToken.toString(),
          publishedAt: row.publishedAt.toISOString(),
          updatedAt: row.updatedAt.toISOString(),
          isOverridden: Boolean(overridePayload),
          location: serializeLocation(row.location),
          activeResult: {
            id: row.activeResult.id,
            engineName: row.activeResult.engineName,
            engineVersion: row.activeResult.engineVersion,
            ephemerisVersion: row.activeResult.ephemerisVersion,
            status: row.activeResult.status,
            fencingToken: row.activeResult.fencingToken.toString(),
            calculatedAt: row.activeResult.calculatedAt.toISOString()
          },
          summary: {
            vara: merged.payload.vara,
            sunriseLocalHHMM: merged.payload.sunrise.localHHMM,
            sunsetLocalHHMM: merged.payload.sunset.localHHMM,
            tithi: merged.payload.tithi.label,
            nakshatra: merged.payload.nakshatra.label,
            yoga: merged.payload.yoga.label,
            karana: merged.payload.karana.label,
            rahuKalam: merged.payload.timings.rahuKalam
          },
          activeOverride: row.activeOverride
            ? {
                id: row.activeOverride.id,
                reason: row.activeOverride.reason,
                createdAt: row.activeOverride.createdAt.toISOString(),
                createdBy: serializeAdminActor(row.activeOverride.createdBy)
              }
            : null
        };
      });

      res.status(200).json({
        data,
        meta: {
          page,
          pageSize,
          total,
          totalPages: Math.max(1, Math.ceil(total / pageSize))
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

adminPanjangamRouter.get(
  '/publications/:id',
  requireAdminAuth,
  requirePermission('daily_panjangam:view'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const idCheck = uuidParamSchema.safeParse(req.params.id);
      if (!idCheck.success) {
        next(new AppError(400, 'INVALID_ID', 'Invalid publication ID'));
        return;
      }

      const pub = await prisma.dailyPanjangamPublication.findUnique({
        where: { id: idCheck.data },
        include: {
          location: true,
          activeResult: {
            include: {
              triggeredBy: { select: { id: true, fullName: true, email: true } }
            }
          },
          activeOverride: {
            include: {
              createdBy: { select: { id: true, fullName: true, email: true } },
              revertedBy: { select: { id: true, fullName: true, email: true } }
            }
          },
          overrides: {
            include: {
              createdBy: { select: { id: true, fullName: true, email: true } },
              revertedBy: { select: { id: true, fullName: true, email: true } }
            },
            orderBy: { createdAt: 'desc' }
          },
          events: {
            include: {
              actor: { select: { id: true, fullName: true, email: true } }
            },
            orderBy: { createdAt: 'desc' },
            take: 50
          }
        }
      });

      if (!pub) {
        next(new AppError(404, 'PUBLICATION_NOT_FOUND', 'Daily Panjangam publication not found'));
        return;
      }

      const calculationHistory = await prisma.panjangamCalculationResult.findMany({
        where: {
          panjangamDate: pub.panjangamDate,
          locationId: pub.locationId,
          calculationProfile: pub.calculationProfile
        },
        include: {
          triggeredBy: { select: { id: true, fullName: true, email: true } }
        },
        orderBy: [{ fencingToken: 'desc' }, { calculatedAt: 'desc' }],
        take: 30
      });

      const basePayload = pub.activeResult.payloadJson as unknown as PanjangamCalculationPayload;
      const overridePayload =
        pub.activeOverride && pub.activeOverride.status === 'APPROVED'
          ? (pub.activeOverride.overridePayloadJson as unknown as PanjangamOverridePayload)
          : null;
      const merged = applyOverrideToPayload(basePayload, overridePayload);

      res.status(200).json({
        data: {
          id: pub.id,
          date: formatUtcDateOnly(pub.panjangamDate),
          calculationProfile: pub.calculationProfile,
          version: pub.version,
          lastAppliedFencingToken: pub.lastAppliedFencingToken.toString(),
          publishedAt: pub.publishedAt.toISOString(),
          updatedAt: pub.updatedAt.toISOString(),
          isOverridden: Boolean(overridePayload),
          location: serializeLocation(pub.location),
          effectivePayload: merged.payload,
          editorialNote: merged.editorialNote,
          baseCalculatedPayload: basePayload,
          activeResultId: pub.activeResultId,
          activeOverride: pub.activeOverride
            ? {
                id: pub.activeOverride.id,
                status: pub.activeOverride.status,
                reason: pub.activeOverride.reason,
                overridePayload: pub.activeOverride.overridePayloadJson,
                createdAt: pub.activeOverride.createdAt.toISOString(),
                createdBy: serializeAdminActor(pub.activeOverride.createdBy)
              }
            : null,
          calculationHistory: calculationHistory.map((run) => ({
            id: run.id,
            status: run.status,
            engineName: run.engineName,
            engineVersion: run.engineVersion,
            ephemerisVersion: run.ephemerisVersion,
            fencingToken: run.fencingToken.toString(),
            triggerSource: run.triggerSource,
            triggeredBy: serializeAdminActor(run.triggeredBy),
            adminRequestId: run.adminRequestId,
            errorCode: run.errorCode,
            errorMessage: run.errorMessage,
            calculatedAt: run.calculatedAt.toISOString(),
            isActive: run.id === pub.activeResultId
          })),
          overrides: pub.overrides.map((ov) => ({
            id: ov.id,
            status: ov.status,
            reason: ov.reason,
            overridePayload: ov.overridePayloadJson,
            createdAt: ov.createdAt.toISOString(),
            createdBy: serializeAdminActor(ov.createdBy),
            revertedAt: ov.revertedAt?.toISOString() ?? null,
            revertedReason: ov.revertedReason,
            revertedBy: serializeAdminActor(ov.revertedBy)
          })),
          events: pub.events.map((ev) => ({
            id: ev.id,
            eventType: ev.eventType,
            previousResultId: ev.previousResultId,
            newResultId: ev.newResultId,
            previousOverrideId: ev.previousOverrideId,
            newOverrideId: ev.newOverrideId,
            actorType: ev.actorType,
            actor: serializeAdminActor(ev.actor),
            reason: ev.reason,
            fencingToken: ev.fencingToken ? ev.fencingToken.toString() : null,
            publicationVersion: ev.publicationVersion,
            createdAt: ev.createdAt.toISOString()
          }))
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

adminPanjangamRouter.post(
  '/recalculate',
  requireAdminAuth,
  requirePermission('daily_panjangam:manage'),
  validateBody(recalculateSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const body = req.body as z.infer<typeof recalculateSchema>;

      if (body.mode === 'SINGLE') {
        try {
          parseLocalDateParts(body.date);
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

        const outcome = await calculateAndPersistPanjangam(prisma, {
          dateLocal: body.date,
          locationCode: body.locationCode.toUpperCase(),
          triggerSource: 'ADMIN_MANUAL',
          triggeredById: req.admin!.id,
          force: body.force,
          adminRequestId: body.adminRequestId,
          reason: body.reason
        });

        await writeActivityLog({
          actorId: req.admin!.id,
          actorType: 'ADMIN',
          module: 'daily_panjangam',
          action: body.force ? 'force_recalculate_single' : 'calculate_single',
          entityType: 'PanjangamCalculationResult',
          entityId: outcome.result.id,
          afterJson: {
            date: body.date,
            locationCode: body.locationCode.toUpperCase(),
            force: body.force,
            deduplicated: outcome.deduplicated,
            published: outcome.published,
            keptExistingPublication: outcome.keptExistingPublication,
            status: outcome.result.status
          },
          req
        });

        res.status(200).json({ data: outcome });
        return;
      }

      const summary = await syncRollingPanjangamWindow(prisma, {
        daysBack: body.daysBack,
        daysAhead: body.daysAhead,
        locationCodes: body.locationCode ? [body.locationCode.toUpperCase()] : undefined,
        triggerSource: 'ADMIN_MANUAL',
        triggeredById: req.admin!.id,
        force: body.force
      });

      await writeActivityLog({
        actorId: req.admin!.id,
        actorType: 'ADMIN',
        module: 'daily_panjangam',
        action: 'sync_rolling_window',
        entityType: 'DailyPanjangamPublication',
        entityId: null,
        afterJson: {
          ...summary,
          locationCode: body.locationCode?.toUpperCase() ?? 'ALL',
          force: body.force
        },
        req
      });

      res.status(200).json({ data: summary });
    } catch (err) {
      next(err);
    }
  }
);

adminPanjangamRouter.post(
  '/publications/:id/promote',
  requireAdminAuth,
  requirePermission('daily_panjangam:publish'),
  validateBody(promoteSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const idCheck = uuidParamSchema.safeParse(req.params.id);
      if (!idCheck.success) {
        next(new AppError(400, 'INVALID_ID', 'Invalid publication ID'));
        return;
      }

      const body = req.body as z.infer<typeof promoteSchema>;

      const outcome = await promoteCalculationResult(prisma, {
        publicationId: idCheck.data,
        resultId: body.resultId,
        expectedVersion: body.expectedVersion,
        reason: body.reason,
        actorId: req.admin!.id,
        allowHistoricalRollback: body.allowHistoricalRollback
      });

      await writeActivityLog({
        actorId: req.admin!.id,
        actorType: 'ADMIN',
        module: 'daily_panjangam',
        action: 'promote_result',
        entityType: 'DailyPanjangamPublication',
        entityId: outcome.publication.id,
        beforeJson: { activeResultId: outcome.previousResultId },
        afterJson: {
          activeResultId: outcome.publication.activeResultId,
          version: outcome.publication.version,
          reason: body.reason,
          allowHistoricalRollback: body.allowHistoricalRollback
        },
        req
      });

      res.status(200).json({
        data: {
          id: outcome.publication.id,
          version: outcome.publication.version,
          activeResultId: outcome.publication.activeResultId,
          lastAppliedFencingToken: outcome.publication.lastAppliedFencingToken.toString(),
          publishedAt: outcome.publication.publishedAt.toISOString()
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

adminPanjangamRouter.post(
  '/publications/:id/overrides',
  requireAdminAuth,
  requirePermission('daily_panjangam:manage'),
  validateBody(createOverrideSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const idCheck = uuidParamSchema.safeParse(req.params.id);
      if (!idCheck.success) {
        next(new AppError(400, 'INVALID_ID', 'Invalid publication ID'));
        return;
      }

      const body = req.body as z.infer<typeof createOverrideSchema>;
      const outcome = await activatePublicationOverride(prisma, {
        publicationId: idCheck.data,
        expectedVersion: body.expectedVersion,
        reason: body.reason,
        overridePayload: body.overridePayload as PanjangamOverridePayload,
        actorId: req.admin!.id
      });

      await writeActivityLog({
        actorId: req.admin!.id,
        actorType: 'ADMIN',
        module: 'daily_panjangam',
        action: 'activate_override',
        entityType: 'DailyPanjangamPublication',
        entityId: outcome.publication.id,
        afterJson: {
          overrideId: outcome.override.id,
          version: outcome.publication.version,
          reason: body.reason,
          overriddenFields: Object.keys(body.overridePayload)
        },
        req
      });

      res.status(201).json({
        data: {
          publicationId: outcome.publication.id,
          version: outcome.publication.version,
          overrideId: outcome.override.id,
          status: outcome.override.status,
          reason: outcome.override.reason,
          createdAt: outcome.override.createdAt.toISOString()
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

adminPanjangamRouter.post(
  '/publications/:id/overrides/revert',
  requireAdminAuth,
  requirePermission('daily_panjangam:publish'),
  validateBody(revertOverrideSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const idCheck = uuidParamSchema.safeParse(req.params.id);
      if (!idCheck.success) {
        next(new AppError(400, 'INVALID_ID', 'Invalid publication ID'));
        return;
      }

      const body = req.body as z.infer<typeof revertOverrideSchema>;
      const outcome = await revertPublicationOverride(prisma, {
        publicationId: idCheck.data,
        expectedVersion: body.expectedVersion,
        reason: body.reason,
        actorId: req.admin!.id
      });

      await writeActivityLog({
        actorId: req.admin!.id,
        actorType: 'ADMIN',
        module: 'daily_panjangam',
        action: 'revert_override',
        entityType: 'DailyPanjangamPublication',
        entityId: outcome.publication.id,
        beforeJson: { activeOverrideId: outcome.revertedOverrideId },
        afterJson: {
          activeOverrideId: null,
          restoredResultId: outcome.restoredResultId,
          version: outcome.publication.version,
          reason: body.reason
        },
        req
      });

      res.status(200).json({
        data: {
          publicationId: outcome.publication.id,
          version: outcome.publication.version,
          revertedOverrideId: outcome.revertedOverrideId,
          restoredResultId: outcome.restoredResultId
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

export { adminPanjangamRouter };
