import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../src/app';
import { disconnectPrisma } from '../src/config/prisma';
import { hashPassword } from '../src/utils/password';
import { runSeed } from '../prisma/seed';
import { OFFICIAL_11_SERVICES, PERMISSION_SEEDS, SUPER_ADMIN_ROLE_SLUG } from '../prisma/seedData';
import { ADMIN_CSRF_HEADER_NAME, ADMIN_CSRF_HEADER_VALUE } from '../src/middleware/csrf.middleware';
import { assertSafeTestDatabaseUrl } from './helpers/testDbGuard';

assertSafeTestDatabaseUrl(process.env.DATABASE_URL);

const app = createApp();
const prisma = new PrismaClient();

const SUPER_ADMIN_EMAIL = 'superadmin.test@divinebharat.in';
const SUPER_ADMIN_PASS = 'Divine!Super#2026';

const CSRF_HEADERS = {
  [ADMIN_CSRF_HEADER_NAME]: ADMIN_CSRF_HEADER_VALUE
};

async function cleanMutableTables(): Promise<void> {
  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE
      enquiry_follow_ups,
      enquiry_internal_notes,
      astrology_enquiry_details,
      yoga_wellness_enquiry_details,
      enquiry_status_history,
      enquiries,
      customers,
      service_offerings,
      services,
      activity_logs,
      admin_sessions,
      user_roles,
      admin_users,
      rate_limit_buckets
    RESTART IDENTITY CASCADE;
  `);

  // Remove any custom non-system roles created during tests
  await prisma.role.deleteMany({
    where: { isSystemRole: false }
  });
}

async function createTestSuperAdmin(): Promise<{ id: string; email: string }> {
  const superRole = await prisma.role.findUniqueOrThrow({
    where: { slug: SUPER_ADMIN_ROLE_SLUG }
  });

  const passwordHash = await hashPassword(SUPER_ADMIN_PASS);
  const user = await prisma.adminUser.create({
    data: {
      email: SUPER_ADMIN_EMAIL,
      fullName: 'Test Super Admin',
      passwordHash,
      isActive: true
    }
  });

  await prisma.userRole.create({
    data: {
      adminUserId: user.id,
      roleId: superRole.id
    }
  });

  return { id: user.id, email: user.email };
}

async function loginAs(email: string, password: string) {
  const res = await request(app)
    .post('/api/v1/admin/auth/login')
    .set(CSRF_HEADERS)
    .send({ email, password });

  return res;
}

describe('Divine Bharat Step 2 — Auth, Dynamic RBAC, Seed & PostgreSQL Constraints', () => {
  beforeAll(async () => {
    await runSeed(prisma);
  });

  beforeEach(async () => {
    await cleanMutableTables();
    await runSeed(prisma);
  });

  afterAll(async () => {
    await cleanMutableTables();
    await prisma.$disconnect();
    await disconnectPrisma();
  });

  it('seeds all 40 permissions, Super Admin role, and exactly 11 official independent services idempotently', async () => {
    // Re-run seed to confirm idempotency
    const secondRun = await runSeed(prisma);
    expect(secondRun.permissionsCount).toBe(PERMISSION_SEEDS.length);
    expect(secondRun.servicesCount).toBe(11);

    const services = await prisma.service.findMany({ orderBy: { displayOrder: 'asc' } });
    expect(services).toHaveLength(11);
    expect(services.map((s) => s.slug)).toEqual(OFFICIAL_11_SERVICES.map((s) => s.slug));

    // All 11 visible (none HIDDEN), enquiryEnabled = true
    expect(services.every((s) => s.status !== 'HIDDEN' && s.enquiryEnabled)).toBe(true);

    // Astrology and Yoga & Wellness are ACTIVE functional services; Services 3–11 are ENQUIRY_ONLY
    expect(services[0]?.slug).toBe('astrology');
    expect(services[0]?.status).toBe('ACTIVE');
    expect(services[1]?.slug).toBe('yoga-wellness');
    expect(services[1]?.status).toBe('ACTIVE');
    for (let i = 2; i < 11; i += 1) {
      expect(services[i]?.status).toBe('ENQUIRY_ONLY');
    }

    // Super Admin role holds every seeded permission and no default admin user exists
    const superRole = await prisma.role.findUniqueOrThrow({
      where: { slug: SUPER_ADMIN_ROLE_SLUG },
      include: { rolePermissions: true }
    });
    expect(superRole.rolePermissions).toHaveLength(PERMISSION_SEEDS.length);
    expect(await prisma.adminUser.count()).toBe(0);
  });

  it('preserves administrator-managed services, role description, content, settings, and locations when seed is rerun', async () => {
    const originalService = await prisma.service.findUniqueOrThrow({ where: { slug: 'healing' } });
    const originalRole = await prisma.role.findUniqueOrThrow({ where: { slug: SUPER_ADMIN_ROLE_SLUG } });
    const originalContent = await prisma.websiteContent.findUniqueOrThrow({ where: { key: 'default_home' } });
    const originalSetting = await prisma.platformSetting.findUniqueOrThrow({
      where: { key: 'release1_default' }
    });
    const originalLocation = await prisma.panjangamLocation.findUniqueOrThrow({
      where: { code: 'IN-TN-MAA' }
    });

    try {
      // Simulate administrator edits across managed tables
      await prisma.service.update({
        where: { slug: 'healing' },
        data: {
          shortDescription: 'Admin-curated Healing description',
          introContent: 'Admin-curated Healing intro paragraph',
          status: 'COMING_SOON',
          enquiryEnabled: false,
          displayOrder: 99
        }
      });
      await prisma.role.update({
        where: { slug: SUPER_ADMIN_ROLE_SLUG },
        data: { description: 'Custom admin-edited Super Admin role description' }
      });
      await prisma.websiteContent.update({
        where: { key: 'default_home' },
        data: { heroTitle: 'Admin-Edited Production Hero Title' }
      });
      await prisma.platformSetting.update({
        where: { key: 'release1_default' },
        data: { supportEmail: 'care@divinebharat.in' }
      });
      await prisma.panjangamLocation.update({
        where: { code: 'IN-TN-MAA' },
        data: { displayOrder: 42 }
      });

      // Rerun seed — must NOT overwrite any admin-edited record
      await runSeed(prisma);

      const serviceAfter = await prisma.service.findUniqueOrThrow({ where: { slug: 'healing' } });
      expect(serviceAfter.shortDescription).toBe('Admin-curated Healing description');
      expect(serviceAfter.introContent).toBe('Admin-curated Healing intro paragraph');
      expect(serviceAfter.status).toBe('COMING_SOON');
      expect(serviceAfter.enquiryEnabled).toBe(false);
      expect(serviceAfter.displayOrder).toBe(99);

      const roleAfter = await prisma.role.findUniqueOrThrow({ where: { slug: SUPER_ADMIN_ROLE_SLUG } });
      expect(roleAfter.description).toBe('Custom admin-edited Super Admin role description');
      expect(roleAfter.isSystemRole).toBe(true);
      expect(roleAfter.isActive).toBe(true);

      const contentAfter = await prisma.websiteContent.findUniqueOrThrow({ where: { key: 'default_home' } });
      expect(contentAfter.heroTitle).toBe('Admin-Edited Production Hero Title');

      const settingAfter = await prisma.platformSetting.findUniqueOrThrow({
        where: { key: 'release1_default' }
      });
      expect(settingAfter.supportEmail).toBe('care@divinebharat.in');

      const locationAfter = await prisma.panjangamLocation.findUniqueOrThrow({
        where: { code: 'IN-TN-MAA' }
      });
      expect(locationAfter.displayOrder).toBe(42);
    } finally {
      // Restore clean seed defaults for subsequent tests in this suite
      await prisma.service.update({
        where: { slug: 'healing' },
        data: {
          shortDescription: originalService.shortDescription,
          introContent: originalService.introContent,
          status: originalService.status,
          enquiryEnabled: originalService.enquiryEnabled,
          displayOrder: originalService.displayOrder
        }
      });
      await prisma.role.update({
        where: { slug: SUPER_ADMIN_ROLE_SLUG },
        data: { description: originalRole.description }
      });
      await prisma.websiteContent.update({
        where: { key: 'default_home' },
        data: { heroTitle: originalContent.heroTitle }
      });
      await prisma.platformSetting.update({
        where: { key: 'release1_default' },
        data: { supportEmail: originalSetting.supportEmail }
      });
      await prisma.panjangamLocation.update({
        where: { code: 'IN-TN-MAA' },
        data: { displayOrder: originalLocation.displayOrder }
      });
    }
  });

  it('rejects unauthenticated requests to all protected admin endpoints', async () => {
    const endpoints = [
      '/api/v1/admin/auth/me',
      '/api/v1/admin/roles',
      '/api/v1/admin/permissions',
      '/api/v1/admin/users',
      '/api/v1/admin/services',
      '/api/v1/admin/enquiries',
      '/api/v1/admin/activity-logs'
    ];

    for (const url of endpoints) {
      const res = await request(app).get(url);
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('AUTHENTICATION_REQUIRED');
    }
  });

  it('enforces CSRF header, valid/invalid login, session rotation, reuse detection, and logout revocation', async () => {
    await createTestSuperAdmin();

    // Missing CSRF header rejected
    const missingCsrf = await request(app)
      .post('/api/v1/admin/auth/login')
      .send({ email: SUPER_ADMIN_EMAIL, password: SUPER_ADMIN_PASS });
    expect(missingCsrf.status).toBe(403);
    expect(missingCsrf.body.error.code).toBe('CSRF_HEADER_REQUIRED');

    // Invalid credentials rejected safely
    const badLogin = await loginAs(SUPER_ADMIN_EMAIL, 'Wrong!Password#999');
    expect(badLogin.status).toBe(401);
    expect(badLogin.body.error.code).toBe('INVALID_CREDENTIALS');

    // Valid login issues Access JWT + HttpOnly refresh cookie
    const goodLogin = await loginAs(SUPER_ADMIN_EMAIL, SUPER_ADMIN_PASS);
    expect(goodLogin.status).toBe(200);
    expect(goodLogin.body.data.accessToken).toBeTruthy();
    expect(goodLogin.body.data.admin.permissions).toHaveLength(PERMISSION_SEEDS.length);
    expect(goodLogin.body.data.admin.passwordHash).toBeUndefined();

    const cookies1 = goodLogin.headers['set-cookie'];
    expect(Array.isArray(cookies1)).toBe(true);
    const refreshCookie1 = cookies1[0]!;
    expect(refreshCookie1).toContain('HttpOnly');
    expect(refreshCookie1).toContain('Path=/api/v1/admin/auth');

    // /me succeeds with valid Bearer token
    const meRes = await request(app)
      .get('/api/v1/admin/auth/me')
      .set('Authorization', `Bearer ${goodLogin.body.data.accessToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.admin.email).toBe(SUPER_ADMIN_EMAIL);

    // Refresh rotates the HttpOnly cookie
    const refreshRes = await request(app)
      .post('/api/v1/admin/auth/refresh')
      .set(CSRF_HEADERS)
      .set('Cookie', refreshCookie1);
    expect(refreshRes.status).toBe(200);
    const cookies2 = refreshRes.headers['set-cookie'] as unknown as string[];
    const refreshCookie2 = cookies2[0]!;
    expect(refreshCookie2).not.toBe(refreshCookie1);

    // Replaying the old rotated refresh cookie triggers reuse detection & revokes family
    const replayRes = await request(app)
      .post('/api/v1/admin/auth/refresh')
      .set(CSRF_HEADERS)
      .set('Cookie', refreshCookie1);
    expect(replayRes.status).toBe(401);
    expect(replayRes.body.error.code).toBe('SESSION_REUSE_DETECTED');

    // Even the previously rotated newer access token is now rejected because family was revoked
    const revokedMe = await request(app)
      .get('/api/v1/admin/auth/me')
      .set('Authorization', `Bearer ${refreshRes.body.data.accessToken}`);
    expect(revokedMe.status).toBe(401);

    // Fresh login + logout revokes session immediately
    const login2 = await loginAs(SUPER_ADMIN_EMAIL, SUPER_ADMIN_PASS);
    const cookieLogout = (login2.headers['set-cookie'] as unknown as string[])[0]!;
    const logoutRes = await request(app)
      .post('/api/v1/admin/auth/logout')
      .set(CSRF_HEADERS)
      .set('Cookie', cookieLogout);
    expect(logoutRes.status).toBe(200);

    const postLogoutMe = await request(app)
      .get('/api/v1/admin/auth/me')
      .set('Authorization', `Bearer ${login2.body.data.accessToken}`);
    expect(postLogoutMe.status).toBe(401);
  });

  it('enforces dynamic database-backed role permissions (allow & deny + live permission updates)', async () => {
    await createTestSuperAdmin();
    const superLogin = await loginAs(SUPER_ADMIN_EMAIL, SUPER_ADMIN_PASS);
    const superToken = superLogin.body.data.accessToken as string;

    // Super Admin creates a custom role with ONLY service_management:view
    const roleRes = await request(app)
      .post('/api/v1/admin/roles')
      .set('Authorization', `Bearer ${superToken}`)
      .send({
        slug: 'service_viewer',
        name: 'Service Viewer',
        description: 'Can only view services',
        permissionCodes: ['service_management:view']
      });
    expect(roleRes.status).toBe(201);
    const customRoleId = roleRes.body.data.id as string;

    // Super Admin creates a staff user assigned to service_viewer
    const staffEmail = 'viewer.test@divinebharat.in';
    const staffPass = 'Viewer!Strong#2026';
    const userRes = await request(app)
      .post('/api/v1/admin/users')
      .set('Authorization', `Bearer ${superToken}`)
      .send({
        email: staffEmail,
        fullName: 'Service Viewer Staff',
        phoneE164: '+919876543210',
        password: staffPass,
        roleSlugs: ['service_viewer']
      });
    expect(userRes.status).toBe(201);
    expect(userRes.body.data.invitationEmailSent).toBe(false);

    // Staff logs in
    const staffLogin = await loginAs(staffEmail, staffPass);
    expect(staffLogin.status).toBe(200);
    const staffToken = staffLogin.body.data.accessToken as string;

    // Allowed: GET /services
    const allowedServices = await request(app)
      .get('/api/v1/admin/services')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(allowedServices.status).toBe(200);
    expect(allowedServices.body.data).toHaveLength(11);

    // Denied: GET /users, GET /enquiries, POST /roles
    const deniedUsers = await request(app)
      .get('/api/v1/admin/users')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(deniedUsers.status).toBe(403);
    expect(deniedUsers.body.error.code).toBe('INSUFFICIENT_PERMISSIONS');

    const deniedEnquiries = await request(app)
      .get('/api/v1/admin/enquiries')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(deniedEnquiries.status).toBe(403);

    // Super Admin dynamically grants enquiries:view to service_viewer
    const patchRole = await request(app)
      .patch(`/api/v1/admin/roles/${customRoleId}`)
      .set('Authorization', `Bearer ${superToken}`)
      .send({
        permissionCodes: ['service_management:view', 'enquiries:view']
      });
    expect(patchRole.status).toBe(200);

    // Immediately allowed without re-login because permissions are loaded live from DB!
    const nowAllowedEnquiries = await request(app)
      .get('/api/v1/admin/enquiries')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(nowAllowedEnquiries.status).toBe(200);
  });

  it('keeps guest enquiry contact details isolated from verified customers and supports international E.164 phones', async () => {
    await createTestSuperAdmin();
    const superLogin = await loginAs(SUPER_ADMIN_EMAIL, SUPER_ADMIN_PASS);
    const superToken = superLogin.body.data.accessToken as string;

    // Pre-existing verified Customer with the same phone & email
    const existingCustomer = await prisma.customer.create({
      data: {
        fullName: 'Verified Customer',
        primaryPhoneE164: '+14155552671',
        isPhoneVerified: true,
        email: 'devotee@example.com',
        isEmailVerified: true
      }
    });

    // Create a guest enquiry using the same unverified international phone & email
    const createRes = await request(app)
      .post('/api/v1/admin/enquiries')
      .set('Authorization', `Bearer ${superToken}`)
      .send({
        serviceSlug: 'astrology',
        guestFullName: 'Unverified Guest Caller',
        guestPhoneE164: '+14155552671',
        guestEmail: 'devotee@example.com',
        guestCity: 'San Francisco',
        preferredLanguage: 'EN',
        message: 'Interested in Janma Jathagam consultation',
        astrologyDetails: {
          consultationType: 'JANMA_JATHAGAM',
          birthDate: '1992-07-14',
          birthTime: '06:45',
          birthPlace: 'Madurai, Tamil Nadu'
        }
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.isGuestEnquiry).toBe(true);
    expect(createRes.body.data.contactVerificationStatus).toBe('UNVERIFIED');
    expect(createRes.body.data.customerId).toBeNull();
    expect(createRes.body.data.guestContact.phoneE164).toBe('+14155552671');

    // Verify customer table was NOT modified or merged
    expect(await prisma.customer.count()).toBe(1);
    const unchangedCustomer = await prisma.customer.findUniqueOrThrow({
      where: { id: existingCustomer.id }
    });
    expect(unchangedCustomer.fullName).toBe('Verified Customer');
  });

  it('enforces PostgreSQL CHECK constraints for guest/customer isolation, E.164 phones, and service rules', async () => {
    const astrology = await prisma.service.findUniqueOrThrow({ where: { slug: 'astrology' } });
    const customer = await prisma.customer.create({
      data: {
        fullName: 'Constraint Test Customer',
        primaryPhoneE164: '+919876500001',
        isPhoneVerified: true
      }
    });

    // 1. Guest enquiry missing required contact info must fail DB CHECK
    await expect(
      prisma.enquiry.create({
        data: {
          referenceCode: 'DB-CHK-FAIL-001',
          serviceId: astrology.id,
          isGuestEnquiry: true,
          contactVerificationStatus: 'UNVERIFIED',
          guestFullName: null,
          guestPhoneE164: null
        }
      })
    ).rejects.toThrow(/chk_enquiries_guest_customer_isolation/);

    // 2. Guest enquiry simultaneously referencing a customerId must fail DB CHECK
    await expect(
      prisma.enquiry.create({
        data: {
          referenceCode: 'DB-CHK-FAIL-002',
          serviceId: astrology.id,
          customerId: customer.id,
          isGuestEnquiry: true,
          contactVerificationStatus: 'UNVERIFIED',
          guestFullName: 'Bad Hybrid',
          guestPhoneE164: '+919876500001'
        }
      })
    ).rejects.toThrow(/chk_enquiries_guest_customer_isolation/);

    // 3. LINKED_TO_VERIFIED_CUSTOMER without customerId must fail DB CHECK
    await expect(
      prisma.enquiry.create({
        data: {
          referenceCode: 'DB-CHK-FAIL-003',
          serviceId: astrology.id,
          customerId: null,
          isGuestEnquiry: false,
          contactVerificationStatus: 'LINKED_TO_VERIFIED_CUSTOMER'
        }
      })
    ).rejects.toThrow(/chk_enquiries_guest_customer_isolation/);

    // 4. Non-E.164 phone on Customer must fail DB CHECK
    await expect(
      prisma.customer.create({
        data: {
          fullName: 'Invalid Phone',
          primaryPhoneE164: '9876543210'
        }
      })
    ).rejects.toThrow(/chk_customers_phone_e164/);

    // 5. Service ENQUIRY_ONLY with enquiryEnabled = false must fail DB CHECK
    await expect(
      prisma.service.update({
        where: { slug: 'divine-store' },
        data: { status: 'ENQUIRY_ONLY', enquiryEnabled: false }
      })
    ).rejects.toThrow(/chk_services_status_enquiry_consistency/);

    // 6. Service open-redirect external URL must fail DB CHECK
    await expect(
      prisma.service.update({
        where: { slug: 'divine-store' },
        data: { externalPagePath: 'https://evil.example.com/phish' }
      })
    ).rejects.toThrow(/chk_services_external_page_path_safe/);
  });

  it('validates API inputs strictly with Zod and enforces PostgreSQL-backed login rate limiting', async () => {
    await createTestSuperAdmin();
    const superLogin = await loginAs(SUPER_ADMIN_EMAIL, SUPER_ADMIN_PASS);
    const superToken = superLogin.body.data.accessToken as string;

    // Invalid email on login
    const badInput = await loginAs('not-an-email', '123');
    expect(badInput.status).toBe(400);
    expect(badInput.body.error.code).toBe('VALIDATION_ERROR');

    // Invalid E.164 phone on enquiry creation
    const badPhone = await request(app)
      .post('/api/v1/admin/enquiries')
      .set('Authorization', `Bearer ${superToken}`)
      .send({
        serviceSlug: 'astrology',
        guestFullName: 'Test Guest',
        guestPhoneE164: '9876543210'
      });
    expect(badPhone.status).toBe(400);
    expect(badPhone.body.error.code).toBe('VALIDATION_ERROR');

    // Clear rate-limit bucket and test PostgreSQL-backed login throttling (limit = 10 / 15m per IP)
    await prisma.rateLimitBucket.deleteMany();
    let throttledStatus = 0;
    let retryAfterHeader: string | undefined;

    for (let i = 0; i < 12; i += 1) {
      const attempt = await loginAs(`nobody${i}@divinebharat.in`, 'Invalid!Pass#123');
      if (attempt.status === 429) {
        throttledStatus = attempt.status;
        retryAfterHeader = attempt.headers['retry-after'];
        break;
      }
    }

    expect(throttledStatus).toBe(429);
    expect(Number(retryAfterHeader)).toBeGreaterThan(0);
  });
});
