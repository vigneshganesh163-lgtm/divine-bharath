import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { env } from '../config/env';
import { logger } from '../config/logger';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(new AppError(404, 'ROUTE_NOT_FOUND', `Route not found: ${req.method} ${req.originalUrl}`));
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (res.headersSent) {
    return;
  }

  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message
    }));

    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed',
        details
      }
    });
    return;
  }

  if (err instanceof AppError) {
    const logPayload = {
      statusCode: err.statusCode,
      code: err.code,
      method: req.method,
      path: req.originalUrl
    };

    if (err.statusCode >= 500) {
      logger.error({ ...logPayload, err }, err.message);
    } else {
      logger.warn(logPayload, err.message);
    }

    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.statusCode >= 500 && env.isProduction ? 'Internal server error' : err.message,
        ...(err.details !== undefined && !env.isProduction ? { details: err.details } : {})
      }
    });
    return;
  }

  // Handle oversized request payloads from express.json() / body-parser
  if (
    typeof err === 'object' &&
    err !== null &&
    (('type' in err && (err as { type?: string }).type === 'entity.too.large') ||
      ('status' in err && (err as { status?: number }).status === 413))
  ) {
    res.status(413).json({
      error: {
        code: 'PAYLOAD_TOO_LARGE',
        message: 'Request payload exceeds the maximum allowed size'
      }
    });
    return;
  }

  // Handle malformed JSON payloads from express.json()
  if (err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400) {
    res.status(400).json({
      error: {
        code: 'INVALID_JSON',
        message: 'Malformed JSON request payload'
      }
    });
    return;
  }

  // Unexpected internal error — never expose stack traces, secrets, or DB internals in production
  logger.error(
    {
      err,
      method: req.method,
      path: req.originalUrl
    },
    'Unhandled application error'
  );

  res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: env.isProduction
        ? 'An unexpected error occurred'
        : err instanceof Error
          ? err.message
          : 'An unexpected error occurred'
    }
  });
}
