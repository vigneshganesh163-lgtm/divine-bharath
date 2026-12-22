import { PrismaClient } from '@prisma/client';
import { env } from './env';
import { logger } from './logger';

let prismaInstance: PrismaClient | null = null;

export function getPrismaClient(): PrismaClient | null {
  if (!env.databaseUrl) {
    return null;
  }

  if (!prismaInstance) {
    prismaInstance = new PrismaClient({
      log: env.isDevelopment ? ['warn', 'error'] : ['error']
    });
  }

  return prismaInstance;
}

export interface DatabaseHealthResult {
  status: 'connected' | 'disconnected' | 'unconfigured';
  latencyMs?: number;
}

export async function checkDatabaseHealth(timeoutMs = 3000): Promise<DatabaseHealthResult> {
  const client = getPrismaClient();
  if (!client) {
    return { status: 'unconfigured' };
  }

  const startedAt = Date.now();
  let timer: NodeJS.Timeout | undefined;

  try {
    await Promise.race([
      client.$queryRaw`SELECT 1`,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error('Database health check timed out'));
        }, timeoutMs);
      })
    ]);

    return {
      status: 'connected',
      latencyMs: Date.now() - startedAt
    };
  } catch (err) {
    logger.warn(
      { err: err instanceof Error ? err.message : 'Unknown database error' },
      'Database health check failed'
    );
    return { status: 'disconnected' };
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}

export async function disconnectPrisma(): Promise<void> {
  if (prismaInstance) {
    await prismaInstance.$disconnect();
    prismaInstance = null;
  }
}
