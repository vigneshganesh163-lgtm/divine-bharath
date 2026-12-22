import path from 'path';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { logger } from '../config/logger';
import {
  acquireLeaseLock,
  releaseLeaseLock,
  syncRollingPanjangamWindow
} from '../modules/panjangam/coordinator.service';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const GLOBAL_SYNC_LOCK_KEY = 'JOB:DAILY_PANJANGAM_SYNC';
const GLOBAL_SYNC_LEASE_SECONDS = 300;

function parseIntArg(flag: string, fallback: number, min: number, max: number): number {
  const prefix = `--${flag}=`;
  const found = process.argv.find((arg) => arg.startsWith(prefix));
  if (!found) return fallback;
  const raw = Number(found.slice(prefix.length));
  if (!Number.isInteger(raw) || raw < min || raw > max) {
    throw new Error(`Invalid --${flag} value "${found.slice(prefix.length)}". Expected integer between ${min} and ${max}.`);
  }
  return raw;
}

async function runDailySyncJob(): Promise<void> {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL must be set before running syncPanjangam job');
  }

  const daysBack = parseIntArg('days-back', 1, 0, 7);
  const daysAhead = parseIntArg('days-ahead', 14, 0, 60);
  const force = process.argv.includes('--force');

  const prisma = new PrismaClient();
  let lockToken: bigint | null = null;

  try {
    lockToken = await acquireLeaseLock(
      prisma,
      GLOBAL_SYNC_LOCK_KEY,
      `cron-${process.pid}`,
      GLOBAL_SYNC_LEASE_SECONDS
    );

    if (lockToken === null) {
      logger.warn(
        { lockKey: GLOBAL_SYNC_LOCK_KEY },
        'Daily Panjangam sync job skipped because another sync run currently holds the lease'
      );
      return;
    }

    logger.info(
      { daysBack, daysAhead, force, mode: 'DRAFT_ONLY', fencingToken: lockToken.toString() },
      'Starting scheduled Daily Panjangam rolling-window draft calculation sync'
    );

    const summary = await syncRollingPanjangamWindow(prisma, {
      daysBack,
      daysAhead,
      triggerSource: 'SCHEDULED_CRON',
      force
    });

    logger.info(
      {
        summary,
        mode: 'DRAFT_ONLY',
        fencingToken: lockToken.toString()
      },
      'Completed scheduled Daily Panjangam draft sync (no results auto-published; explicit admin review and daily_panjangam:publish approval required)'
    );
  } finally {
    if (lockToken !== null) {
      await releaseLeaseLock(prisma, GLOBAL_SYNC_LOCK_KEY, lockToken, `cron-${process.pid}`).catch(() => {});
    }
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  runDailySyncJob().catch((err) => {
    logger.error({ err }, 'Scheduled Daily Panjangam sync job failed');
    process.exit(1);
  });
}
