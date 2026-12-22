import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../src/app';
import { disconnectPrisma } from '../src/config/prisma';
import { hashPassword } from '../src/utils/password';
import { OFFICIAL_11_SERVICES, SUPER_ADMIN_ROLE_SLUG } from '../prisma/seedData';
import { runSeed } from '../prisma/seed';
import { assertSafeTestDatabaseUrl } from './helpers/testDbGuard';

assertSafeTestDatabaseUrl(process.env.DATABASE_URL);

describe('Divine Bharat Step 4 — Public Services API, Public Enquiries & Admin Integration', () => {
  const prisma = new PrismaClient();
  const app = createApp();

  let superAdminToken = '';
  let restrictedAdminToken = '';
  let restrictedAdminId = '';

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
        rate_limit_buckets
      RESTART IDENTITY CASCADE;
    `);
  }

  async function loginAdmin(email: string, password: string): Promise<string> {
    const res = await request(app)
      .post('/api/v1/admin/auth/login')
      .set('X-Requested-With', 'DivineBharatAdmin')
      .send({ email, password });

    expect(res.status).toBe(200);
    return res.body.data.accessToken as string;
  }

  beforeAll(async () => {
    await cleanTables();
    await runSeed(prisma);

    // Ensure all 11 official services start in their default launch configuration
    for (const svc of OFFICIAL_11_SERVICES) {
      await prisma.service.update({
        where: { slug: svc.slug },
        data: {
          status: svc.status,
          enquiryEnabled: svc.enquiryEnabled,
          displayOrder: svc.displayOrder
        }
      });
    }

    const superRole = await prisma.role.findUniqueOrThrow({
      where: { slug: SUPER_ADMIN_ROLE_SLUG }
    });

    const passwordHash = await hashPassword('Step4SuperAdmin#2026!');
    const superAdmin = await prisma.adminUser.create({
      data: {
        email: 'step4.super@divinebharat.test',
        passwordHash,
        fullName: 'Step 4 Super Admin',
        isActive: true
      }
    });
    await prisma.userRole.create({
      data: { adminUserId: superAdmin.id, roleId: superRole.id }
    });

    // Restricted coordinator role: can view/edit/assign enquiries & follow-ups, but NOT enquiries:view_astrology
    const coordRole = await prisma.role.upsert({
      where: { slug: 'step4-enquiry-coordinator' },
      update: { name: 'Step 4 Enquiry Coordinator', isActive: true },
      create: {
        slug: 'step4-enquiry-coordinator',
        name: 'Step 4 Enquiry Coordinator',
        description: 'Handles enquiries without access to Astrology birth PII'
      }
    });

    const allowedCodes = [
      'enquiries:view',
      'enquiries:edit',
      'enquiries:manage',
      'follow_ups:view',
      'follow_ups:create',
      'follow_ups:edit'
    ];
    const perms = await prisma.permission.findMany({
      where: { code: { in: allowedCodes } }
    });
    await prisma.rolePermission.deleteMany({ where: { roleId: coordRole.id } });
    await prisma.rolePermission.createMany({
      data: perms.map((p) => ({ roleId: coordRole.id, permissionId: p.id }))
    });

    const coordUser = await prisma.adminUser.create({
      data: {
        email: 'step4.coord@divinebharat.test',
        passwordHash,
        fullName: 'Step 4 Coordinator',
        isActive: true
      }
    });
    restrictedAdminId = coordUser.id;
    await prisma.userRole.create({
      data: { adminUserId: coordUser.id, roleId: coordRole.id }
    });

    superAdminToken = await loginAdmin('step4.super@divinebharat.test', 'Step4SuperAdmin#2026!');
    restrictedAdminToken = await loginAdmin('step4.coord@divinebharat.test', 'Step4SuperAdmin#2026!');
  });

  afterAll(async () => {
    await cleanTables();
    await prisma.rolePermission.deleteMany({
      where: { role: { slug: 'step4-enquiry-coordinator' } }
    });
    await prisma.role.deleteMany({ where: { slug: 'step4-enquiry-coordinator' } });
    await prisma.$disconnect();
    await disconnectPrisma();
  });

  it('serves all 11 official services publicly in displayOrder without admin fields or hidden services', async () => {
    // Public GET requires NO authentication
    const listRes = await request(app).get('/api/v1/public/services');
    expect(listRes.status).toBe(200);
    expect(listRes.body.meta.total).toBe(11);
    expect(listRes.body.data).toHaveLength(11);

    const services = listRes.body.data as Array<Record<string, unknown>>;
    expect(services.map((s) => s.slug)).toEqual(OFFICIAL_11_SERVICES.map((s) => s.slug));

    // Astrology and Yoga & Wellness are independently identifiable as Release 1 functional services
    expect(services[0]).toMatchObject({
      slug: 'astrology',
      status: 'ACTIVE',
      isFunctionalRelease1: true,
      enquirySchemaType: 'ASTROLOGY',
      enquiryEnabled: true
    });
    expect(services[1]).toMatchObject({
      slug: 'yoga-wellness',
      status: 'ACTIVE',
      isFunctionalRelease1: true,
      enquirySchemaType: 'YOGA_WELLNESS',
      enquiryEnabled: true
    });

    // Services 3–11 remain ENQUIRY_ONLY
    for (let i = 2; i < 11; i += 1) {
      expect(services[i]).toMatchObject({
        status: 'ENQUIRY_ONLY',
        isFunctionalRelease1: false,
        enquirySchemaType: 'STANDARD',
        enquiryEnabled: true
      });
    }

    // Internal admin fields must never be exposed publicly
    for (const svc of services) {
      expect(svc.id).toBeUndefined();
      expect(svc.createdAt).toBeUndefined();
      expect(svc.updatedAt).toBeUndefined();
      expect(svc.metadataJson).toBeUndefined();
      expect(svc.enquiries).toBeUndefined();
      expect(typeof svc.shortDescription).toBe('string');
      expect(typeof svc.introContent).toBe('string');
    }

    // Single-service public detail endpoint works without auth
    const singleRes = await request(app).get('/api/v1/public/services/astrology');
    expect(singleRes.status).toBe(200);
    expect(singleRes.body.data.slug).toBe('astrology');
    expect(singleRes.body.data.id).toBeUndefined();

    // Admin hides Divine FM -> omitted from public list, 404 on detail, 404 on public enquiry submit
    const divineFmRow = await prisma.service.findUniqueOrThrow({ where: { slug: 'divine-fm' } });
    const hideRes = await request(app)
      .patch(`/api/v1/admin/services/${divineFmRow.id}`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set('X-Requested-With', 'DivineBharatAdmin')
      .send({ status: 'HIDDEN', enquiryEnabled: false });
    expect(hideRes.status).toBe(200);

    const afterHideList = await request(app).get('/api/v1/public/services');
    expect(afterHideList.status).toBe(200);
    expect(afterHideList.body.data).toHaveLength(10);
    expect(
      (afterHideList.body.data as Array<{ slug: string }>).some((s) => s.slug === 'divine-fm')
    ).toBe(false);

    const hiddenDetail = await request(app).get('/api/v1/public/services/divine-fm');
    expect(hiddenDetail.status).toBe(404);
    expect(hiddenDetail.body.error.code).toBe('SERVICE_NOT_FOUND');

    const hiddenEnquiry = await request(app)
      .post('/api/v1/public/enquiries')
      .send({
        serviceSlug: 'divine-fm',
        guestFullName: 'Hidden Test Devotee',
        guestPhoneE164: '+919840100001',
        message: 'Testing hidden service rejection'
      });
    expect(hiddenEnquiry.status).toBe(404);
    expect(hiddenEnquiry.body.error.code).toBe('SERVICE_NOT_FOUND');

    // Also test COMING_SOON with enquiryEnabled = false -> 400 SERVICE_ENQUIRY_DISABLED
    const disableRes = await request(app)
      .patch(`/api/v1/admin/services/${divineFmRow.id}`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set('X-Requested-With', 'DivineBharatAdmin')
      .send({ status: 'COMING_SOON', enquiryEnabled: false });
    expect(disableRes.status).toBe(200);

    const disabledEnquiry = await request(app)
      .post('/api/v1/public/enquiries')
      .send({
        serviceSlug: 'divine-fm',
        guestFullName: 'Disabled Test Devotee',
        guestPhoneE164: '+919840100002',
        message: 'Testing disabled enquiry rejection'
      });
    expect(disabledEnquiry.status).toBe(400);
    expect(disabledEnquiry.body.error.code).toBe('SERVICE_ENQUIRY_DISABLED');

    // Restore Divine FM to ENQUIRY_ONLY for subsequent all-11 submission tests
    const restoreRes = await request(app)
      .patch(`/api/v1/admin/services/${divineFmRow.id}`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set('X-Requested-With', 'DivineBharatAdmin')
      .send({ status: 'ENQUIRY_ONLY', enquiryEnabled: true });
    expect(restoreRes.status).toBe(200);
  });

  it('accepts public enquiries for all 11 official services and exposes them accurately to Admin with RBAC & guest isolation', async () => {
    await prisma.rateLimitBucket.deleteMany({});

    const submittedRefs: Record<string, string> = {};

    // 1. Astrology (with optional birthTime omitted and international UK phone)
    const astroRes = await request(app)
      .post('/api/v1/public/enquiries')
      .set('Idempotency-Key', 'step4-key-astrology-001')
      .send({
        serviceSlug: 'astrology',
        guestFullName: 'Meenakshi Sundaram',
        guestPhoneE164: '+447700900123',
        guestEmail: 'meenakshi@example.com',
        preferredLanguage: 'TA',
        message: 'Career & family muhurtham consultation',
        astrologyDetails: {
          consultationType: 'Janma Jathagam & Horoscope',
          birthDate: '1991-06-14',
          birthPlace: 'Madurai, Tamil Nadu',
          requestDescription: 'Career & family muhurtham consultation'
        }
      });

    expect(astroRes.status).toBe(201);
    expect(astroRes.body.data.referenceCode).toMatch(/^DB-AST-/);
    expect(astroRes.body.data.serviceSlug).toBe('astrology');
    expect(astroRes.body.data.duplicate).toBe(false);
    // Must NEVER echo sensitive birth details in public response
    expect(astroRes.body.data.astrologyDetails).toBeUndefined();
    expect(astroRes.body.data.birthDate).toBeUndefined();
    expect(astroRes.body.data.birthPlace).toBeUndefined();
    submittedRefs['astrology'] = astroRes.body.data.referenceCode as string;

    // 2. Yoga & Wellness (with international US phone, no medical fields)
    const yogaRes = await request(app)
      .post('/api/v1/public/enquiries')
      .set('Idempotency-Key', 'step4-key-yoga-001')
      .send({
        serviceSlug: 'yoga-wellness',
        guestFullName: 'Arvind Subramanian',
        guestPhoneE164: '+14155552671',
        guestEmail: 'arvind@example.com',
        preferredLanguage: 'EN',
        yogaWellnessDetails: {
          requestedProgram: 'Classical Hatha Yoga',
          preferredSchedule: 'Weekday Mornings (6:00 AM - 7:00 AM IST)',
          enquiryDescription: 'Looking for guided online morning sessions'
        }
      });

    expect(yogaRes.status).toBe(201);
    expect(yogaRes.body.data.referenceCode).toMatch(/^DB-YOG-/);
    submittedRefs['yoga-wellness'] = yogaRes.body.data.referenceCode as string;

    // 3–11. All remaining 9 official services
    const otherNineSlugs = OFFICIAL_11_SERVICES.slice(2).map((s) => s.slug);
    expect(otherNineSlugs).toHaveLength(9);

    for (let idx = 0; idx < otherNineSlugs.length; idx += 1) {
      const slug = otherNineSlugs[idx]!;
      const res = await request(app)
        .post('/api/v1/public/enquiries')
        .set('Idempotency-Key', `step4-key-svc-${idx + 3}-001`)
        .send({
          serviceSlug: slug,
          guestFullName: `Devotee Service ${idx + 3}`,
          guestPhoneE164: `+9198402000${String(idx + 10)}`,
          guestEmail: idx % 2 === 0 ? `devotee${idx + 3}@example.com` : '',
          preferredLanguage: 'EN',
          message: `Public enquiry for ${slug} availability and schedule.`
        });

      expect(res.status, `Expected 201 for service ${slug}`).toBe(201);
      expect(res.body.data.serviceSlug).toBe(slug);
      expect(res.body.data.referenceCode).toMatch(/^DB-/);
      submittedRefs[slug] = res.body.data.referenceCode as string;
    }

    expect(Object.keys(submittedRefs)).toHaveLength(11);

    // Guest contact isolation: ZERO verified Customer records should have been auto-created
    expect(await prisma.customer.count()).toBe(0);

    // Admin list shows all 11 publicly submitted enquiries
    const adminList = await request(app)
      .get('/api/v1/admin/enquiries?limit=50')
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(adminList.status).toBe(200);
    expect(adminList.body.meta.total).toBe(11);

    const allAdminRows = adminList.body.data as Array<{
      id: string;
      referenceCode: string;
      source: string;
      isGuestEnquiry: boolean;
      contactVerificationStatus: string;
      customer: unknown;
      service: { slug: string };
    }>;

    for (const slug of OFFICIAL_11_SERVICES.map((s) => s.slug)) {
      const found = allAdminRows.find((r) => r.referenceCode === submittedRefs[slug]);
      expect(found, `Missing admin enquiry for ${slug}`).toBeDefined();
      expect(found?.service.slug).toBe(slug);
      expect(found?.source).toBe('WEBSITE');
      expect(found?.isGuestEnquiry).toBe(true);
      expect(found?.contactVerificationStatus).toBe('UNVERIFIED');
      expect(found?.customer).toBeNull();
    }

    // Verify Astrology birth-detail permission separation in Admin
    const astroAdminRow = allAdminRows.find((r) => r.referenceCode === submittedRefs['astrology'])!;

    const restrictedDetail = await request(app)
      .get(`/api/v1/admin/enquiries/${astroAdminRow.id}`)
      .set('Authorization', `Bearer ${restrictedAdminToken}`);
    expect(restrictedDetail.status).toBe(200);
    expect(restrictedDetail.body.data.astrologyDetails).toBeNull();
    expect(restrictedDetail.body.data.astrologyDetailsRestricted).toBe(true);

    const superDetail = await request(app)
      .get(`/api/v1/admin/enquiries/${astroAdminRow.id}`)
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(superDetail.status).toBe(200);
    expect(superDetail.body.data.astrologyDetailsRestricted).toBe(false);
    expect(superDetail.body.data.astrologyDetails).toMatchObject({
      consultationType: 'Janma Jathagam & Horoscope',
      birthDate: '1991-06-14',
      birthTime: null,
      birthPlace: 'Madurai, Tamil Nadu'
    });

    // Verify Yoga & Wellness details in Admin
    const yogaAdminRow = allAdminRows.find(
      (r) => r.referenceCode === submittedRefs['yoga-wellness']
    )!;
    const yogaDetail = await request(app)
      .get(`/api/v1/admin/enquiries/${yogaAdminRow.id}`)
      .set('Authorization', `Bearer ${restrictedAdminToken}`);
    expect(yogaDetail.status).toBe(200);
    expect(yogaDetail.body.data.yogaWellnessDetails).toMatchObject({
      requestedProgram: 'Classical Hatha Yoga',
      preferredSchedule: 'Weekday Mornings (6:00 AM - 7:00 AM IST)'
    });

    // Verify Admin assignment + follow-up workflows work seamlessly on publicly submitted enquiries
    const assignRes = await request(app)
      .patch(`/api/v1/admin/enquiries/${yogaAdminRow.id}/assign`)
      .set('Authorization', `Bearer ${restrictedAdminToken}`)
      .set('X-Requested-With', 'DivineBharatAdmin')
      .send({ assignedToId: restrictedAdminId });
    expect(assignRes.status).toBe(200);
    expect(assignRes.body.data.status).toBe('ASSIGNED');

    const followUpRes = await request(app)
      .post(`/api/v1/admin/enquiries/${yogaAdminRow.id}/follow-ups`)
      .set('Authorization', `Bearer ${restrictedAdminToken}`)
      .set('X-Requested-With', 'DivineBharatAdmin')
      .send({
        channel: 'WHATSAPP',
        outcome: 'CONNECTED',
        notes: 'Confirmed trial class timing with devotee.',
        nextFollowUpAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
      });
    expect(followUpRes.status).toBe(201);
  });

  it('enforces validation, mass-assignment prevention, payload size ceiling, CORS, deduplication, and rate limiting', async () => {
    await prisma.rateLimitBucket.deleteMany({});

    // 1. Invalid phone number
    const badPhoneRes = await request(app)
      .post('/api/v1/public/enquiries')
      .send({
        serviceSlug: 'healing',
        guestFullName: 'Invalid Phone Devotee',
        guestPhoneE164: '9876543210',
        message: 'Need sound healing details'
      });
    expect(badPhoneRes.status).toBe(400);
    expect(badPhoneRes.body.error.code).toBe('VALIDATION_ERROR');

    // 2. Missing required structured fields for Astrology & Yoga
    const missingAstroRes = await request(app)
      .post('/api/v1/public/enquiries')
      .send({
        serviceSlug: 'astrology',
        guestFullName: 'Missing Birth Info',
        guestPhoneE164: '+919840300001',
        message: 'Horoscope please'
      });
    expect(missingAstroRes.status).toBe(400);
    expect(missingAstroRes.body.error.code).toBe('VALIDATION_ERROR');

    const futureDobRes = await request(app)
      .post('/api/v1/public/enquiries')
      .send({
        serviceSlug: 'astrology',
        guestFullName: 'Future Birth Date',
        guestPhoneE164: '+919840300002',
        astrologyDetails: {
          birthDate: '2099-01-01',
          birthPlace: 'Chennai'
        }
      });
    expect(futureDobRes.status).toBe(400);

    const missingYogaRes = await request(app)
      .post('/api/v1/public/enquiries')
      .send({
        serviceSlug: 'yoga-wellness',
        guestFullName: 'Missing Yoga Details',
        guestPhoneE164: '+919840300003',
        message: 'Interested in yoga'
      });
    expect(missingYogaRes.status).toBe(400);

    // 3. Reject unexpected health/medical or internal mass-assignment fields (.strict())
    const massAssignRes = await request(app)
      .post('/api/v1/public/enquiries')
      .send({
        serviceSlug: 'yoga-wellness',
        guestFullName: 'Mass Assign Attempt',
        guestPhoneE164: '+919840300004',
        status: 'COMPLETED',
        isGuestEnquiry: false,
        yogaWellnessDetails: {
          requestedProgram: 'Pranayama',
          preferredSchedule: 'Mornings'
        }
      });
    expect(massAssignRes.status).toBe(400);
    expect(massAssignRes.body.error.code).toBe('VALIDATION_ERROR');

    const medicalFieldRes = await request(app)
      .post('/api/v1/public/enquiries')
      .send({
        serviceSlug: 'yoga-wellness',
        guestFullName: 'Medical Field Reject',
        guestPhoneE164: '+919840300005',
        yogaWellnessDetails: {
          requestedProgram: 'Pranayama',
          preferredSchedule: 'Mornings',
          medicalHistory: 'Should never be accepted'
        }
      });
    expect(medicalFieldRes.status).toBe(400);

    // 4. Oversized payload (> 16 KB) -> 413 PAYLOAD_TOO_LARGE
    const oversizedRes = await request(app)
      .post('/api/v1/public/enquiries')
      .send({
        serviceSlug: 'healing',
        guestFullName: 'Oversized Payload Test',
        guestPhoneE164: '+919840300006',
        message: 'A'.repeat(18 * 1024)
      });
    expect(oversizedRes.status).toBe(413);
    expect(oversizedRes.body.error.code).toBe('PAYLOAD_TOO_LARGE');

    // 5. CORS allowlist enforcement
    const allowedOriginRes = await request(app)
      .get('/api/v1/public/services')
      .set('Origin', 'http://localhost:3000');
    expect(allowedOriginRes.status).toBe(200);
    expect(allowedOriginRes.headers['access-control-allow-origin']).toBe('http://localhost:3000');

    const deniedOriginRes = await request(app)
      .get('/api/v1/public/services')
      .set('Origin', 'https://untrusted.example.com');
    expect(deniedOriginRes.status).toBe(403);
    expect(deniedOriginRes.body.error.code).toBe('CORS_ORIGIN_DENIED');

    // 6. Duplicate submission prevention via Idempotency-Key
    const firstSubmit = await request(app)
      .post('/api/v1/public/enquiries')
      .set('Idempotency-Key', 'step4-dedupe-key-999')
      .send({
        serviceSlug: 'siddha-ayurveda',
        guestFullName: 'Dedupe Devotee',
        guestPhoneE164: '+919840300010',
        message: 'Interested in traditional Siddha lifestyle consultation.'
      });
    expect(firstSubmit.status).toBe(201);
    const refCode = firstSubmit.body.data.referenceCode as string;

    const retrySubmit = await request(app)
      .post('/api/v1/public/enquiries')
      .set('Idempotency-Key', 'step4-dedupe-key-999')
      .send({
        serviceSlug: 'siddha-ayurveda',
        guestFullName: 'Dedupe Devotee',
        guestPhoneE164: '+919840300010',
        message: 'Interested in traditional Siddha lifestyle consultation.'
      });
    expect(retrySubmit.status).toBe(200);
    expect(retrySubmit.body.data.duplicate).toBe(true);
    expect(retrySubmit.body.data.referenceCode).toBe(refCode);

    // Reusing the same Idempotency-Key with a different service returns 409 conflict
    const conflictKeySubmit = await request(app)
      .post('/api/v1/public/enquiries')
      .set('Idempotency-Key', 'step4-dedupe-key-999')
      .send({
        serviceSlug: 'healing',
        guestFullName: 'Dedupe Devotee',
        guestPhoneE164: '+919840300010',
        message: 'Different service with reused key'
      });
    expect(conflictKeySubmit.status).toBe(409);
    expect(conflictKeySubmit.body.error.code).toBe('IDEMPOTENCY_KEY_CONFLICT');

    // Short-window accidental duplicate without Idempotency-Key returns 409 DUPLICATE_ENQUIRY
    const noKeyDup = await request(app)
      .post('/api/v1/public/enquiries')
      .send({
        serviceSlug: 'siddha-ayurveda',
        guestFullName: 'Dedupe Devotee',
        guestPhoneE164: '+919840300010',
        message: 'Interested in traditional Siddha lifestyle consultation.'
      });
    expect(noKeyDup.status).toBe(409);
    expect(noKeyDup.body.error.code).toBe('DUPLICATE_ENQUIRY');
    expect(noKeyDup.body.data.referenceCode).toBe(refCode);

    // Verify only 1 DB row exists for this phone
    const dedupeRows = await prisma.enquiry.count({
      where: { guestPhoneE164: '+919840300010' }
    });
    expect(dedupeRows).toBe(1);

    // 7. Rate limiting (per-phone limit = 8 per 15 min)
    await prisma.rateLimitBucket.deleteMany({});
    const rateTestPhone = '+919840399999';
    for (let i = 0; i < 8; i += 1) {
      const okRes = await request(app)
        .post('/api/v1/public/enquiries')
        .send({
          serviceSlug: 'mantras-chanting',
          guestFullName: 'Rate Limit Devotee',
          guestPhoneE164: rateTestPhone,
          message: `Unique enquiry number ${i + 1} for chanting circles`
        });
      expect(okRes.status).toBe(201);
    }

    const throttledRes = await request(app)
      .post('/api/v1/public/enquiries')
      .send({
        serviceSlug: 'mantras-chanting',
        guestFullName: 'Rate Limit Devotee',
        guestPhoneE164: rateTestPhone,
        message: 'Ninth enquiry should be rate limited'
      });
    expect(throttledRes.status).toBe(429);
    expect(throttledRes.body.error.code).toBe('TOO_MANY_REQUESTS');
    expect(Number(throttledRes.headers['retry-after'])).toBeGreaterThanOrEqual(1);
  });
});
