import type { CorsOptions } from 'cors';
import { env } from './env';
import { AppError } from '../middleware/error.middleware';

const allowedOrigins = new Set(env.corsOrigins);

export const corsOptions: CorsOptions = {
  origin(origin, callback) {
    // Allow non-browser / same-origin server-to-server requests with no Origin header
    if (!origin) {
      callback(null, true);
      return;
    }

    if (allowedOrigins.has(origin)) {
      callback(null, true);
      return;
    }

    callback(new AppError(403, 'CORS_ORIGIN_DENIED', 'Origin is not permitted by CORS policy'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Authorization', 'Content-Type', 'X-Requested-With', 'Idempotency-Key'],
  maxAge: 600
};
