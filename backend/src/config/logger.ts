import pino from 'pino';
import { env } from './env';

export const logger = pino({
  level: env.logLevel,
  base: {
    service: 'divine-bharat-api',
    env: env.nodeEnv
  },
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'res.headers["set-cookie"]',
      '*.password',
      '*.passwordHash',
      '*.token',
      '*.accessToken',
      '*.refreshToken',
      '*.secret',
      '*.otp',
      '*.databaseUrl',
      '*.birthDate',
      '*.birthTime',
      '*.birthPlace',
      '*.guestFullName',
      '*.guestPhoneE164',
      '*.guestEmail',
      '*.astrologyDetails'
    ],
    censor: '[REDACTED]'
  },
  timestamp: pino.stdTimeFunctions.isoTime
});
