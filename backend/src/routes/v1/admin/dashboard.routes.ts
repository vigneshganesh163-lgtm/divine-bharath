import { Router, type NextFunction, type Request, type Response } from 'express';
import { getPrismaClient } from '../../../config/prisma';
import { AppError } from '../../../middleware/error.middleware';
import { requireAdminAuth } from '../../../middleware/adminAuth.middleware';
import { requirePermission } from '../../../middleware/permission.middleware';

const adminDashboardRouter = Router();

/**
 * GET /api/v1/admin/dashboard
 * Real PostgreSQL-backed operational metrics for Release 1 Dashboard.
 * Never returns simulated counts or sensitive PII/secrets.
 */
adminDashboardRouter.get(
  '/',
  requireAdminAuth,
  requirePermission('dashboard:view'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const now = new Date();

      const [
        enquiryStatusGroups,
        overdueFollowUpsCount,
        upcomingFollowUpsCount,
        completedFollowUpsCount,
        servicesWithCounts,
        verifiedCustomersCount,
        activeAdminUsersCount,
        recentLogs
      ] = await Promise.all([
        prisma.enquiry.groupBy({
          by: ['status'],
          _count: { _all: true }
        }),
        prisma.enquiryFollowUp.count({
          where: {
            isCompleted: false,
            nextFollowUpAt: { lt: now }
          }
        }),
        prisma.enquiryFollowUp.count({
          where: {
            isCompleted: false,
            nextFollowUpAt: { gte: now }
          }
        }),
        prisma.enquiryFollowUp.count({
          where: { isCompleted: true }
        }),
        prisma.service.findMany({
          orderBy: { displayOrder: 'asc' },
          select: {
            id: true,
            slug: true,
            name: true,
            status: true,
            displayOrder: true,
            _count: { select: { enquiries: true } }
          }
        }),
        prisma.customer.count({
          where: { isPhoneVerified: true }
        }),
        prisma.adminUser.count({
          where: { isActive: true }
        }),
        prisma.activityLog.findMany({
          orderBy: { createdAt: 'desc' },
          take: 10,
          select: {
            id: true,
            actorType: true,
            module: true,
            action: true,
            entityType: true,
            entityId: true,
            createdAt: true,
            actor: {
              select: { id: true, fullName: true, email: true }
            }
          }
        })
      ]);

      const statusCounts: Record<string, number> = {};
      let totalEnquiries = 0;
      for (const grp of enquiryStatusGroups) {
        statusCounts[grp.status] = grp._count._all;
        totalEnquiries += grp._count._all;
      }

      res.status(200).json({
        data: {
          generatedAt: now.toISOString(),
          enquiries: {
            total: totalEnquiries,
            new: statusCounts['NEW'] ?? 0,
            assigned: statusCounts['ASSIGNED'] ?? 0,
            contacted: statusCounts['CONTACTED'] ?? 0,
            inProgress: statusCounts['IN_PROGRESS'] ?? 0,
            confirmed: statusCounts['CONFIRMED'] ?? 0,
            completed: statusCounts['COMPLETED'] ?? 0,
            cancelled: statusCounts['CANCELLED'] ?? 0
          },
          followUps: {
            overdue: overdueFollowUpsCount,
            upcoming: upcomingFollowUpsCount,
            completed: completedFollowUpsCount
          },
          breakdownByService: servicesWithCounts.map((svc) => ({
            id: svc.id,
            slug: svc.slug,
            name: svc.name,
            status: svc.status,
            displayOrder: svc.displayOrder,
            enquiryCount: svc._count.enquiries
          })),
          summary: {
            verifiedCustomersCount,
            activeAdminUsersCount,
            totalServicesCount: servicesWithCounts.length
          },
          recentActivity: recentLogs.map((log) => ({
            id: log.id,
            actorType: log.actorType,
            actorName: log.actor?.fullName ?? (log.actorType === 'SYSTEM' ? 'Public / System' : 'Unknown'),
            actorEmail: log.actor?.email ?? null,
            module: log.module,
            action: log.action,
            entityType: log.entityType,
            entityId: log.entityId,
            createdAt: log.createdAt
          }))
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

export { adminDashboardRouter };
