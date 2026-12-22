import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../src/app';
import { disconnectPrisma } from '../src/config/prisma';
import { hashPassword } from '../src/utils/password';
import { OFFICIAL_11_SERVICES, PERMISSION_SEEDS, SUPER_ADMIN_ROLE_SLUG } from '../prisma/seedData';
import { runSeed } from '../prisma/seed';
import { assertSafeTestDatabaseUrl } from './helpers/testDbGuard';

assertSafeTestDatabaseUrl(process.env.DATABASE_URL);

describe('Divine Bharat Step 5 — Complete Admin Portal Management Modules', () => {
  const prisma = new PrismaClient();
  const app = createApp();

  let superAdminId = '';
  let superAdminToken = '';
  let superAdminRoleId = '';

  async function cleanTables(): Promise<void> {
    await prisma.$executeRawUnsafe(`
      TRUNCATE TABLE
        enquiry_follow_ups,
        enquiry_internal_notes,
        enquiry_status_history,
        astrology_enquiry_details,
        yoga_wellness_enquiry_details,
        enquiries,
        customers,
        service_offerings,
        services,
        activity_logs,
        admin_sessions,
        user_roles,
        admin_users,
        website_contents,
        platform_settings,
        rate_limit_buckets
      RESTART IDENTITY CASCADE;
    `);
  }

  async function loginAdmin(email: string, password: string) {
    const res = await request(app)
      .post('/api/v1/admin/auth/login')
      .set('X-Requested-With', 'DivineBharatAdmin')
      .send({ email, password });

    expect(res.status).toBe(200);
    return {
      accessToken: res.body.data.accessToken as string,
      cookies: res.headers['set-cookie'] as unknown as string[]
    };
  }

  beforeAll(async () => {
    await cleanTables();
    // Remove any leftover custom roles from interrupted runs
    await prisma.rolePermission.deleteMany({
      where: { role: { isSystemRole: false } }
    });
    await prisma.role.deleteMany({ where: { isSystemRole: false } });

    const seedRes = await runSeed(prisma);
    superAdminRoleId = seedRes.superAdminRoleId;

    const passwordHash = await hashPassword('Step5Super#2026!');
    const superAdmin = await prisma.adminUser.create({
      data: {
        email: 'step5.super@divinebharat.test',
        passwordHash,
        fullName: 'Step 5 Primary Super Admin',
        isActive: true
      }
    });
    superAdminId = superAdmin.id;
    await prisma.userRole.create({
      data: { adminUserId: superAdmin.id, roleId: superAdminRoleId }
    });

    const login = await loginAdmin('step5.super@divinebharat.test', 'Step5Super#2026!');
    superAdminToken = login.accessToken;
  });

  afterAll(async () => {
    await cleanTables();
    await prisma.rolePermission.deleteMany({
      where: { role: { isSystemRole: false } }
    });
    await prisma.role.deleteMany({ where: { isSystemRole: false } });
    await prisma.$disconnect();
    await disconnectPrisma();
  });

  it('manages admin users, revokes sessions on deactivation, and protects the last active Super Admin', async () => {
    // 1. Create a custom role first so we can assign multiple roles
    const roleRes = await request(app)
      .post('/api/v1/admin/roles')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set('X-Requested-With', 'DivineBharatAdmin')
      .send({
        slug: 'step5_ops_lead',
        name: 'Operations Lead',
        description: 'Handles daily enquiries and settings viewing',
        permissionCodes: ['dashboard:view', 'enquiries:view', 'settings:view']
      });
    expect(roleRes.status).toBe(201);
    const customRoleId = roleRes.body.data.id as string;

    // 2. Create a second admin user (direct creation — email invitation honestly false)
    const createUserRes = await request(app)
      .post('/api/v1/admin/users')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set('X-Requested-With', 'DivineBharatAdmin')
      .send({
        email: 'step5.ops@divinebharat.test',
        fullName: 'Operations Staff',
        phoneE164: '+919840500001',
        password: 'OpsUserPass#2026!',
        roleSlugs: ['step5_ops_lead']
      });

    expect(createUserRes.status).toBe(201);
    expect(createUserRes.body.data.invitationEmailSent).toBe(false);
    expect(createUserRes.body.data.passwordHash).toBeUndefined();
    const opsUserId = createUserRes.body.data.id as string;

    // 3. Safeguard: cannot remove super_admin role from the LAST active Super Admin
    const stripLastSuper = await request(app)
      .patch(`/api/v1/admin/users/${superAdminId}`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set('X-Requested-With', 'DivineBharatAdmin')
      .send({ roleSlugs: ['step5_ops_lead'] });
    expect(stripLastSuper.status).toBe(400);
    expect(stripLastSuper.body.error.code).toBe('LAST_SUPER_ADMIN_PROTECTED');

    // 4. Search & filter admin users
    const searchRes = await request(app)
      .get('/api/v1/admin/users?search=Operations&isActive=true&roleSlug=step5_ops_lead')
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data).toHaveLength(1);
    expect(searchRes.body.data[0].email).toBe('step5.ops@divinebharat.test');

    // 5. Log in as ops user, verify session works, then deactivate -> session immediately revoked!
    const opsLogin = await loginAdmin('step5.ops@divinebharat.test', 'OpsUserPass#2026!');

    const meBefore = await request(app)
      .get('/api/v1/admin/auth/me')
      .set('Authorization', `Bearer ${opsLogin.accessToken}`);
    expect(meBefore.status).toBe(200);

    const deactivateRes = await request(app)
      .patch(`/api/v1/admin/users/${opsUserId}`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set('X-Requested-With', 'DivineBharatAdmin')
      .send({ isActive: false });
    expect(deactivateRes.status).toBe(200);
    expect(deactivateRes.body.data.isActive).toBe(false);
    expect(deactivateRes.body.data.revokedSessionsCount).toBeGreaterThanOrEqual(1);

    const meAfter = await request(app)
      .get('/api/v1/admin/auth/me')
      .set('Authorization', `Bearer ${opsLogin.accessToken}`);
    expect(meAfter.status).toBe(401);

    const refreshAfter = await request(app)
      .post('/api/v1/admin/auth/refresh')
      .set('X-Requested-With', 'DivineBharatAdmin')
      .set('Cookie', opsLogin.cookies);
    expect(refreshAfter.status).toBe(401);

    // 6. Roles listing includes assigned users, system role protection, and custom role deletion guard
    const rolesList = await request(app)
      .get('/api/v1/admin/roles')
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(rolesList.status).toBe(200);
    const opsRole = (rolesList.body.data as Array<{ id: string; users: unknown[] }>).find(
      (r) => r.id === customRoleId
    );
    expect(opsRole?.users).toHaveLength(1);

    // Cannot delete role while still assigned
    const deleteInUse = await request(app)
      .delete(`/api/v1/admin/roles/${customRoleId}`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set('X-Requested-With', 'DivineBharatAdmin');
    expect(deleteInUse.status).toBe(409);
    expect(deleteInUse.body.error.code).toBe('ROLE_IN_USE');

    // Cannot delete or deactivate Super Admin system role
    const deleteSystem = await request(app)
      .delete(`/api/v1/admin/roles/${superAdminRoleId}`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set('X-Requested-With', 'DivineBharatAdmin');
    expect(deleteSystem.status).toBe(400);
    expect(deleteSystem.body.error.code).toBe('SYSTEM_ROLE_PROTECTED');

    // Re-activate ops user and test live permission enforcement on Settings
    await request(app)
      .patch(`/api/v1/admin/users/${opsUserId}`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set('X-Requested-With', 'DivineBharatAdmin')
      .send({ isActive: true });

    const opsRelogin = await loginAdmin('step5.ops@divinebharat.test', 'OpsUserPass#2026!');

    // Has settings:view -> GET 200, PATCH 403
    const settingsRead = await request(app)
      .get('/api/v1/admin/settings')
      .set('Authorization', `Bearer ${opsRelogin.accessToken}`);
    expect(settingsRead.status).toBe(200);
    expect(settingsRead.body.data.safeRuntimeInfo.integrations.emailProviderConfigured).toBe(false);
    // Must never expose secrets
    const serializedSettings = JSON.stringify(settingsRead.body);
    expect(serializedSettings).not.toContain('DATABASE_URL');
    expect(serializedSettings).not.toContain('ADMIN_JWT_ACCESS_SECRET');

    const settingsEditDenied = await request(app)
      .patch('/api/v1/admin/settings')
      .set('Authorization', `Bearer ${opsRelogin.accessToken}`)
      .set('X-Requested-With', 'DivineBharatAdmin')
      .send({ platformName: 'Unauthorized Update' });
    expect(settingsEditDenied.status).toBe(403);

    // Grant settings:edit live -> branding edit succeeds, operational change still 403
    await request(app)
      .patch(`/api/v1/admin/roles/${customRoleId}`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set('X-Requested-With', 'DivineBharatAdmin')
      .send({
        permissionCodes: ['dashboard:view', 'enquiries:view', 'settings:view', 'settings:edit']
      });

    const brandingEditOk = await request(app)
      .patch('/api/v1/admin/settings')
      .set('Authorization', `Bearer ${opsRelogin.accessToken}`)
      .set('X-Requested-With', 'DivineBharatAdmin')
      .send({ brandTagline: 'Sanatana · Wellness · Sacred Heritage' });
    expect(brandingEditOk.status).toBe(200);
    expect(brandingEditOk.body.data.brandTagline).toBe('Sanatana · Wellness · Sacred Heritage');

    const operationalDenied = await request(app)
      .patch('/api/v1/admin/settings')
      .set('Authorization', `Bearer ${opsRelogin.accessToken}`)
      .set('X-Requested-With', 'DivineBharatAdmin')
      .send({ guestEnquiriesEnabled: false });
    expect(operationalDenied.status).toBe(403);

    // Permissions endpoint returns all 40 permissions grouped by module
    const permsRes = await request(app)
      .get('/api/v1/admin/permissions')
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(permsRes.status).toBe(200);
    expect(permsRes.body.data).toHaveLength(PERMISSION_SEEDS.length);
    expect(Object.keys(permsRes.body.meta.groupedByModule).length).toBeGreaterThanOrEqual(10);
  });

  it('filters activity logs, redacts confidential fields, enforces immutability, and isolates verified customers', async () => {
    // 1. Insert a synthetic log containing sensitive keys to verify API redaction layer
    await prisma.activityLog.create({
      data: {
        actorId: superAdminId,
        actorType: 'ADMIN',
        module: 'enquiries',
        action: 'synthetic_redaction_check',
        entityType: 'Enquiry',
        entityId: 'test-entity-001',
        afterJson: {
          safeField: 'visible-ok',
          passwordHash: 'argon2-secret-value',
          accessToken: 'jwt-secret-value',
          birthDate: '1990-05-12',
          birthPlace: 'Madurai'
        }
      }
    });

    const logRes = await request(app)
      .get('/api/v1/admin/activity-logs?module=enquiries&action=synthetic_redaction_check')
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(logRes.status).toBe(200);
    expect(logRes.body.data).toHaveLength(1);
    expect(logRes.body.data[0].afterJson).toEqual({
      safeField: 'visible-ok',
      passwordHash: '[REDACTED]',
      accessToken: '[REDACTED]',
      birthDate: '[REDACTED]',
      birthPlace: '[REDACTED]'
    });

    // Immutability check: no delete/patch endpoints exist on activity-logs
    const delLog = await request(app)
      .delete(`/api/v1/admin/activity-logs/${logRes.body.data[0].id}`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set('X-Requested-With', 'DivineBharatAdmin');
    expect(delLog.status).toBe(404);

    // 2. Verified Customer Isolation
    // Create an unverified guest enquiry via public API
    const guestEnq = await request(app)
      .post('/api/v1/public/enquiries')
      .send({
        serviceSlug: 'healing',
        guestFullName: 'Unverified Guest Visitor',
        guestPhoneE164: '+919840600001',
        message: 'Testing guest isolation from verified customers directory'
      });
    expect(guestEnq.status).toBe(201);

    // Create an unverified customer row (must NOT appear in verified customers list)
    const unverifiedCust = await prisma.customer.create({
      data: {
        fullName: 'Unverified Phone Customer',
        primaryPhoneE164: '+919840600002',
        isPhoneVerified: false
      }
    });

    // Create a verified customer row with a linked enquiry
    const verifiedCust = await prisma.customer.create({
      data: {
        fullName: 'Verified Devotee Ananya',
        primaryPhoneE164: '+919840600003',
        isPhoneVerified: true,
        email: 'ananya.verified@example.com',
        city: 'Chennai',
        privacyNoticeVersion: 'v1.0',
        consentAcceptedAt: new Date()
      }
    });

    const yogaService = await prisma.service.findUniqueOrThrow({
      where: { slug: 'yoga-wellness' }
    });
    const linkedEnq = await prisma.enquiry.create({
      data: {
        referenceCode: 'DB-YOG-2026-VER001',
        serviceId: yogaService.id,
        customerId: verifiedCust.id,
        isGuestEnquiry: false,
        contactVerificationStatus: 'VERIFIED_AT_SUBMISSION',
        source: 'WEBSITE',
        status: 'COMPLETED',
        message: 'Completed Hatha Yoga onboarding',
        statusHistory: {
          create: [
            { fromStatus: null, toStatus: 'NEW', reason: 'Submitted' },
            { fromStatus: 'NEW', toStatus: 'COMPLETED', changedById: superAdminId, reason: 'Done' }
          ]
        }
      }
    });

    const customersRes = await request(app)
      .get('/api/v1/admin/customers?search=Ananya')
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(customersRes.status).toBe(200);
    expect(customersRes.body.meta.total).toBe(1);
    expect(customersRes.body.meta.isolatedGuestEnquiriesCount).toBe(1);
    expect(customersRes.body.data[0].id).toBe(verifiedCust.id);

    // Unverified customer detail returns 404
    const unverifiedDetail = await request(app)
      .get(`/api/v1/admin/customers/${unverifiedCust.id}`)
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(unverifiedDetail.status).toBe(404);

    // Verified customer detail includes related enquiry + status history
    const verifiedDetail = await request(app)
      .get(`/api/v1/admin/customers/${verifiedCust.id}`)
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(verifiedDetail.status).toBe(200);
    expect(verifiedDetail.body.data.enquiries).toHaveLength(1);
    expect(verifiedDetail.body.data.enquiries[0].referenceCode).toBe(linkedEnq.referenceCode);
    expect(verifiedDetail.body.data.enquiries[0].statusHistory).toHaveLength(2);
  });

  it('persists website content, controls public visibility, and serves accurate real-DB dashboard metrics', async () => {
    // 1. Website Management persistence & safety validation
    const getWeb = await request(app)
      .get('/api/v1/admin/website-content')
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(getWeb.status).toBe(200);
    expect(getWeb.body.data.publicSync.staticHtmlBindingStatus).toBe('CONNECTED');

    // Reject javascript: heroImageUrl
    const badImage = await request(app)
      .patch('/api/v1/admin/website-content')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set('X-Requested-With', 'DivineBharatAdmin')
      .send({ heroImageUrl: 'javascript:alert(1)' });
    expect(badImage.status).toBe(400);

    // Save valid website updates
    const patchWeb = await request(app)
      .patch('/api/v1/admin/website-content')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set('X-Requested-With', 'DivineBharatAdmin')
      .send({
        heroTitle: 'Divine Bharat — Sacred Guidance & Heritage',
        tagline: 'Vedic · Wellness · Heritage',
        publicEmail: 'care@divinebharat.in',
        socialLinks: {
          instagram: 'https://instagram.com/divinebharat',
          youtube: '',
          facebook: '',
          whatsapp: ''
        },
        visibility: {
          showHeroSection: true,
          showIntroSection: true,
          showAboutSection: true,
          showFooterContact: true,
          showSocialLinks: false
        }
      });
    expect(patchWeb.status).toBe(200);
    expect(patchWeb.body.data.heroTitle).toBe('Divine Bharat — Sacred Guidance & Heritage');

    // Public read endpoint reflects saved published content
    const publicWeb = await request(app).get('/api/v1/public/website-content');
    expect(publicWeb.status).toBe(200);
    expect(publicWeb.body.data.heroTitle).toBe('Divine Bharat — Sacred Guidance & Heritage');
    expect(publicWeb.body.data.visibility.showSocialLinks).toBe(false);

    // Unpublish -> public endpoint returns 404
    const unpub = await request(app)
      .patch('/api/v1/admin/website-content/publish')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set('X-Requested-With', 'DivineBharatAdmin')
      .send({ isPublished: false });
    expect(unpub.status).toBe(200);
    expect(unpub.body.data.isPublished).toBe(false);

    const publicWebHidden = await request(app).get('/api/v1/public/website-content');
    expect(publicWebHidden.status).toBe(404);

    // 2. Dashboard statistics match actual PostgreSQL records
    // Create 1 ASSIGNED enquiry with 1 overdue follow-up and 1 upcoming follow-up
    const astroService = await prisma.service.findUniqueOrThrow({ where: { slug: 'astrology' } });
    const assignedEnq = await prisma.enquiry.create({
      data: {
        referenceCode: 'DB-AST-2026-DSH001',
        serviceId: astroService.id,
        isGuestEnquiry: true,
        guestFullName: 'Dashboard Metrics Devotee',
        guestPhoneE164: '+919840700001',
        status: 'ASSIGNED',
        assignedToId: superAdminId,
        followUps: {
          create: [
            {
              authorId: superAdminId,
              channel: 'CALL',
              outcome: 'NO_ANSWER',
              notes: 'Overdue follow-up check',
              nextFollowUpAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
              isCompleted: false
            },
            {
              authorId: superAdminId,
              channel: 'WHATSAPP',
              outcome: 'CALLBACK_REQUESTED',
              notes: 'Upcoming follow-up check',
              nextFollowUpAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
              isCompleted: false
            }
          ]
        }
      }
    });
    expect(assignedEnq.id).toBeTruthy();

    const dashRes = await request(app)
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(dashRes.status).toBe(200);

    // Total enquiries created in this suite: 1 NEW (healing) + 1 COMPLETED (yoga) + 1 ASSIGNED (astrology) = 3
    expect(dashRes.body.data.enquiries.total).toBe(3);
    expect(dashRes.body.data.enquiries.new).toBe(1);
    expect(dashRes.body.data.enquiries.assigned).toBe(1);
    expect(dashRes.body.data.enquiries.completed).toBe(1);
    expect(dashRes.body.data.followUps.overdue).toBe(1);
    expect(dashRes.body.data.followUps.upcoming).toBe(1);
    expect(dashRes.body.data.breakdownByService).toHaveLength(OFFICIAL_11_SERVICES.length);
    expect(dashRes.body.data.summary.verifiedCustomersCount).toBe(1);
    expect(dashRes.body.data.summary.activeAdminUsersCount).toBe(2);
    expect(dashRes.body.data.recentActivity.length).toBeGreaterThan(0);
  });
});
