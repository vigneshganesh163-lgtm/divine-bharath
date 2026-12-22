import { Router, type Request, type Response, type NextFunction } from 'express';
import { env } from '../../config/env';
import { checkDatabaseHealth } from '../../config/prisma';

const healthRouter = Router();

healthRouter.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const dbHealth = await checkDatabaseHealth();
    const isHealthy = dbHealth.status === 'connected';

    // In production, a disconnected database marks health as 503 degraded.
    // In development/test, return 200 with clear database status so the foundation can be verified
    // before local database credentials are provisioned.
    const httpStatus = env.isProduction && !isHealthy ? 503 : 200;

    res.status(httpStatus).json({
      data: {
        status: isHealthy ? 'ok' : 'degraded',
        service: 'divine-bharat-api',
        apiVersion: 'v1',
        environment: env.nodeEnv,
        timestamp: new Date().toISOString(),
        uptimeSeconds: Math.floor(process.uptime()),
        database: {
          status: dbHealth.status,
          ...(dbHealth.latencyMs !== undefined ? { latencyMs: dbHealth.latencyMs } : {})
        }
      }
    });
  } catch (err) {
    next(err);
  }
});

export { healthRouter };
