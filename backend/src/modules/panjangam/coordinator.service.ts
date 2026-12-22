import crypto from 'crypto';
import os from 'os';
import {
  Prisma,
  type AdminUser,
  type DailyPanjangamPublication,
  type PanjangamCalculationResult,
  type PanjangamLocation,
  type PanjangamOverride,
  type PanjangamTriggerSource,
  type PrismaClient
} from '@prisma/client';
import { AppError } from '../../middleware/error.middleware';
import {
  addDaysToIsoDate,
  defaultPanjangamProvider,
  getTodayIsoDateInTimezone,
  parseLocalDateParts
} from './astronomyEngineProvider';
import {
  DEFAULT_CALCULATION_PROFILE,
  type PanjangamCalculationPayload,
  type PanjangamOverridePayload,
  type PanjangamProvider
} from './types';

const DEFAULT_LEASE_SECONDS = 45;
const PROCESS_INSTANCE_ID = `${os.hostname()}-${process.pid}-${crypto.randomBytes(4).toString('hex')}`;

export function toUtcDateOnly(isoDate: string): Date {
  parseLocalDateParts(isoDate);
  return new Date(`${isoDate}T00:00:00.000Z`);
}

export function formatUtcDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function computeCanonicalRequestHash(params: {
  dateLocal: string;
  locationCode: string;
  calculationProfile: string;
  force: boolean;
}): string {
  const canonical = JSON.stringify({
    dateLocal: params.dateLocal,
    locationCode: params.locationCode,
    calculationProfile: params.calculationProfile,
    force: params.force
  });
  return crypto.createHash('sha256').update(canonical).digest('hex');
}

export function buildCalculationLockKey(
  dateLocal: string,
  locationCode: string,
  calculationProfile: string
): string {
  return `CALC:${calculationProfile}:${locationCode}:${dateLocal}`;
}

export async function acquireLeaseLock(
  prisma: PrismaClient,
  lockKey: string,
  ownerInstanceId: string = PROCESS_INSTANCE_ID,
  leaseSeconds: number = DEFAULT_LEASE_SECONDS
): Promise<bigint | null> {
  const rows = await prisma.$queryRaw<Array<{ fencing_token: bigint }>>(Prisma.sql`
    INSERT INTO "panjangam_calculation_locks" (
      "lock_key",
      "owner_instance_id",
      "fencing_token",
      "lease_expires_at",
      "acquired_at",
      "updated_at"
    )
    VALUES (
      ${lockKey},
      ${ownerInstanceId},
      1,
      NOW() + (${leaseSeconds} * INTERVAL '1 second'),
      NOW(),
      NOW()
    )
    ON CONFLICT ("lock_key") DO UPDATE
      SET "owner_instance_id" = EXCLUDED."owner_instance_id",
          "fencing_token" = "panjangam_calculation_locks"."fencing_token" + 1,
          "lease_expires_at" = EXCLUDED."lease_expires_at",
          "acquired_at" = NOW(),
          "updated_at" = NOW()
      WHERE "panjangam_calculation_locks"."lease_expires_at" <= NOW()
    RETURNING "fencing_token";
  `);

  const row = rows[0];
  return row ? BigInt(row.fencing_token) : null;
}

export async function releaseLeaseLock(
  prisma: PrismaClient,
  lockKey: string,
  fencingToken: bigint,
  ownerInstanceId: string = PROCESS_INSTANCE_ID
): Promise<void> {
  // Never delete the row: keep monotonically increasing fencing_token intact across runs
  await prisma.$executeRaw(Prisma.sql`
    UPDATE "panjangam_calculation_locks"
    SET "lease_expires_at" = NOW(),
        "updated_at" = NOW()
    WHERE "lock_key" = ${lockKey}
      AND "owner_instance_id" = ${ownerInstanceId}
      AND "fencing_token" = ${fencingToken};
  `);
}

export function applyOverrideToPayload(
  base: PanjangamCalculationPayload,
  override: PanjangamOverridePayload | null
): {
  payload: PanjangamCalculationPayload;
  editorialNote: { en: string | null; ta: string | null } | null;
} {
  if (!override) {
    return { payload: base, editorialNote: null };
  }

  const next: PanjangamCalculationPayload = {
    ...base,
    sunrise: {
      ...base.sunrise,
      localHHMM: override.sunriseLocalHHMM ?? base.sunrise.localHHMM
    },
    sunset: {
      ...base.sunset,
      localHHMM: override.sunsetLocalHHMM ?? base.sunset.localHHMM
    },
    tithi: {
      ...base.tithi,
      label: override.tithiLabel ?? base.tithi.label,
      endsAtLocalHHMM: override.tithiEndsAtLocalHHMM ?? base.tithi.endsAtLocalHHMM
    },
    nakshatra: {
      ...base.nakshatra,
      label: override.nakshatraLabel ?? base.nakshatra.label,
      endsAtLocalHHMM: override.nakshatraEndsAtLocalHHMM ?? base.nakshatra.endsAtLocalHHMM
    },
    yoga: {
      ...base.yoga,
      label: override.yogaLabel ?? base.yoga.label,
      endsAtLocalHHMM: override.yogaEndsAtLocalHHMM ?? base.yoga.endsAtLocalHHMM
    },
    karana: {
      ...base.karana,
      label: override.karanaLabel ?? base.karana.label,
      endsAtLocalHHMM: override.karanaEndsAtLocalHHMM ?? base.karana.endsAtLocalHHMM
    },
    timings: {
      rahuKalam: {
        ...base.timings.rahuKalam,
        startLocalHHMM: override.rahuKalam?.startLocalHHMM ?? base.timings.rahuKalam.startLocalHHMM,
        endLocalHHMM: override.rahuKalam?.endLocalHHMM ?? base.timings.rahuKalam.endLocalHHMM
      },
      yamagandam: {
        ...base.timings.yamagandam,
        startLocalHHMM: override.yamagandam?.startLocalHHMM ?? base.timings.yamagandam.startLocalHHMM,
        endLocalHHMM: override.yamagandam?.endLocalHHMM ?? base.timings.yamagandam.endLocalHHMM
      },
      gulikai: {
        ...base.timings.gulikai,
        startLocalHHMM: override.gulikai?.startLocalHHMM ?? base.timings.gulikai.startLocalHHMM,
        endLocalHHMM: override.gulikai?.endLocalHHMM ?? base.timings.gulikai.endLocalHHMM
      }
    }
  };

  const hasNote = Boolean(override.editorialNoteEn || override.editorialNoteTa);
  return {
    payload: next,
    editorialNote: hasNote
      ? {
          en: override.editorialNoteEn ?? null,
          ta: override.editorialNoteTa ?? null
        }
      : null
  };
}

export interface CalculateAndPersistInput {
  dateLocal: string;
  locationCode: string;
  calculationProfile?: string;
  triggerSource: PanjangamTriggerSource;
  triggeredById?: string | null;
  force?: boolean;
  adminRequestId?: string;
  reason?: string;
  provider?: PanjangamProvider;
}

export interface CalculateAndPersistOutput {
  deduplicated: boolean;
  published: boolean;
  keptExistingPublication: boolean;
  result: {
    id: string;
    panjangamDate: string;
    locationCode: string;
    calculationProfile: string;
    status: 'SUCCEEDED' | 'FAILED';
    engineName: string;
    engineVersion: string;
    ephemerisVersion: string;
    fencingToken: string;
    calculatedAt: string;
    errorCode: string | null;
    errorMessage: string | null;
  };
  publication: {
    id: string;
    version: number;
    activeResultId: string;
    activeOverrideId: string | null;
    lastAppliedFencingToken: string;
  } | null;
}

function serializeResultSummary(
  row: PanjangamCalculationResult,
  locationCode: string
): CalculateAndPersistOutput['result'] {
  return {
    id: row.id,
    panjangamDate: formatUtcDateOnly(row.panjangamDate),
    locationCode,
    calculationProfile: row.calculationProfile,
    status: row.status,
    engineName: row.engineName,
    engineVersion: row.engineVersion,
    ephemerisVersion: row.ephemerisVersion,
    fencingToken: row.fencingToken.toString(),
    calculatedAt: row.calculatedAt.toISOString(),
    errorCode: row.errorCode,
    errorMessage: row.errorMessage
  };
}

export async function calculateAndPersistPanjangam(
  prisma: PrismaClient,
  input: CalculateAndPersistInput
): Promise<CalculateAndPersistOutput> {
  const calculationProfile = input.calculationProfile ?? DEFAULT_CALCULATION_PROFILE;
  const force = Boolean(input.force);
  const provider = input.provider ?? defaultPanjangamProvider;
  const dateObj = toUtcDateOnly(input.dateLocal);

  const location = await prisma.panjangamLocation.findUnique({
    where: { code: input.locationCode }
  });
  if (!location || !location.isActive) {
    throw new AppError(404, 'LOCATION_NOT_FOUND', `Active Panjangam location "${input.locationCode}" not found`);
  }

  const requestHash = input.adminRequestId
    ? computeCanonicalRequestHash({
        dateLocal: input.dateLocal,
        locationCode: location.code,
        calculationProfile,
        force
      })
    : null;

  // Check idempotency for Admin manual requests before acquiring lock
  if (input.adminRequestId) {
    const existingByReqId = await prisma.panjangamCalculationResult.findUnique({
      where: { adminRequestId: input.adminRequestId },
      include: { location: true }
    });
    if (existingByReqId) {
      if (existingByReqId.requestPayloadHash !== requestHash) {
        throw new AppError(
          409,
          'IDEMPOTENCY_KEY_CONFLICT',
          'This adminRequestId was already used with different calculation parameters'
        );
      }
      const existingPub = await prisma.dailyPanjangamPublication.findUnique({
        where: {
          panjangamDate_locationId_calculationProfile: {
            panjangamDate: existingByReqId.panjangamDate,
            locationId: existingByReqId.locationId,
            calculationProfile: existingByReqId.calculationProfile
          }
        }
      });
      return {
        deduplicated: true,
        published: existingPub?.activeResultId === existingByReqId.id,
        keptExistingPublication: Boolean(existingPub && existingPub.activeResultId !== existingByReqId.id),
        result: serializeResultSummary(existingByReqId, existingByReqId.location.code),
        publication: existingPub
          ? {
              id: existingPub.id,
              version: existingPub.version,
              activeResultId: existingPub.activeResultId,
              activeOverrideId: existingPub.activeOverrideId,
              lastAppliedFencingToken: existingPub.lastAppliedFencingToken.toString()
            }
          : null
      };
    }
  }

  // If non-forced scheduled/manual run and a SUCCEEDED calculation result already exists for the same
  // engine version, deduplicate cleanly without creating duplicate draft rows or modifying publications.
  if (!force && !input.adminRequestId) {
    const existingSucceeded = await prisma.panjangamCalculationResult.findFirst({
      where: {
        panjangamDate: dateObj,
        locationId: location.id,
        calculationProfile,
        status: 'SUCCEEDED',
        engineName: provider.engineName,
        engineVersion: provider.engineVersion
      },
      orderBy: [{ fencingToken: 'desc' }, { calculatedAt: 'desc' }]
    });
    if (existingSucceeded) {
      const existingPub = await prisma.dailyPanjangamPublication.findUnique({
        where: {
          panjangamDate_locationId_calculationProfile: {
            panjangamDate: dateObj,
            locationId: location.id,
            calculationProfile
          }
        }
      });
      return {
        deduplicated: true,
        published: false,
        keptExistingPublication: Boolean(existingPub),
        result: serializeResultSummary(existingSucceeded, location.code),
        publication: existingPub
          ? {
              id: existingPub.id,
              version: existingPub.version,
              activeResultId: existingPub.activeResultId,
              activeOverrideId: existingPub.activeOverrideId,
              lastAppliedFencingToken: existingPub.lastAppliedFencingToken.toString()
            }
          : null
      };
    }
  }

  const lockKey = buildCalculationLockKey(input.dateLocal, location.code, calculationProfile);
  const fencingToken = await acquireLeaseLock(prisma, lockKey);
  if (fencingToken === null) {
    throw new AppError(
      409,
      'CALCULATION_IN_PROGRESS',
      `A calculation is already in progress for ${location.code} on ${input.dateLocal}`
    );
  }

  try {
    let payload: PanjangamCalculationPayload | null = null;
    let errorCode: string | null = null;
    let errorMessage: string | null = null;

    try {
      payload = await provider.calculate({
        dateLocal: input.dateLocal,
        latitude: location.latitude,
        longitude: location.longitude,
        timezone: location.timezone,
        calculationProfile
      });
    } catch (err) {
      errorCode = err instanceof AppError ? err.code : 'CALCULATION_ENGINE_ERROR';
      errorMessage = (err instanceof Error ? err.message : 'Unknown astronomical calculation failure').slice(
        0,
        950
      );
    }

    // Record immutable calculation result and atomically evaluate publication pointer inside one DB transaction
    const txOutcome = await prisma.$transaction(async (tx) => {
      // Verify lease ownership + fencing token is still current before committing
      const lockRow = await tx.panjangamCalculationLock.findUnique({
        where: { lockKey }
      });
      if (
        !lockRow ||
        lockRow.ownerInstanceId !== PROCESS_INSTANCE_ID ||
        lockRow.fencingToken !== fencingToken
      ) {
        throw new AppError(
          409,
          'CALCULATION_LEASE_LOST',
          'Calculation lease ownership was lost before finalization; result discarded'
        );
      }

      const createdResult = await tx.panjangamCalculationResult.create({
        data: {
          panjangamDate: dateObj,
          locationId: location.id,
          calculationProfile,
          engineName: provider.engineName,
          engineVersion: provider.engineVersion,
          ephemerisVersion: provider.ephemerisVersion,
          status: payload ? 'SUCCEEDED' : 'FAILED',
          fencingToken,
          triggerSource: input.triggerSource,
          triggeredById: input.triggeredById ?? null,
          adminRequestId: input.adminRequestId ?? null,
          requestPayloadHash: requestHash,
          payloadJson: payload ? (payload as unknown as Prisma.InputJsonValue) : Prisma.DbNull,
          errorCode,
          errorMessage
        }
      });

      const existingPub = await tx.dailyPanjangamPublication.findUnique({
        where: {
          panjangamDate_locationId_calculationProfile: {
            panjangamDate: dateObj,
            locationId: location.id,
            calculationProfile
          }
        }
      });

      // All calculations (scheduled Cron or manual Admin recalculations) store immutable draft
      // PanjangamCalculationResult records ONLY. Neither scheduled jobs nor recalculation requests
      // may auto-publish or replace an active publication; an authorized administrator holding
      // daily_panjangam:publish must explicitly review and publish/promote each result.
      return {
        createdResult,
        publication: existingPub,
        published: false,
        keptExistingPublication: Boolean(existingPub)
      };
    });

    return {
      deduplicated: false,
      published: txOutcome.published,
      keptExistingPublication: txOutcome.keptExistingPublication,
      result: serializeResultSummary(txOutcome.createdResult, location.code),
      publication: txOutcome.publication
        ? {
            id: txOutcome.publication.id,
            version: txOutcome.publication.version,
            activeResultId: txOutcome.publication.activeResultId,
            activeOverrideId: txOutcome.publication.activeOverrideId,
            lastAppliedFencingToken: txOutcome.publication.lastAppliedFencingToken.toString()
          }
        : null
    };
  } finally {
    await releaseLeaseLock(prisma, lockKey, fencingToken).catch(() => {
      // Safe fallback: lease automatically expires after DEFAULT_LEASE_SECONDS
    });
  }
}

export async function syncRollingPanjangamWindow(
  prisma: PrismaClient,
  options: {
    daysBack?: number;
    daysAhead?: number;
    locationCodes?: string[];
    triggerSource: PanjangamTriggerSource;
    triggeredById?: string | null;
    force?: boolean;
    provider?: PanjangamProvider;
  }
): Promise<{
  datesProcessed: number;
  locationsProcessed: number;
  calculated: number;
  deduplicated: number;
  published: number;
  failed: number;
  skippedBusy: number;
  windowStart: string;
  windowEnd: string;
}> {
  const daysBack = options.daysBack ?? 1;
  const daysAhead = options.daysAhead ?? 14;

  const locations = await prisma.panjangamLocation.findMany({
    where: {
      isActive: true,
      ...(options.locationCodes && options.locationCodes.length > 0
        ? { code: { in: options.locationCodes } }
        : {})
    },
    orderBy: [{ displayOrder: 'asc' }, { nameEn: 'asc' }]
  });

  const todayIst = getTodayIsoDateInTimezone('Asia/Kolkata');
  const dates: string[] = [];
  for (let d = -daysBack; d <= daysAhead; d++) {
    dates.push(addDaysToIsoDate(todayIst, d));
  }

  let calculated = 0;
  let deduplicated = 0;
  let published = 0;
  let failed = 0;
  let skippedBusy = 0;

  for (const loc of locations) {
    for (const dateLocal of dates) {
      try {
        const res = await calculateAndPersistPanjangam(prisma, {
          dateLocal,
          locationCode: loc.code,
          triggerSource: options.triggerSource,
          triggeredById: options.triggeredById ?? null,
          force: options.force ?? false,
          provider: options.provider
        });
        if (res.deduplicated) {
          deduplicated += 1;
        } else {
          calculated += 1;
          if (res.result.status === 'FAILED') {
            failed += 1;
          }
          if (res.published) {
            published += 1;
          }
        }
      } catch (err) {
        if (err instanceof AppError && err.code === 'CALCULATION_IN_PROGRESS') {
          skippedBusy += 1;
        } else {
          failed += 1;
        }
      }
    }
  }

  return {
    datesProcessed: dates.length,
    locationsProcessed: locations.length,
    calculated,
    deduplicated,
    published,
    failed,
    skippedBusy,
    windowStart: dates[0] ?? todayIst,
    windowEnd: dates[dates.length - 1] ?? todayIst
  };
}

export async function publishDraftCalculationResult(
  prisma: PrismaClient,
  params: {
    resultId: string;
    reason: string;
    actorId: string;
  }
): Promise<{
  publication: DailyPanjangamPublication;
  result: PanjangamCalculationResult;
}> {
  try {
    return await prisma.$transaction(async (tx) => {
      const candidate = await tx.panjangamCalculationResult.findUnique({
        where: { id: params.resultId }
      });
      if (!candidate) {
        throw new AppError(404, 'RESULT_NOT_FOUND', 'Calculation result not found');
      }

      if (candidate.status !== 'SUCCEEDED' || !candidate.payloadJson) {
        throw new AppError(
          422,
          'INVALID_PUBLICATION_CANDIDATE',
          'Only a SUCCEEDED calculation result with a valid payload can be published.'
        );
      }

      const existingPub = await tx.dailyPanjangamPublication.findUnique({
        where: {
          panjangamDate_locationId_calculationProfile: {
            panjangamDate: candidate.panjangamDate,
            locationId: candidate.locationId,
            calculationProfile: candidate.calculationProfile
          }
        }
      });

      if (existingPub) {
        throw new AppError(
          409,
          'PUBLICATION_ALREADY_EXISTS',
          'A publication already exists for this date, location, and calculation profile. Use the versioned promote action to update it.'
        );
      }

      const createdPub = await tx.dailyPanjangamPublication.create({
        data: {
          panjangamDate: candidate.panjangamDate,
          locationId: candidate.locationId,
          calculationProfile: candidate.calculationProfile,
          activeResultId: candidate.id,
          version: 1,
          lastAppliedFencingToken: candidate.fencingToken
        }
      });

      await tx.panjangamPublicationEvent.create({
        data: {
          publicationId: createdPub.id,
          eventType: 'ADMIN_PROMOTED',
          previousResultId: null,
          newResultId: candidate.id,
          previousOverrideId: null,
          newOverrideId: null,
          actorType: 'ADMIN',
          actorId: params.actorId,
          reason: params.reason,
          fencingToken: candidate.fencingToken,
          publicationVersion: 1
        }
      });

      return {
        publication: createdPub,
        result: candidate
      };
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      throw new AppError(
        409,
        'PUBLICATION_ALREADY_EXISTS',
        'A publication already exists for this date, location, and calculation profile. Use the versioned promote action to update it.'
      );
    }
    throw err;
  }
}

export async function promoteCalculationResult(
  prisma: PrismaClient,
  params: {
    publicationId: string;
    resultId: string;
    expectedVersion: number;
    reason: string;
    actorId: string;
    allowHistoricalRollback?: boolean;
  }
): Promise<{
  publication: DailyPanjangamPublication;
  previousResultId: string;
}> {
  return prisma.$transaction(async (tx) => {
    const pub = await tx.dailyPanjangamPublication.findUnique({
      where: { id: params.publicationId }
    });
    if (!pub) {
      throw new AppError(404, 'PUBLICATION_NOT_FOUND', 'Daily Panjangam publication not found');
    }

    if (pub.version !== params.expectedVersion) {
      throw new AppError(
        409,
        'PUBLICATION_VERSION_CONFLICT',
        `Publication version mismatch (expected ${params.expectedVersion}, current ${pub.version}). Refresh and retry.`
      );
    }

    if (pub.activeOverrideId) {
      throw new AppError(
        409,
        'ACTIVE_OVERRIDE_PRESENT',
        'Revert the active manual override before promoting a calculation result.'
      );
    }

    const candidate = await tx.panjangamCalculationResult.findUnique({
      where: { id: params.resultId }
    });
    if (!candidate) {
      throw new AppError(404, 'RESULT_NOT_FOUND', 'Calculation result not found');
    }

    if (candidate.status !== 'SUCCEEDED' || !candidate.payloadJson) {
      throw new AppError(
        422,
        'INVALID_PROMOTION_CANDIDATE',
        'Only a SUCCEEDED calculation result with a valid payload can be promoted.'
      );
    }

    if (
      formatUtcDateOnly(candidate.panjangamDate) !== formatUtcDateOnly(pub.panjangamDate) ||
      candidate.locationId !== pub.locationId ||
      candidate.calculationProfile !== pub.calculationProfile
    ) {
      throw new AppError(
        422,
        'RESULT_PUBLICATION_MISMATCH',
        'Calculation result does not belong to this publication date, location, and profile.'
      );
    }

    // Verify whether candidate is the latest SUCCEEDED generation
    const latestSucceeded = await tx.panjangamCalculationResult.findFirst({
      where: {
        panjangamDate: pub.panjangamDate,
        locationId: pub.locationId,
        calculationProfile: pub.calculationProfile,
        status: 'SUCCEEDED'
      },
      orderBy: [{ fencingToken: 'desc' }, { calculatedAt: 'desc' }]
    });

    if (latestSucceeded && latestSucceeded.id !== candidate.id && !params.allowHistoricalRollback) {
      throw new AppError(
        409,
        'HISTORICAL_ROLLBACK_CONFIRMATION_REQUIRED',
        'Selected result is older than the latest SUCCEEDED calculation. Confirm allowHistoricalRollback=true to restore an older result.'
      );
    }

    const nextVersion = pub.version + 1;
    const nextFencingToken =
      candidate.fencingToken > pub.lastAppliedFencingToken
        ? candidate.fencingToken
        : pub.lastAppliedFencingToken;

    const updated = await tx.dailyPanjangamPublication.update({
      where: { id: pub.id },
      data: {
        activeResultId: candidate.id,
        version: nextVersion,
        lastAppliedFencingToken: nextFencingToken,
        publishedAt: new Date()
      }
    });

    await tx.panjangamPublicationEvent.create({
      data: {
        publicationId: pub.id,
        eventType: 'ADMIN_PROMOTED',
        previousResultId: pub.activeResultId,
        newResultId: candidate.id,
        previousOverrideId: null,
        newOverrideId: null,
        actorType: 'ADMIN',
        actorId: params.actorId,
        reason: params.reason,
        fencingToken: candidate.fencingToken,
        publicationVersion: nextVersion
      }
    });

    return {
      publication: updated,
      previousResultId: pub.activeResultId
    };
  });
}

export async function activatePublicationOverride(
  prisma: PrismaClient,
  params: {
    publicationId: string;
    expectedVersion: number;
    reason: string;
    overridePayload: PanjangamOverridePayload;
    actorId: string;
  }
): Promise<{
  publication: DailyPanjangamPublication;
  override: PanjangamOverride;
}> {
  return prisma.$transaction(async (tx) => {
    const pub = await tx.dailyPanjangamPublication.findUnique({
      where: { id: params.publicationId }
    });
    if (!pub) {
      throw new AppError(404, 'PUBLICATION_NOT_FOUND', 'Daily Panjangam publication not found');
    }

    if (pub.version !== params.expectedVersion) {
      throw new AppError(
        409,
        'PUBLICATION_VERSION_CONFLICT',
        `Publication version mismatch (expected ${params.expectedVersion}, current ${pub.version}). Refresh and retry.`
      );
    }

    const previousOverrideId = pub.activeOverrideId;
    if (previousOverrideId) {
      await tx.panjangamOverride.update({
        where: { id: previousOverrideId },
        data: {
          status: 'REVERTED',
          revertedById: params.actorId,
          revertedReason: `Superseded by new override: ${params.reason}`.slice(0, 480),
          revertedAt: new Date()
        }
      });
    }

    const createdOverride = await tx.panjangamOverride.create({
      data: {
        publicationId: pub.id,
        status: 'APPROVED',
        reason: params.reason,
        overridePayloadJson: params.overridePayload as unknown as Prisma.InputJsonValue,
        createdById: params.actorId
      }
    });

    const nextVersion = pub.version + 1;
    const updatedPub = await tx.dailyPanjangamPublication.update({
      where: { id: pub.id },
      data: {
        activeOverrideId: createdOverride.id,
        version: nextVersion,
        publishedAt: new Date()
      }
    });

    await tx.panjangamPublicationEvent.create({
      data: {
        publicationId: pub.id,
        eventType: 'OVERRIDE_ACTIVATED',
        previousResultId: pub.activeResultId,
        newResultId: pub.activeResultId,
        previousOverrideId,
        newOverrideId: createdOverride.id,
        actorType: 'ADMIN',
        actorId: params.actorId,
        reason: params.reason,
        fencingToken: pub.lastAppliedFencingToken,
        publicationVersion: nextVersion
      }
    });

    return {
      publication: updatedPub,
      override: createdOverride
    };
  });
}

export async function revertPublicationOverride(
  prisma: PrismaClient,
  params: {
    publicationId: string;
    expectedVersion: number;
    reason: string;
    actorId: string;
  }
): Promise<{
  publication: DailyPanjangamPublication;
  revertedOverrideId: string;
  restoredResultId: string;
}> {
  return prisma.$transaction(async (tx) => {
    const pub = await tx.dailyPanjangamPublication.findUnique({
      where: { id: params.publicationId }
    });
    if (!pub) {
      throw new AppError(404, 'PUBLICATION_NOT_FOUND', 'Daily Panjangam publication not found');
    }

    if (pub.version !== params.expectedVersion) {
      throw new AppError(
        409,
        'PUBLICATION_VERSION_CONFLICT',
        `Publication version mismatch (expected ${params.expectedVersion}, current ${pub.version}). Refresh and retry.`
      );
    }

    if (!pub.activeOverrideId) {
      throw new AppError(400, 'NO_ACTIVE_OVERRIDE', 'This publication does not have an active manual override');
    }

    const revertedOverrideId = pub.activeOverrideId;

    // Predictable Revision 4.2 rule: reverting an override restores the latest eligible SUCCEEDED calculation
    const latestSucceeded = await tx.panjangamCalculationResult.findFirst({
      where: {
        panjangamDate: pub.panjangamDate,
        locationId: pub.locationId,
        calculationProfile: pub.calculationProfile,
        status: 'SUCCEEDED'
      },
      orderBy: [{ fencingToken: 'desc' }, { calculatedAt: 'desc' }]
    });

    const restoredResultId = latestSucceeded?.id ?? pub.activeResultId;
    const restoredFencingToken =
      latestSucceeded && latestSucceeded.fencingToken > pub.lastAppliedFencingToken
        ? latestSucceeded.fencingToken
        : pub.lastAppliedFencingToken;

    const nextVersion = pub.version + 1;

    // Clear activeOverrideId first so composite FK remains satisfied cleanly
    const updatedPub = await tx.dailyPanjangamPublication.update({
      where: { id: pub.id },
      data: {
        activeOverrideId: null,
        activeResultId: restoredResultId,
        version: nextVersion,
        lastAppliedFencingToken: restoredFencingToken,
        publishedAt: new Date()
      }
    });

    await tx.panjangamOverride.update({
      where: { id: revertedOverrideId },
      data: {
        status: 'REVERTED',
        revertedById: params.actorId,
        revertedReason: params.reason,
        revertedAt: new Date()
      }
    });

    await tx.panjangamPublicationEvent.create({
      data: {
        publicationId: pub.id,
        eventType: 'OVERRIDE_REVERTED',
        previousResultId: pub.activeResultId,
        newResultId: restoredResultId,
        previousOverrideId: revertedOverrideId,
        newOverrideId: null,
        actorType: 'ADMIN',
        actorId: params.actorId,
        reason: params.reason,
        fencingToken: restoredFencingToken,
        publicationVersion: nextVersion
      }
    });

    return {
      publication: updatedPub,
      revertedOverrideId,
      restoredResultId
    };
  });
}

export interface PublicPanjangamResponse {
  status: 'AVAILABLE' | 'UNAVAILABLE';
  reason?: string;
  date: string;
  location: {
    code: string;
    nameEn: string;
    nameTa: string;
    state: string;
    timezone: string;
    latitude: number;
    longitude: number;
  };
  calculationProfile: string;
  isOverridden?: boolean;
  publishedAt?: string;
  editorialNote?: { en: string | null; ta: string | null } | null;
  panjangam?: PanjangamCalculationPayload;
}

export async function getPublicPanjangam(
  prisma: PrismaClient,
  params: {
    locationCode: string;
    dateLocal?: string;
    calculationProfile?: string;
  }
): Promise<PublicPanjangamResponse> {
  const calculationProfile = params.calculationProfile ?? DEFAULT_CALCULATION_PROFILE;

  const location = await prisma.panjangamLocation.findUnique({
    where: { code: params.locationCode }
  });

  if (!location || !location.isActive) {
    throw new AppError(404, 'LOCATION_NOT_FOUND', `Unsupported Panjangam location "${params.locationCode}"`);
  }

  const resolvedDate = params.dateLocal ?? getTodayIsoDateInTimezone(location.timezone);
  const dateObj = toUtcDateOnly(resolvedDate);

  const locationDto = {
    code: location.code,
    nameEn: location.nameEn,
    nameTa: location.nameTa,
    state: location.state,
    timezone: location.timezone,
    latitude: location.latitude,
    longitude: location.longitude
  };

  const publication = await prisma.dailyPanjangamPublication.findUnique({
    where: {
      panjangamDate_locationId_calculationProfile: {
        panjangamDate: dateObj,
        locationId: location.id,
        calculationProfile
      }
    },
    include: {
      activeResult: true,
      activeOverride: true
    }
  });

  if (
    !publication ||
    publication.activeResult.status !== 'SUCCEEDED' ||
    !publication.activeResult.payloadJson
  ) {
    return {
      status: 'UNAVAILABLE',
      reason: 'NO_VALIDATED_PUBLICATION',
      date: resolvedDate,
      location: locationDto,
      calculationProfile
    };
  }

  const basePayload = publication.activeResult.payloadJson as unknown as PanjangamCalculationPayload;
  const activeOverridePayload =
    publication.activeOverride && publication.activeOverride.status === 'APPROVED'
      ? (publication.activeOverride.overridePayloadJson as unknown as PanjangamOverridePayload)
      : null;

  const merged = applyOverrideToPayload(basePayload, activeOverridePayload);

  return {
    status: 'AVAILABLE',
    date: resolvedDate,
    location: locationDto,
    calculationProfile,
    isOverridden: Boolean(activeOverridePayload),
    publishedAt: publication.publishedAt.toISOString(),
    editorialNote: merged.editorialNote,
    panjangam: merged.payload
  };
}

export function serializeAdminActor(
  user: Pick<AdminUser, 'id' | 'fullName' | 'email'> | null
): { id: string; fullName: string; email: string } | null {
  if (!user) return null;
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email
  };
}

export function serializeLocation(loc: PanjangamLocation) {
  return {
    id: loc.id,
    code: loc.code,
    nameEn: loc.nameEn,
    nameTa: loc.nameTa,
    state: loc.state,
    countryCode: loc.countryCode,
    latitude: loc.latitude,
    longitude: loc.longitude,
    elevationMeters: loc.elevationMeters,
    timezone: loc.timezone,
    isActive: loc.isActive,
    displayOrder: loc.displayOrder
  };
}
