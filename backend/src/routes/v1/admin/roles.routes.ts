import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { getPrismaClient } from '../../../config/prisma';
import { AppError } from '../../../middleware/error.middleware';
import { requireAdminAuth } from '../../../middleware/adminAuth.middleware';
import { requirePermission } from '../../../middleware/permission.middleware';
import { validateBody, validateParams } from '../../../middleware/validate.middleware';
import { writeActivityLog } from '../../../services/activityLog.service';
import { SUPER_ADMIN_ROLE_SLUG } from '../../../constants/rbac';

const adminRolesRouter = Router();

const createRoleSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(100)
    .regex(
      /^[a-z0-9_]+$/,
      'Role slug must contain only lowercase letters, numbers, and underscores'
    ),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).optional(),
  permissionCodes: z.array(z.string().trim().min(2).max(120)).max(200).default([])
});

const updateRoleSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(500).nullable().optional(),
  isActive: z.boolean().optional(),
  permissionCodes: z.array(z.string().trim().min(2).max(120)).max(200).optional()
});

const roleIdParamsSchema = z.object({
  id: z.string().uuid('Role ID must be a valid UUID')
});

adminRolesRouter.get(
  '/permissions',
  requireAdminAuth,
  requirePermission('roles_permissions:view'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const permissions = await prisma.permission.findMany({
        orderBy: [{ module: 'asc' }, { action: 'asc' }]
      });

      const groupedByModule: Record<
        string,
        { id: string; code: string; module: string; action: string; description: string | null }[]
      > = {};

      for (const perm of permissions) {
        if (!groupedByModule[perm.module]) {
          groupedByModule[perm.module] = [];
        }
        groupedByModule[perm.module]!.push({
          id: perm.id,
          code: perm.code,
          module: perm.module,
          action: perm.action,
          description: perm.description
        });
      }

      res.status(200).json({
        data: permissions,
        meta: {
          total: permissions.length,
          groupedByModule
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

adminRolesRouter.get(
  '/roles',
  requireAdminAuth,
  requirePermission('roles_permissions:view'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const roles = await prisma.role.findMany({
        orderBy: [{ isSystemRole: 'desc' }, { name: 'asc' }],
        include: {
          rolePermissions: {
            include: {
              permission: {
                select: { id: true, code: true, module: true, action: true }
              }
            }
          },
          userRoles: {
            include: {
              adminUser: {
                select: { id: true, fullName: true, email: true, isActive: true }
              }
            }
          },
          _count: {
            select: { userRoles: true }
          }
        }
      });

      const formatted = roles.map((role) => ({
        id: role.id,
        slug: role.slug,
        name: role.name,
        description: role.description,
        isSystemRole: role.isSystemRole,
        isActive: role.isActive,
        userCount: role._count.userRoles,
        users: role.userRoles
          .map((ur) => ur.adminUser)
          .sort((a, b) => a.fullName.localeCompare(b.fullName)),
        permissions: role.rolePermissions.map((rp) => rp.permission.code).sort(),
        createdAt: role.createdAt,
        updatedAt: role.updatedAt
      }));

      res.status(200).json({
        data: formatted,
        meta: { total: formatted.length }
      });
    } catch (err) {
      next(err);
    }
  }
);

adminRolesRouter.post(
  '/roles',
  requireAdminAuth,
  requirePermission('roles_permissions:create'),
  validateBody(createRoleSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const body = req.body as z.infer<typeof createRoleSchema>;
      const uniqueCodes = Array.from(new Set(body.permissionCodes));

      const matchedPermissions =
        uniqueCodes.length > 0
          ? await prisma.permission.findMany({ where: { code: { in: uniqueCodes } } })
          : [];

      if (matchedPermissions.length !== uniqueCodes.length) {
        const foundSet = new Set(matchedPermissions.map((p) => p.code));
        const unknown = uniqueCodes.filter((c) => !foundSet.has(c));
        next(
          new AppError(400, 'UNKNOWN_PERMISSIONS', `Unknown permission codes: ${unknown.join(', ')}`)
        );
        return;
      }

      const existing = await prisma.role.findFirst({
        where: { OR: [{ slug: body.slug }, { name: body.name }] }
      });
      if (existing) {
        next(
          new AppError(409, 'ROLE_ALREADY_EXISTS', 'A role with this slug or name already exists')
        );
        return;
      }

      const created = await prisma.$transaction(async (tx) => {
        const role = await tx.role.create({
          data: {
            slug: body.slug,
            name: body.name,
            description: body.description ?? null,
            isSystemRole: false,
            isActive: true
          }
        });

        if (matchedPermissions.length > 0) {
          await tx.rolePermission.createMany({
            data: matchedPermissions.map((p) => ({
              roleId: role.id,
              permissionId: p.id
            }))
          });
        }

        return role;
      });

      await writeActivityLog({
        actorId: req.admin!.id,
        actorType: 'ADMIN',
        module: 'roles_permissions',
        action: 'create_role',
        entityType: 'Role',
        entityId: created.id,
        afterJson: { slug: created.slug, name: created.name, permissions: uniqueCodes },
        req
      });

      res.status(201).json({
        data: {
          id: created.id,
          slug: created.slug,
          name: created.name,
          description: created.description,
          isSystemRole: created.isSystemRole,
          isActive: created.isActive,
          userCount: 0,
          users: [],
          permissions: uniqueCodes.sort(),
          createdAt: created.createdAt
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

adminRolesRouter.patch(
  '/roles/:id',
  requireAdminAuth,
  requirePermission('roles_permissions:edit'),
  validateParams(roleIdParamsSchema),
  validateBody(updateRoleSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const { id } = req.params as z.infer<typeof roleIdParamsSchema>;
      const body = req.body as z.infer<typeof updateRoleSchema>;

      const existing = await prisma.role.findUnique({
        where: { id },
        include: {
          rolePermissions: {
            include: { permission: { select: { code: true } } }
          }
        }
      });

      if (!existing) {
        next(new AppError(404, 'ROLE_NOT_FOUND', 'Role not found'));
        return;
      }

      // Protect system Super Admin role from deactivation, renaming, or permission removal
      if (existing.slug === SUPER_ADMIN_ROLE_SLUG || existing.isSystemRole) {
        if (body.isActive === false) {
          next(
            new AppError(
              400,
              'SYSTEM_ROLE_PROTECTED',
              'Super Admin system role cannot be deactivated'
            )
          );
          return;
        }
        if (body.permissionCodes !== undefined) {
          next(
            new AppError(
              400,
              'SYSTEM_ROLE_PROTECTED',
              'Super Admin system role permissions cannot be restricted'
            )
          );
          return;
        }
        if (body.name !== undefined && body.name !== existing.name) {
          next(
            new AppError(400, 'SYSTEM_ROLE_PROTECTED', 'System role name cannot be modified')
          );
          return;
        }
      }

      if (body.name && body.name !== existing.name) {
        const nameConflict = await prisma.role.findFirst({
          where: { name: body.name, id: { not: id } }
        });
        if (nameConflict) {
          next(new AppError(409, 'ROLE_ALREADY_EXISTS', 'Another role already uses this name'));
          return;
        }
      }

      let matchedPermissions: { id: string; code: string }[] | null = null;
      if (body.permissionCodes !== undefined) {
        const uniqueCodes = Array.from(new Set(body.permissionCodes));
        matchedPermissions =
          uniqueCodes.length > 0
            ? await prisma.permission.findMany({
                where: { code: { in: uniqueCodes } },
                select: { id: true, code: true }
              })
            : [];

        if (matchedPermissions.length !== uniqueCodes.length) {
          const foundSet = new Set(matchedPermissions.map((p) => p.code));
          const unknown = uniqueCodes.filter((c) => !foundSet.has(c));
          next(
            new AppError(
              400,
              'UNKNOWN_PERMISSIONS',
              `Unknown permission codes: ${unknown.join(', ')}`
            )
          );
          return;
        }
      }

      const updated = await prisma.$transaction(async (tx) => {
        const role = await tx.role.update({
          where: { id },
          data: {
            ...(body.name !== undefined ? { name: body.name } : {}),
            ...(body.description !== undefined ? { description: body.description } : {}),
            ...(body.isActive !== undefined ? { isActive: body.isActive } : {})
          }
        });

        if (matchedPermissions !== null) {
          await tx.rolePermission.deleteMany({ where: { roleId: id } });
          if (matchedPermissions.length > 0) {
            await tx.rolePermission.createMany({
              data: matchedPermissions.map((p) => ({
                roleId: id,
                permissionId: p.id
              }))
            });
          }
        }

        return role;
      });

      const finalPermissions =
        matchedPermissions !== null
          ? matchedPermissions.map((p) => p.code).sort()
          : existing.rolePermissions.map((rp) => rp.permission.code).sort();

      await writeActivityLog({
        actorId: req.admin!.id,
        actorType: 'ADMIN',
        module: 'roles_permissions',
        action: 'update_role',
        entityType: 'Role',
        entityId: updated.id,
        beforeJson: {
          name: existing.name,
          isActive: existing.isActive,
          permissions: existing.rolePermissions.map((rp) => rp.permission.code).sort()
        },
        afterJson: {
          name: updated.name,
          isActive: updated.isActive,
          permissions: finalPermissions
        },
        req
      });

      res.status(200).json({
        data: {
          id: updated.id,
          slug: updated.slug,
          name: updated.name,
          description: updated.description,
          isSystemRole: updated.isSystemRole,
          isActive: updated.isActive,
          permissions: finalPermissions,
          updatedAt: updated.updatedAt
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

adminRolesRouter.delete(
  '/roles/:id',
  requireAdminAuth,
  requirePermission('roles_permissions:delete'),
  validateParams(roleIdParamsSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const { id } = req.params as z.infer<typeof roleIdParamsSchema>;
      const existing = await prisma.role.findUnique({
        where: { id },
        include: {
          _count: { select: { userRoles: true } }
        }
      });

      if (!existing) {
        next(new AppError(404, 'ROLE_NOT_FOUND', 'Role not found'));
        return;
      }

      if (existing.isSystemRole || existing.slug === SUPER_ADMIN_ROLE_SLUG) {
        next(
          new AppError(400, 'SYSTEM_ROLE_PROTECTED', 'System roles cannot be deleted')
        );
        return;
      }

      if (existing._count.userRoles > 0) {
        next(
          new AppError(
            409,
            'ROLE_IN_USE',
            'Reassign users away from this role before deleting it'
          )
        );
        return;
      }

      await prisma.role.delete({ where: { id } });

      await writeActivityLog({
        actorId: req.admin!.id,
        actorType: 'ADMIN',
        module: 'roles_permissions',
        action: 'delete_role',
        entityType: 'Role',
        entityId: existing.id,
        beforeJson: { slug: existing.slug, name: existing.name },
        req
      });

      res.status(200).json({
        data: { deleted: true, id: existing.id, slug: existing.slug }
      });
    } catch (err) {
      next(err);
    }
  }
);

export { adminRolesRouter };
