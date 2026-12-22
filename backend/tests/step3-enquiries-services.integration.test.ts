import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../src/app';
import { disconnectPrisma } from '../src/config/prisma';
import { hashPassword } from '../src/utils/password';
import { runSeed } from '../prisma/seed';
import { SUPER_ADMIN_ROLE_SLUG } from '../src/constants/rbac';
import { ADMIN_CSRF_HEADER_NAME, ADMIN_CSRF_HEADER_VALUE } from '../src/middleware/csrf.middleware';
import { assertSafeTestDatabaseUrl } from './helpers/testDbGuard';

assertSafeTestDatabaseUrl(process.env.DATABASE_URL);

const app = createApp();
const prisma = new PrismaClient();
const CSRF_HEADERS = { [ADMIN_CSRF_HEADER_NAME]: ADMIN_CSRF_HEADER_VALUE };

const SUPER_EMAIL = 'step3.super@divinebharat.in';
const SUPER_PASS = 'Step3!Super#2026';

async function cleanTables(): Promise<void> {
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
  await prisma.role.deleteMany({ where: { isSystemRole: false } });
}

async function seedAdminAndLogin(
  email: string,
  password: string,
  roleSlug: string,
  fullName: string
): Promise<{ id: string; token: string }> {
  const role = await prisma.role.findUniqueOrThrow({ where: { slug: roleSlug } });
  const passwordHash = await hashPassword(password);
  const user = await prisma.adminUser.create({
    data: { email, fullName, passwordHash, isActive: true }
  });
  await prisma.userRole.create({ data: { adminUserId: user.id, roleId: role.id } });

  const loginRes = await request(app)
    .post('/api/v1/admin/auth/login')
    .set(CSRF_HEADERS)
    .send({ email, password });

  expect(loginRes.status).toBe(200);
  return { id: user.id, token: loginRes.body.data.accessToken as string };
}

describe('Divine Bharat Step 3 — Enquiry Management, Follow-ups & Service Management', () => {
  beforeAll(async () => {
    await runSeed(prisma);
  });

  beforeEach(async () => {
    await cleanTables();
    await runSeed(prisma);
  });

  afterAll(async () => {
    await cleanTables();
    await prisma.$disconnect();
    await disconnectPrisma();
  });

  it('validates Astrology and Yoga & Wellness enquiry details and enforces Astrology birth-detail permission privacy', async () => {
    const superAdmin = await seedAdminAndLogin(
      SUPER_EMAIL,
      SUPER_PASS,
      SUPER_ADMIN_ROLE_SLUG,
      'Step 3 Super Admin'
    );

    // 1. Missing Astrology details rejected
    const missingAstro = await request(app)
      .post('/api/v1/admin/enquiries')
      .set('Authorization', `Bearer ${superAdmin.token}`)
      .send({
        serviceSlug: 'astrology',
        guestFullName: 'Arjun Subramanian',
        guestPhoneE164: '+919876543211'
      });
    expect(missingAstro.status).toBe(400);
    expect(missingAstro.body.error.code).toBe('VALIDATION_ERROR');

    // 2. Invalid Astrology birthTime rejected
    const badTime = await request(app)
      .post('/api/v1/admin/enquiries')
      .set('Authorization', `Bearer ${superAdmin.token}`)
      .send({
        serviceSlug: 'astrology',
        guestFullName: 'Arjun Subramanian',
        guestPhoneE164: '+919876543211',
        astrologyDetails: {
          birthDate: '1991-05-20',
          birthTime: '25:99',
          birthPlace: 'Chennai, TN'
        }
      });
    expect(badTime.status).toBe(400);

    // 3. Valid Astrology enquiry created (optional birthTime omitted works too; here provided)
    const astroRes = await request(app)
      .post('/api/v1/admin/enquiries')
      .set('Authorization', `Bearer ${superAdmin.token}`)
      .send({
        serviceSlug: 'astrology',
        guestFullName: 'Arjun Subramanian',
        guestPhoneE164: '+919876543211',
        astrologyDetails: {
          consultationType: 'JANMA_JATHAGAM',
          birthDate: '1991-05-20',
          birthTime: '08:15',
          birthPlace: 'Thanjavur, Tamil Nadu',
          requestDescription: 'Career transition guidance'
        }
      });
    expect(astroRes.status).toBe(201);
    const astroId = astroRes.body.data.id as string;

    // 4. Missing Yoga & Wellness details rejected
    const missingYoga = await request(app)
      .post('/api/v1/admin/enquiries')
      .set('Authorization', `Bearer ${superAdmin.token}`)
      .send({
        serviceSlug: 'yoga-wellness',
        guestFullName: 'Meera Krishnan',
        guestPhoneE164: '+919876543212'
      });
    expect(missingYoga.status).toBe(400);

    // 5. Valid Yoga & Wellness enquiry created (no health/medical fields)
    const yogaRes = await request(app)
      .post('/api/v1/admin/enquiries')
      .set('Authorization', `Bearer ${superAdmin.token}`)
      .send({
        serviceSlug: 'yoga-wellness',
        guestFullName: 'Meera Krishnan',
        guestPhoneE164: '+919876543212',
        yogaWellnessDetails: {
          requestedProgram: 'Morning Pranayama & Hatha Batch',
          preferredSchedule: 'Weekdays 6:30 AM IST (Online)',
          enquiryDescription: 'Beginner level daily consistency'
        }
      });
    expect(yogaRes.status).toBe(201);
    const yogaId = yogaRes.body.data.id as string;

    // 6. Super Admin sees full Astrology birth details and Yoga details
    const superAstroDetail = await request(app)
      .get(`/api/v1/admin/enquiries/${astroId}`)
      .set('Authorization', `Bearer ${superAdmin.token}`);
    expect(superAstroDetail.status).toBe(200);
    expect(superAstroDetail.body.data.astrologyDetails.birthDate).toBe('1991-05-20');
    expect(superAstroDetail.body.data.astrologyDetails.birthTime).toBe('08:15');
    expect(superAstroDetail.body.data.astrologyDetails.birthPlace).toBe('Thanjavur, Tamil Nadu');
    expect(superAstroDetail.body.data.astrologyDetailsRestricted).toBe(false);

    const superYogaDetail = await request(app)
      .get(`/api/v1/admin/enquiries/${yogaId}`)
      .set('Authorization', `Bearer ${superAdmin.token}`);
    expect(superYogaDetail.status).toBe(200);
    expect(superYogaDetail.body.data.yogaWellnessDetails.requestedProgram).toBe(
      'Morning Pranayama & Hatha Batch'
    );

    // 7. Create a general enquiries viewer WITHOUT enquiries:view_astrology
    await request(app)
      .post('/api/v1/admin/roles')
      .set('Authorization', `Bearer ${superAdmin.token}`)
      .send({
        slug: 'general_enquiry_viewer',
        name: 'General Enquiry Viewer',
        permissionCodes: ['enquiries:view']
      });
    const viewer = await seedAdminAndLogin(
      'general.viewer@divinebharat.in',
      'Viewer!Strong#2026',
      'general_enquiry_viewer',
      'General Viewer'
    );

    const restrictedAstro = await request(app)
      .get(`/api/v1/admin/enquiries/${astroId}`)
      .set('Authorization', `Bearer ${viewer.token}`);
    expect(restrictedAstro.status).toBe(200);
    expect(restrictedAstro.body.data.astrologyDetails).toBeNull();
    expect(restrictedAstro.body.data.astrologyDetailsRestricted).toBe(true);
  });

  it('supports enquiry search, filtering, status history, assignment, internal notes, and overdue/upcoming follow-ups', async () => {
    const superAdmin = await seedAdminAndLogin(
      SUPER_EMAIL,
      SUPER_PASS,
      SUPER_ADMIN_ROLE_SLUG,
      'Step 3 Super Admin'
    );

    // Create two enquiries (one general enquiry-only service, one yoga)
    const e1 = await request(app)
      .post('/api/v1/admin/enquiries')
      .set('Authorization', `Bearer ${superAdmin.token}`)
      .send({
        serviceSlug: 'temple-tour-pilgrimage',
        guestFullName: 'Karthik Natarajan',
        guestPhoneE164: '+919840011223',
        guestCity: 'Coimbatore',
        message: 'Navagraha circuit for family of 4'
      });
    expect(e1.status).toBe(201);
    const enqId = e1.body.data.id as string;
    const refCode = e1.body.data.referenceCode as string;

    await request(app)
      .post('/api/v1/admin/enquiries')
      .set('Authorization', `Bearer ${superAdmin.token}`)
      .send({
        serviceSlug: 'yoga-wellness',
        guestFullName: 'Lakshmi Devi',
        guestPhoneE164: '+447700900123',
        yogaWellnessDetails: {
          requestedProgram: 'Guided Dhyana',
          preferredSchedule: 'Weekends Evening GMT'
        }
      });

    // Search by reference code, name, and phone
    const byRef = await request(app)
      .get(`/api/v1/admin/enquiries?search=${encodeURIComponent(refCode)}`)
      .set('Authorization', `Bearer ${superAdmin.token}`);
    expect(byRef.status).toBe(200);
    expect(byRef.body.data).toHaveLength(1);
    expect(byRef.body.data[0].referenceCode).toBe(refCode);

    const byPhone = await request(app)
      .get('/api/v1/admin/enquiries?search=447700900123')
      .set('Authorization', `Bearer ${superAdmin.token}`);
    expect(byPhone.status).toBe(200);
    expect(byPhone.body.data).toHaveLength(1);
    expect(byPhone.body.data[0].guestContact.fullName).toBe('Lakshmi Devi');

    // Filter by service and date range
    const today = new Date().toISOString().slice(0, 10);
    const filtered = await request(app)
      .get(`/api/v1/admin/enquiries?serviceSlug=temple-tour-pilgrimage&dateFrom=${today}&dateTo=${today}`)
      .set('Authorization', `Bearer ${superAdmin.token}`);
    expect(filtered.status).toBe(200);
    expect(filtered.body.data).toHaveLength(1);

    // Assign enquiry -> auto-advances NEW -> ASSIGNED with status history
    const assignRes = await request(app)
      .patch(`/api/v1/admin/enquiries/${enqId}/assign`)
      .set('Authorization', `Bearer ${superAdmin.token}`)
      .send({ assignedToId: superAdmin.id });
    expect(assignRes.status).toBe(200);
    expect(assignRes.body.data.status).toBe('ASSIGNED');
    expect(assignRes.body.data.assignedTo.id).toBe(superAdmin.id);

    // Update status -> IN_PROGRESS with reason
    const statusRes = await request(app)
      .patch(`/api/v1/admin/enquiries/${enqId}/status`)
      .set('Authorization', `Bearer ${superAdmin.token}`)
      .send({ status: 'IN_PROGRESS', priority: 'HIGH', reason: 'Spoke with devotee; preparing itinerary' });
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.data.status).toBe('IN_PROGRESS');

    // Add internal note
    const noteRes = await request(app)
      .post(`/api/v1/admin/enquiries/${enqId}/notes`)
      .set('Authorization', `Bearer ${superAdmin.token}`)
      .send({ note: 'Prefers senior-friendly ground-floor stay' });
    expect(noteRes.status).toBe(201);

    // Log 1 overdue follow-up and 1 upcoming follow-up
    const pastIso = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
    const futureIso = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    const overdueFu = await request(app)
      .post(`/api/v1/admin/enquiries/${enqId}/follow-ups`)
      .set('Authorization', `Bearer ${superAdmin.token}`)
      .send({
        channel: 'CALL',
        outcome: 'NO_ANSWER',
        notes: 'No answer on first attempt; retry later',
        nextFollowUpAt: pastIso
      });
    expect(overdueFu.status).toBe(201);
    const overdueFuId = overdueFu.body.data.id as string;

    const upcomingFu = await request(app)
      .post(`/api/v1/admin/enquiries/${enqId}/follow-ups`)
      .set('Authorization', `Bearer ${superAdmin.token}`)
      .send({
        channel: 'WHATSAPP',
        outcome: 'CALLBACK_REQUESTED',
        notes: 'Sent route brochure on WhatsApp',
        nextFollowUpAt: futureIso
      });
    expect(upcomingFu.status).toBe(201);

    // Query follow-ups queue (overdue & upcoming summary counts)
    const overdueQueue = await request(app)
      .get('/api/v1/admin/follow-ups?bucket=overdue')
      .set('Authorization', `Bearer ${superAdmin.token}`);
    expect(overdueQueue.status).toBe(200);
    expect(overdueQueue.body.data).toHaveLength(1);
    expect(overdueQueue.body.meta.summary.overdueCount).toBe(1);
    expect(overdueQueue.body.meta.summary.upcomingCount).toBe(1);

    // Mark overdue follow-up completed -> overdueCount drops to 0, completedCount = 1
    const completeRes = await request(app)
      .patch(`/api/v1/admin/follow-ups/${overdueFuId}`)
      .set('Authorization', `Bearer ${superAdmin.token}`)
      .send({ isCompleted: true });
    expect(completeRes.status).toBe(200);

    const postCompleteQueue = await request(app)
      .get('/api/v1/admin/follow-ups?bucket=overdue')
      .set('Authorization', `Bearer ${superAdmin.token}`);
    expect(postCompleteQueue.body.data).toHaveLength(0);
    expect(postCompleteQueue.body.meta.summary.overdueCount).toBe(0);
    expect(postCompleteQueue.body.meta.summary.completedCount).toBe(1);

    // Verify complete enquiry detail contains 3 status history entries, 1 internal note, 2 follow-ups
    const detail = await request(app)
      .get(`/api/v1/admin/enquiries/${enqId}`)
      .set('Authorization', `Bearer ${superAdmin.token}`);
    expect(detail.status).toBe(200);
    expect(detail.body.data.statusHistory).toHaveLength(3);
    expect(detail.body.data.internalNotes).toHaveLength(1);
    expect(detail.body.data.followUps).toHaveLength(2);
  });

  it('enforces Service Management permissions, Release 1 scope rules, visibility changes, and reordering', async () => {
    const superAdmin = await seedAdminAndLogin(
      SUPER_EMAIL,
      SUPER_PASS,
      SUPER_ADMIN_ROLE_SLUG,
      'Step 3 Super Admin'
    );

    const listRes = await request(app)
      .get('/api/v1/admin/services')
      .set('Authorization', `Bearer ${superAdmin.token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(11);

    const healing = listRes.body.data.find((s: { slug: string }) => s.slug === 'healing');
    const divineFm = listRes.body.data.find((s: { slug: string }) => s.slug === 'divine-fm');
    expect(healing).toBeTruthy();
    expect(divineFm).toBeTruthy();

    // Non-functional R1 service CANNOT be set to ACTIVE
    const invalidActive = await request(app)
      .patch(`/api/v1/admin/services/${healing.id}`)
      .set('Authorization', `Bearer ${superAdmin.token}`)
      .send({ status: 'ACTIVE' });
    expect(invalidActive.status).toBe(400);
    expect(invalidActive.body.error.code).toBe('RELEASE1_FUNCTIONAL_SCOPE_LOCKED');

    // HIDDEN with enquiryEnabled=true rejected
    const invalidHidden = await request(app)
      .patch(`/api/v1/admin/services/${healing.id}`)
      .set('Authorization', `Bearer ${superAdmin.token}`)
      .send({ status: 'HIDDEN', enquiryEnabled: true });
    expect(invalidHidden.status).toBe(400);
    expect(invalidHidden.body.error.code).toBe('INVALID_SERVICE_STATE');

    // Valid edit: update copy + set COMING_SOON with enquiryEnabled=false
    const validUpdate = await request(app)
      .patch(`/api/v1/admin/services/${healing.id}`)
      .set('Authorization', `Bearer ${superAdmin.token}`)
      .send({
        shortDescription: 'Restorative sound, Pranic, and Reiki healing enquiries.',
        status: 'COMING_SOON',
        enquiryEnabled: false
      });
    expect(validUpdate.status).toBe(200);
    expect(validUpdate.body.data.status).toBe('COMING_SOON');
    expect(validUpdate.body.data.enquiryEnabled).toBe(false);
    expect(validUpdate.body.data.isPubliclyVisible).toBe(true);

    // Reorder services
    const reorderRes = await request(app)
      .put('/api/v1/admin/services/reorder')
      .set('Authorization', `Bearer ${superAdmin.token}`)
      .send({
        items: [
          { id: healing.id, displayOrder: 9 },
          { id: divineFm.id, displayOrder: 5 }
        ]
      });
    expect(reorderRes.status).toBe(200);

    // Create copy-only editor (service_management:view + edit, WITHOUT manage)
    await request(app)
      .post('/api/v1/admin/roles')
      .set('Authorization', `Bearer ${superAdmin.token}`)
      .send({
        slug: 'service_copy_editor',
        name: 'Service Copy Editor',
        permissionCodes: ['service_management:view', 'service_management:edit']
      });
    const copyEditor = await seedAdminAndLogin(
      'copy.editor@divinebharat.in',
      'Editor!Strong#2026',
      'service_copy_editor',
      'Copy Editor'
    );

    // Copy editor CAN edit shortDescription
    const canCopy = await request(app)
      .patch(`/api/v1/admin/services/${divineFm.id}`)
      .set('Authorization', `Bearer ${copyEditor.token}`)
      .send({ shortDescription: 'Updated devotional audio broadcast introduction.' });
    expect(canCopy.status).toBe(200);

    // Copy editor CANNOT change status/visibility or reorder
    const cannotHide = await request(app)
      .patch(`/api/v1/admin/services/${divineFm.id}`)
      .set('Authorization', `Bearer ${copyEditor.token}`)
      .send({ status: 'HIDDEN', enquiryEnabled: false });
    expect(cannotHide.status).toBe(403);
    expect(cannotHide.body.error.code).toBe('INSUFFICIENT_PERMISSIONS');

    const cannotReorder = await request(app)
      .put('/api/v1/admin/services/reorder')
      .set('Authorization', `Bearer ${copyEditor.token}`)
      .send({ items: [{ id: divineFm.id, displayOrder: 4 }] });
    expect(cannotReorder.status).toBe(403);

    // ActivityLog recorded service updates
    const logs = await request(app)
      .get('/api/v1/admin/activity-logs?module=service_management')
      .set('Authorization', `Bearer ${superAdmin.token}`);
    expect(logs.status).toBe(200);
    expect(logs.body.data.length).toBeGreaterThanOrEqual(3);
  });
});
