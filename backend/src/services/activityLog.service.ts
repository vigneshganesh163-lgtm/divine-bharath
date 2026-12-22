import type { Request } from 'express';
import type { ActorType, Prisma } from '@prisma/client';
import { getPrismaClient } from '../config/prisma';
import { logger } from '../config/logger';

export interface ActivityLogInput {
  actorId?: string | null;
  actorType: ActorType;
  module: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  beforeJson?: Prisma.InputJsonValue;
  afterJson?: Prisma.InputJsonValue;
  req?: Request;
}

export async function writeActivityLog(input: ActivityLogInput): Promise<void> {
  const prisma = getPrismaClient();
  if (!prisma) {
    return;
  }

  try {
    await prisma.activityLog.create({
      data: {
        actorId: input.actorId ?? null,
        actorType: input.actorType,
        module: input.module,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        beforeJson: input.beforeJson,
        afterJson: input.afterJson,
        ipAddress: input.req?.ip?.slice(0, 64) ?? null,
        userAgent: input.req?.get('user-agent')?.slice(0, 512) ?? null
      }
    });
  } catch (err) {
    logger.error({ err, module: input.module, action: input.action }, 'Failed to write activity log');
  }
}
