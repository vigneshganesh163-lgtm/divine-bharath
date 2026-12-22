import express, { type Express } from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import { env } from './config/env';
import { logger } from './config/logger';
import { corsOptions } from './config/cors';
import { v1Router } from './routes/v1';
import { errorHandler, notFoundHandler } from './middleware/error.middleware';

export function createApp(): Express {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', env.trustProxy);

  // Basic security headers (API is consumed by separate approved public & admin origins via strict CORS)
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' }
    })
  );

  // Strict environment-configured CORS
  app.use(cors(corsOptions));

  // Structured HTTP request logging
  app.use(
    pinoHttp({
      logger,
      autoLogging: {
        ignore: (req) => req.url === '/api/v1/health' && env.isTest
      }
    })
  );

  // Body & cookie parsing with explicit payload size limits
  app.use(cookieParser());
  app.use(express.json({ limit: env.requestBodyLimit }));
  app.use(express.urlencoded({ extended: false, limit: env.requestBodyLimit }));

  // Versioned API routes
  app.use('/api/v1', v1Router);

  // 404 & centralized error handling
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
