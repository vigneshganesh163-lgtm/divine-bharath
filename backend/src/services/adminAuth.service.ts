import type { PrismaClient } from '@prisma/client';

export interface AuthenticatedAdminContext {
  id: string;
  email: string;
  fullName: string;
  phoneE164: string | null;
  sessionId: string;
  familyId: string;
  roles: {
    id: string;
    slug: string;
    name: string;
    isSystemRole: boolean;
  }[];
  permissions: string[];
}

export async function loadAdminProfileWithPermissions(
  prisma: PrismaClient,
  adminUserId: string,
  sessionId: string,
  familyId: string
): Promise<AuthenticatedAdminContext | null> {
  const user = await prisma.adminUser.findUnique({
    where: { id: adminUserId },
    select: {
      id: true,
      email: true,
      fullName: true,
      phoneE164: true,
      isActive: true,
      userRoles: {
        where: {
          role: { isActive: true }
        },
        select: {
          role: {
            select: {
              id: true,
              slug: true,
              name: true,
              isSystemRole: true,
              rolePermissions: {
                select: {
                  permission: {
                    select: {
                      code: true
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  });

  if (!user || !user.isActive) {
    return null;
  }

  const roles = user.userRoles.map((ur) => ({
    id: ur.role.id,
    slug: ur.role.slug,
    name: ur.role.name,
    isSystemRole: ur.role.isSystemRole
  }));

  const permissionSet = new Set<string>();
  for (const ur of user.userRoles) {
    for (const rp of ur.role.rolePermissions) {
      permissionSet.add(rp.permission.code);
    }
  }

  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    phoneE164: user.phoneE164,
    sessionId,
    familyId,
    roles,
    permissions: Array.from(permissionSet).sort()
  };
}
