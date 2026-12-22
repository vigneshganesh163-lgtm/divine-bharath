import { Router, type NextFunction, type Request, type Response } from 'express';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { getPrismaClient } from '../../../config/prisma';
import { AppError } from '../../../middleware/error.middleware';
import { requireAdminAuth } from '../../../middleware/adminAuth.middleware';
import { requirePermission } from '../../../middleware/permission.middleware';
import {
  validateBody,
  validateParams,
  validateQuery
} from '../../../middleware/validate.middleware';
import { hashPassword, validatePasswordStrength } from '../../../utils/password';
import { writeActivityLog } from '../../../services/activityLog.service';
import { SUPER_ADMIN_ROLE_SLUG } from '../../../constants/rbac';

const adminUsersRouter = Router();

const e164PhoneSchema = z
  .string()
  .trim()
  .regex(
    /^\+[1-9][0-9]{6,14}$/,
    'Phone number must be in international E.164 format (e.g., +919876543210)'
  );

const listUsersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  search: z.string().trim().max(120).optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((val) => val === 'true')
    .optional(),
  roleSlug: z.string().trim().max(100).optional()
});

const createUserSchema = z.object({
  email: z.string().trim().email('Valid email is required').max(255).toLowerCase(),
  fullName: z.string().trim().min(2).max(150),
  phoneE164: e164PhoneSchema.optional().or(z.literal('').transform(() => undefined)),
  password: z.string().min(12, 'Initial password must be at least 12 characters').max(128),
  roleSlugs: z
    .array(z.string().trim().min(2).max(100))
    .min(1, 'At least one role is required')
    .max(20)
});

const updateUserSchema = z.object({
  fullName: z.string().trim().min(2).max(150).optional(),
  phoneE164: e164PhoneSchema
    .nullable()
    .optional()
    .or(z.literal('').transform(() => null)),
  isActive: z.boolean().optional(),
  roleSlugs: z.array(z.string().trim().min(2).max(100)).min(1).max(20).optional()
});

const userIdParamsSchema = z.object({
  id: z.string().uuid('User ID must be a valid UUID')
});

adminUsersRouter.get(
  '/',
  requireAdminAuth,
  requirePermission('user_management:view'),
  validateQuery(listUsersQuerySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const { page, limit, search, isActive, roleSlug } = req.query as unknown as z.infer<
        typeof listUsersQuerySchema
      >;

      const where: Prisma.AdminUserWhereInput = {
        ...(isActive !== undefined ? { isActive } : {}),
        ...(roleSlug
          ? {
              userRoles: {
                some: { role: { slug: roleSlug } }
              }
            }
          : {}),
        ...(search
          ? {
              OR: [
                { fullName: { contains: search, mode: 'insensitive' } },
                { email: { contains: search, mode: 'insensitive' } },
                { phoneE164: { contains: search, mode: 'insensitive' } }
              ]
            }
          : {})
      };

      const now = new Date();
      const [total, users] = await Promise.all([
        prisma.adminUser.count({ where }),
        prisma.adminUser.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
          select: {
            id: true,
            email: true,
            fullName: true,
            phoneE164: true,
            isActive: true,
            lastLoginAt: true,
            createdAt: true,
            updatedAt: true,
            userRoles: {
              select: {
                role: {
                  select: {
                    id: true,
                    slug: true,
                    name: true,
                    isSystemRole: true,
                    isActive: true
                  }
                }
              }
            },
            _count: {
              select: {
                sessions: {
                  where: {
                    revokedAt: null,
                    expiresAt: { gt: now }
                  }
                }
              }
            }
          }
        })
      ]);

      const formatted = users.map((u) => ({
        id: u.id,
        email: u.email,
        fullName: u.fullName,
        phoneE164: u.phoneE164,
        isActive: u.isActive,
        lastLoginAt: u.lastLoginAt,
        createdAt: u.createdAt,
        updatedAt: u.updatedAt,
        activeSessionCount: u._count.sessions,
        roles: u.userRoles.map((ur) => ur.role)
      }));

      res.status(200).json({
        data: formatted,
        meta: { page, limit, total }
      });
    } catch (err) {
      next(err);
    }
  }
);

adminUsersRouter.post(
  '/',
  requireAdminAuth,
  requirePermission('user_management:create'),
  validateBody(createUserSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const body = req.body as z.infer<typeof createUserSchema>;
      const strength = validatePasswordStrength(body.password);
      if (!strength.valid) {
        next(
          new AppError(
            400,
            'WEAK_PASSWORD',
            'Password does not meet strength requirements',
            strength.errors
          )
        );
        return;
      }

      const existing = await prisma.adminUser.findUnique({ where: { email: body.email } });
      if (existing) {
        next(
          new AppError(409, 'USER_ALREADY_EXISTS', 'An admin user with this email already exists')
        );
        return;
      }

      const uniqueSlugs = Array.from(new Set(body.roleSlugs));
      const roles = await prisma.role.findMany({
        where: { slug: { in: uniqueSlugs }, isActive: true }
      });

      if (roles.length !== uniqueSlugs.length) {
        const found = new Set(roles.map((r) => r.slug));
        const missing = uniqueSlugs.filter((s) => !found.has(s));
        next(
          new AppError(400, 'INVALID_ROLES', `Invalid or inactive role slugs: ${missing.join(', ')}`)
        );
        return;
      }

      const passwordHash = await hashPassword(body.password);

      const created = await prisma.$transaction(async (tx) => {
        const user = await tx.adminUser.create({
          data: {
            email: body.email,
            fullName: body.fullName,
            phoneE164: body.phoneE164 ?? null,
            passwordHash,
            isActive: true
          }
        });

        await tx.userRole.createMany({
          data: roles.map((role) => ({
            adminUserId: user.id,
            roleId: role.id,
            assignedById: req.admin!.id
          }))
        });

        return user;
      });

      await writeActivityLog({
        actorId: req.admin!.id,
        actorType: 'ADMIN',
        module: 'user_management',
        action: 'create_user',
        entityType: 'AdminUser',
        entityId: created.id,
        afterJson: {
          email: created.email,
          fullName: created.fullName,
          roleSlugs: roles.map((r) => r.slug)
        },
        req
      });

      res.status(201).json({
        data: {
          id: created.id,
          email: created.email,
          fullName: created.fullName,
          phoneE164: created.phoneE164,
          isActive: created.isActive,
          roles: roles.map((r) => ({ id: r.id, slug: r.slug, name: r.name })),
          invitationEmailSent: false,
          invitationNote:
            'Account created directly. Email invitations are not active until an email provider is integrated.',
          createdAt: created.createdAt
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

adminUsersRouter.patch(
  '/:id',
  requireAdminAuth,
  requirePermission('user_management:edit'),
  validateParams(userIdParamsSchema),
  validateBody(updateUserSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const { id } = req.params as z.infer<typeof userIdParamsSchema>;
      const body = req.body as z.infer<typeof updateUserSchema>;

      if (id === req.admin!.id && body.isActive === false) {
        next(
          new AppError(400, 'SELF_DEACTIVATION_FORBIDDEN', 'You cannot deactivate your own account')
        );
        return;
      }

      const existing = await prisma.adminUser.findUnique({
        where: { id },
        include: {
          userRoles: {
            include: {
              role: { select: { id: true, slug: true, name: true } }
            }
          }
        }
      });

      if (!existing) {
        next(new AppError(404, 'USER_NOT_FOUND', 'Admin user not found'));
        return;
      }

      const previousRoleSlugs = existing.userRoles.map((ur) => ur.role.slug);
      const currentlySuperAdmin = previousRoleSlugs.includes(SUPER_ADMIN_ROLE_SLUG);

      let roles: { id: string; slug: string; name: string }[] | null = null;
      if (body.roleSlugs !== undefined) {
        const uniqueSlugs = Array.from(new Set(body.roleSlugs));
        roles = await prisma.role.findMany({
          where: { slug: { in: uniqueSlugs }, isActive: true },
          select: { id: true, slug: true, name: true }
        });

        if (roles.length !== uniqueSlugs.length) {
          const found = new Set(roles.map((r) => r.slug));
          const missing = uniqueSlugs.filter((s) => !found.has(s));
          next(
            new AppError(
              400,
              'INVALID_ROLES',
              `Invalid or inactive role slugs: ${missing.join(', ')}`
            )
          );
          return;
        }
      }

      const willDeactivate = body.isActive === false && existing.isActive;
      const willLoseSuperAdminRole =
        currentlySuperAdmin &&
        roles !== null &&
        !roles.some((r) => r.slug === SUPER_ADMIN_ROLE_SLUG);

      const result = await prisma.$transaction(async (tx) => {
        // Guard against losing the last active Super Admin account
        if (currentlySuperAdmin && existing.isActive && (willDeactivate || willLoseSuperAdminRole)) {
          const otherActiveSuperAdmins = await tx.adminUser.count({
            where: {
              id: { not: id },
              isActive: true,
              userRoles: {
                some: {
                  role: { slug: SUPER_ADMIN_ROLE_SLUG, isActive: true }
                }
              }
            }
          });

          if (otherActiveSuperAdmins === 0) {
            throw new AppError(
              400,
              'LAST_SUPER_ADMIN_PROTECTED',
              'Cannot deactivate or remove the Super Admin role from the last active Super Admin account.'
            );
          }
        }

        const user = await tx.adminUser.update({
          where: { id },
          data: {
            ...(body.fullName !== undefined ? { fullName: body.fullName } : {}),
            ...(body.phoneE164 !== undefined ? { phoneE164: body.phoneE164 } : {}),
            ...(body.isActive !== undefined ? { isActive: body.isActive } : {})
          }
        });

        let revokedSessionsCount = 0;
        if (body.isActive === false) {
          const revoked = await tx.adminSession.updateMany({
            where: { adminUserId: id, revokedAt: null },
            data: { revokedAt: new Date() }
          });
          revokedSessionsCount = revoked.count;
        }

        if (roles !== null) {
          await tx.userRole.deleteMany({ where: { adminUserId: id } });
          await tx.userRole.createMany({
            data: roles.map((r) => ({
              adminUserId: id,
              roleId: r.id,
              assignedById: req.admin!.id
            }))
          });
        }

        return { user, revokedSessionsCount };
      });

      const actionName =
        body.isActive === false && existing.isActive
          ? 'deactivate_user'
          : body.isActive === true && !existing.isActive
            ? 'activate_user'
            : 'update_user';

      await writeActivityLog({
        actorId: req.admin!.id,
        actorType: 'ADMIN',
        module: 'user_management',
        action: actionName,
        entityType: 'AdminUser',
        entityId: result.user.id,
        beforeJson: {
          fullName: existing.fullName,
          isActive: existing.isActive,
          roleSlugs: previousRoleSlugs.sort()
        },
        afterJson: {
          fullName: result.user.fullName,
          isActive: result.user.isActive,
          roleSlugs: (roles ? roles.map((r) => r.slug) : previousRoleSlugs).sort(),
          ...(result.revokedSessionsCount > 0
            ? { revokedSessionsCount: result.revokedSessionsCount }
            : {})
        },
        req
      });

      res.status(200).json({
        data: {
          id: result.user.id,
          email: result.user.email,
          fullName: result.user.fullName,
          phoneE164: result.user.phoneE164,
          isActive: result.user.isActive,
          roles:
            roles ??
            existing.userRoles.map((ur) => ({
              id: ur.role.id,
              slug: ur.role.slug,
              name: ur.role.name
            })),
          revokedSessionsCount: result.revokedSessionsCount,
          updatedAt: result.user.updatedAt
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

export { adminUsersRouter };
