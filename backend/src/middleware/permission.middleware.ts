import type { NextFunction, Request, Response } from 'express';
import { AppError } from './error.middleware';

/**
 * Dynamic database-backed permission guard.
 * Enforces authorization strictly against req.admin.permissions loaded from PostgreSQL.
 * Never relies on hardcoded role names.
 */
export function requirePermission(...requiredPermissions: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.admin) {
      next(new AppError(401, 'AUTHENTICATION_REQUIRED', 'Admin authentication is required'));
      return;
    }

    const granted = new Set(req.admin.permissions);
    const missing = requiredPermissions.filter((perm) => !granted.has(perm));

    if (missing.length > 0) {
      next(
        new AppError(
          403,
          'INSUFFICIENT_PERMISSIONS',
          'You do not have permission to perform this action'
        )
      );
      return;
    }

    next();
  };
}
