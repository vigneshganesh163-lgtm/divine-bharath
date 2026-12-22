import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { env } from '../../../config/env';
import { getPrismaClient } from '../../../config/prisma';
import { AppError } from '../../../middleware/error.middleware';
import { requireAdminAuth } from '../../../middleware/adminAuth.middleware';
import { requirePermission } from '../../../middleware/permission.middleware';
import { validateBody } from '../../../middleware/validate.middleware';
import { writeActivityLog } from '../../../services/activityLog.service';

const adminSettingsRouter = Router();

const SETTING_KEY = 'release1_default';

const ALLOWED_TIMEZONES = ['Asia/Kolkata', 'UTC', 'Asia/Singapore', 'Europe/London', 'America/New_York'] as const;

const updateSettingsSchema = z
  .object({
    platformName: z.string().trim().min(2).max(120).optional(),
    brandTagline: z.string().trim().min(2).max(200).optional(),
    supportPhone: z.string().trim().min(4).max(60).optional(),
    supportEmail: z.string().trim().email('Valid support email is required').max(255).optional(),
    supportLocation: z.string().trim().min(2).max(200).optional(),
    privacyNoticeVersion: z.string().trim().min(1).max(40).optional(),
    defaultTimezone: z.enum(ALLOWED_TIMEZONES).optional(),
    defaultLanguage: z.enum(['EN', 'TA', 'HI']).optional(),
    guestEnquiriesEnabled: z.boolean().optional(),
    enquiryReferencePrefix: z
      .string()
      .trim()
      .regex(/^[A-Z]{2,6}$/, 'Reference prefix must be 2 to 6 uppercase letters')
      .optional()
  })
  .strict();

async function ensurePlatformSettingRow() {
  const prisma = getPrismaClient();
  if (!prisma) {
    throw new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured');
  }

  return prisma.platformSetting.upsert({
    where: { key: SETTING_KEY },
    update: {},
    create: {
      key: SETTING_KEY,
      platformName: 'Divine Bharat',
      brandTagline: 'Sanatana · Wellness · Heritage',
      supportPhone: '1800-SANVAYA (Toll Free)',
      supportEmail: 'namaste@divinebharat.in',
      supportLocation: 'Rooted in Tamil Nadu • Serving All Bharat',
      defaultTimezone: 'Asia/Kolkata',
      defaultLanguage: 'EN',
      privacyNoticeVersion: 'v1.0',
      guestEnquiriesEnabled: true,
      enquiryReferencePrefix: 'DB'
    },
    include: {
      updatedBy: { select: { id: true, fullName: true, email: true } }
    }
  });
}

function getSafeRuntimeInfo() {
  return {
    environment: env.nodeEnv,
    apiVersion: 'v1',
    corsAllowedOriginsCount: env.corsOrigins.length,
    adminSessionTtlDays: env.adminSessionTtlDays,
    adminAccessTokenTtlSeconds: env.adminAccessTokenTtlSeconds,
    integrations: {
      emailProviderConfigured: false,
      smsOtpProviderConfigured: false,
      panchangamEngineConfigured: true,
      paymentGatewayConfigured: false
    }
  };
}

adminSettingsRouter.get(
  '/',
  requireAdminAuth,
  requirePermission('settings:view'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const row = await ensurePlatformSettingRow();
      res.status(200).json({
        data: {
          id: row.id,
          key: row.key,
          platformName: row.platformName,
          brandTagline: row.brandTagline,
          supportPhone: row.supportPhone,
          supportEmail: row.supportEmail,
          supportLocation: row.supportLocation,
          defaultTimezone: row.defaultTimezone,
          defaultLanguage: row.defaultLanguage,
          privacyNoticeVersion: row.privacyNoticeVersion,
          guestEnquiriesEnabled: row.guestEnquiriesEnabled,
          enquiryReferencePrefix: row.enquiryReferencePrefix,
          updatedBy: row.updatedBy,
          updatedAt: row.updatedAt,
          safeRuntimeInfo: getSafeRuntimeInfo()
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

adminSettingsRouter.patch(
  '/',
  requireAdminAuth,
  validateBody(updateSettingsSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const body = req.body as z.infer<typeof updateSettingsSchema>;
      const perms = new Set(req.admin?.permissions ?? []);

      const hasOperationalChange =
        body.defaultTimezone !== undefined ||
        body.defaultLanguage !== undefined ||
        body.guestEnquiriesEnabled !== undefined ||
        body.enquiryReferencePrefix !== undefined;

      if (hasOperationalChange && !perms.has('settings:manage')) {
        next(
          new AppError(
            403,
            'INSUFFICIENT_PERMISSIONS',
            'Operational settings require the settings:manage permission'
          )
        );
        return;
      }

      if (!perms.has('settings:edit') && !perms.has('settings:manage')) {
        next(
          new AppError(
            403,
            'INSUFFICIENT_PERMISSIONS',
            'You do not have permission to edit platform settings'
          )
        );
        return;
      }

      const existing = await ensurePlatformSettingRow();

      const updated = await prisma.platformSetting.update({
        where: { id: existing.id },
        data: {
          ...(body.platformName !== undefined ? { platformName: body.platformName } : {}),
          ...(body.brandTagline !== undefined ? { brandTagline: body.brandTagline } : {}),
          ...(body.supportPhone !== undefined ? { supportPhone: body.supportPhone } : {}),
          ...(body.supportEmail !== undefined ? { supportEmail: body.supportEmail } : {}),
          ...(body.supportLocation !== undefined ? { supportLocation: body.supportLocation } : {}),
          ...(body.privacyNoticeVersion !== undefined
            ? { privacyNoticeVersion: body.privacyNoticeVersion }
            : {}),
          ...(body.defaultTimezone !== undefined ? { defaultTimezone: body.defaultTimezone } : {}),
          ...(body.defaultLanguage !== undefined ? { defaultLanguage: body.defaultLanguage } : {}),
          ...(body.guestEnquiriesEnabled !== undefined
            ? { guestEnquiriesEnabled: body.guestEnquiriesEnabled }
            : {}),
          ...(body.enquiryReferencePrefix !== undefined
            ? { enquiryReferencePrefix: body.enquiryReferencePrefix }
            : {}),
          updatedById: req.admin!.id
        },
        include: {
          updatedBy: { select: { id: true, fullName: true, email: true } }
        }
      });

      await writeActivityLog({
        actorId: req.admin!.id,
        actorType: 'ADMIN',
        module: 'settings',
        action: 'update_settings',
        entityType: 'PlatformSetting',
        entityId: updated.id,
        beforeJson: {
          platformName: existing.platformName,
          supportEmail: existing.supportEmail,
          guestEnquiriesEnabled: existing.guestEnquiriesEnabled,
          defaultTimezone: existing.defaultTimezone
        },
        afterJson: {
          platformName: updated.platformName,
          supportEmail: updated.supportEmail,
          guestEnquiriesEnabled: updated.guestEnquiriesEnabled,
          defaultTimezone: updated.defaultTimezone
        },
        req
      });

      res.status(200).json({
        data: {
          id: updated.id,
          key: updated.key,
          platformName: updated.platformName,
          brandTagline: updated.brandTagline,
          supportPhone: updated.supportPhone,
          supportEmail: updated.supportEmail,
          supportLocation: updated.supportLocation,
          defaultTimezone: updated.defaultTimezone,
          defaultLanguage: updated.defaultLanguage,
          privacyNoticeVersion: updated.privacyNoticeVersion,
          guestEnquiriesEnabled: updated.guestEnquiriesEnabled,
          enquiryReferencePrefix: updated.enquiryReferencePrefix,
          updatedBy: updated.updatedBy,
          updatedAt: updated.updatedAt,
          safeRuntimeInfo: getSafeRuntimeInfo()
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

export { adminSettingsRouter };
