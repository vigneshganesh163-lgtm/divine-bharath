import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../src/app';
import { disconnectPrisma } from '../src/config/prisma';
import { hashPassword } from '../src/utils/password';
import { runSeed } from '../prisma/seed';
import {
  AstronomyEngineDrikProvider,
  defaultPanjangamProvider
} from '../src/modules/panjangam/astronomyEngineProvider';
import {
  calculateAndPersistPanjangam,
  syncRollingPanjangamWindow
} from '../src/modules/panjangam/coordinator.service';
import {
  DEFAULT_CALCULATION_PROFILE,
  type PanjangamProvider
} from '../src/modules/panjangam/types';
import { assertSafeTestDatabaseUrl } from './helpers/testDbGuard';

assertSafeTestDatabaseUrl(process.env.DATABASE_URL);

describe('Divine Bharat Phase 1 — AstronomyEngineDrikProvider Unit Invariants', () => {
  it('computes accurate bilingual Thirukanitha Panchangam and reflects Tamil Nadu longitude differences', async () => {
    const chennai = await defaultPanjangamProvider.calculate({
      dateLocal: '2026-01-14',
      latitude: 13.0827,
      longitude: 80.2707,
      timezone: 'Asia/Kolkata',
      calculationProfile: DEFAULT_CALCULATION_PROFILE
    });

    const coimbatore = await defaultPanjangamProvider.calculate({
      dateLocal: '2026-01-14',
      latitude: 11.0168,
      longitude: 76.9558,
      timezone: 'Asia/Kolkata',
      calculationProfile: DEFAULT_CALCULATION_PROFILE
    });

    // Verified against USNO & NASA JPL Horizons DE441 in Phase 0B
    expect(chennai.vara.label.en).toBe('Wednesday');
    expect(chennai.vara.label.ta).toBe('புதன்');
    expect(chennai.sunrise.localHHMM).toBe('06:35');
    expect(chennai.sunset.localHHMM).toBe('18:01');
    expect(chennai.tithi.label.en).toBe('Krishna Ekadashi');
    expect(chennai.tithi.label.ta).toBe('தேய்பிறை ஏகாதசி');
    expect(chennai.nakshatra.label.en).toBe('Anuradha');
    expect(chennai.nakshatra.label.ta).toBe('அனுஷம்');
    expect(chennai.tithi.transitions.length).toBeGreaterThanOrEqual(1);
    expect(chennai.karana.transitions.length).toBeGreaterThanOrEqual(2);

    // Chennai (80.27°E) must see sunrise earlier than Coimbatore (76.96°E)
    expect(new Date(chennai.sunrise.utc).getTime()).toBeLessThan(
      new Date(coimbatore.sunrise.utc).getTime()
    );
    expect(coimbatore.sunrise.localHHMM).toBe('06:45');

    // Deferred items must be explicitly noted and never fabricated
    expect(chennai.deferredFieldsNotice).toContain('gowri_nalla_neram');
    expect(chennai.deferredFieldsNotice).toContain('automatic_festivals');
    expect('nallaNeram' in chennai.timings).toBe(false);
  });

  it('handles leap-year dates cleanly and rejects invalid calendar dates', async () => {
    const provider = new AstronomyEngineDrikProvider();
    const leap = await provider.calculate({
      dateLocal: '2028-02-29',
      latitude: 9.9252,
      longitude: 78.1198,
      timezone: 'Asia/Kolkata',
      calculationProfile: DEFAULT_CALCULATION_PROFILE
    });
    expect(leap.dateLocal).toBe('2028-02-29');
    expect(leap.vara.label.en).toBe('Tuesday');

    await expect(
      provider.calculate({
        dateLocal: '2026-02-30',
        latitude: 13.0827,
        longitude: 80.2707,
        timezone: 'Asia/Kolkata',
        calculationProfile: DEFAULT_CALCULATION_PROFILE
      })
    ).rejects.toThrow(/does not exist/i);
  });
});

describe('Divine Bharat Phase 1 — Daily Panjangam API, RBAC, Overrides & DB Integrity', () => {
  const prisma = new PrismaClient();
  const app = createApp();

  let superAdminToken = '';
  let viewerToken = '';
  let managerOnlyToken = '';

  async function cleanTables(): Promise<void> {
    await prisma.$executeRawUnsafe(`
      TRUNCATE TABLE
        panjangam_publication_events,
        panjangam_overrides,
        daily_panjangam_publications,
        panjangam_calculation_results,
        panjangam_calculation_locks,
        panjangam_locations,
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
    await prisma.rolePermission.deleteMany({ where: { role: { isSystemRole: false } } });
    await prisma.role.deleteMany({ where: { isSystemRole: false } });

    const seedRes = await runSeed(prisma);

    const superHash = await hashPassword('Step6Super#2026!');
    const superAdmin = await prisma.adminUser.create({
      data: {
        email: 'step6.super@divinebharat.test',
        passwordHash: superHash,
        fullName: 'Step 6 Super Admin',
        isActive: true
      }
    });
    await prisma.userRole.create({
      data: { adminUserId: superAdmin.id, roleId: seedRes.superAdminRoleId }
    });
    superAdminToken = await loginAdmin('step6.super@divinebharat.test', 'Step6Super#2026!');

    // Create a view-only role with daily_panjangam:view ONLY
    const viewPerm = await prisma.permission.findUniqueOrThrow({
      where: { code: 'daily_panjangam:view' }
    });
    const viewerRole = await prisma.role.create({
      data: {
        slug: 'panjangam_viewer_test',
        name: 'Panjangam Viewer Test',
        isSystemRole: false,
        isActive: true
      }
    });
    await prisma.rolePermission.create({
      data: { roleId: viewerRole.id, permissionId: viewPerm.id }
    });
    const viewerHash = await hashPassword('Step6Viewer#2026!');
    const viewerUser = await prisma.adminUser.create({
      data: {
        email: 'step6.viewer@divinebharat.test',
        passwordHash: viewerHash,
        fullName: 'Step 6 Viewer',
        isActive: true
      }
    });
    await prisma.userRole.create({
      data: { adminUserId: viewerUser.id, roleId: viewerRole.id }
    });
    viewerToken = await loginAdmin('step6.viewer@divinebharat.test', 'Step6Viewer#2026!');

    // Create a manager role with daily_panjangam:view + daily_panjangam:manage ONLY (no daily_panjangam:publish)
    const managePerm = await prisma.permission.findUniqueOrThrow({
      where: { code: 'daily_panjangam:manage' }
    });
    const managerRole = await prisma.role.create({
      data: {
        slug: 'panjangam_manager_only_test',
        name: 'Panjangam Manager Only Test',
        isSystemRole: false,
        isActive: true
      }
    });
    await prisma.rolePermission.createMany({
      data: [
        { roleId: managerRole.id, permissionId: viewPerm.id },
        { roleId: managerRole.id, permissionId: managePerm.id }
      ]
    });
    const managerHash = await hashPassword('Step6Manager#2026!');
    const managerUser = await prisma.adminUser.create({
      data: {
        email: 'step6.manager@divinebharat.test',
        passwordHash: managerHash,
        fullName: 'Step 6 Manager Without Publish',
        isActive: true
      }
    });
    await prisma.userRole.create({
      data: { adminUserId: managerUser.id, roleId: managerRole.id }
    });
    managerOnlyToken = await loginAdmin('step6.manager@divinebharat.test', 'Step6Manager#2026!');
  });

  afterAll(async () => {
    await cleanTables();
    await prisma.rolePermission.deleteMany({ where: { role: { isSystemRole: false } } });
    await prisma.role.deleteMany({ where: { isSystemRole: false } });
    await prisma.$disconnect();
    await disconnectPrisma();
  });

  it('serves 4 Tamil Nadu locations and rejects missing location parameter without defaulting to Chennai', async () => {
    const locRes = await request(app).get('/api/v1/public/panjangam/locations');
    expect(locRes.status).toBe(200);
    expect(locRes.body.data).toHaveLength(4);
    expect(locRes.body.meta.selectionPolicy).toBe('VISITOR_SELECTED');
    expect(locRes.body.data.map((l: { code: string }) => l.code)).toEqual([
      'IN-TN-MAA',
      'IN-TN-CJB',
      'IN-TN-IXM',
      'IN-TN-KKM'
    ]);

    // Missing location -> 400 LOCATION_REQUIRED (never silently defaults to Chennai)
    const missingLocRes = await request(app).get('/api/v1/public/panjangam?date=2026-01-14');
    expect(missingLocRes.status).toBe(400);
    expect(missingLocRes.body.error.code).toBe('LOCATION_REQUIRED');

    // Valid location before any publication exists -> honest UNAVAILABLE (never mock data)
    const unavailableRes = await request(app).get(
      '/api/v1/public/panjangam?location=IN-TN-MAA&date=2026-01-14'
    );
    expect(unavailableRes.status).toBe(200);
    expect(unavailableRes.body.data.status).toBe('UNAVAILABLE');
    expect(unavailableRes.body.data.reason).toBe('NO_VALIDATED_PUBLICATION');
    expect(unavailableRes.body.data.panjangam).toBeUndefined();
  });

  it('keeps scheduled syncRollingPanjangamWindow strictly draft-only without auto-publishing', async () => {
    const firstSync = await syncRollingPanjangamWindow(prisma, {
      daysBack: 0,
      daysAhead: 0,
      locationCodes: ['IN-TN-KKM'],
      triggerSource: 'SCHEDULED_CRON',
      force: false
    });

    expect(firstSync.locationsProcessed).toBe(1);
    expect(firstSync.datesProcessed).toBe(1);
    expect(firstSync.calculated).toBe(1);
    expect(firstSync.published).toBe(0);
    expect(firstSync.failed).toBe(0);

    // No publication row may be created automatically by the scheduled job
    const pubCount = await prisma.dailyPanjangamPublication.count();
    expect(pubCount).toBe(0);

    // Public API must continue returning honest UNAVAILABLE until explicitly published by an Admin
    const pubUnavailable = await request(app).get(
      `/api/v1/public/panjangam?location=IN-TN-KKM&date=${firstSync.windowStart}`
    );
    expect(pubUnavailable.status).toBe(200);
    expect(pubUnavailable.body.data.status).toBe('UNAVAILABLE');
    expect(pubUnavailable.body.data.reason).toBe('NO_VALIDATED_PUBLICATION');

    // Rerunning the scheduled job deduplicates cleanly against the stored SUCCEEDED draft
    const secondSync = await syncRollingPanjangamWindow(prisma, {
      daysBack: 0,
      daysAhead: 0,
      locationCodes: ['IN-TN-KKM'],
      triggerSource: 'SCHEDULED_CRON',
      force: false
    });
    expect(secondSync.calculated).toBe(0);
    expect(secondSync.deduplicated).toBe(1);
    expect(secondSync.published).toBe(0);

    // Draft appears in GET /api/v1/admin/panjangam/drafts for review
    const draftsRes = await request(app)
      .get(`/api/v1/admin/panjangam/drafts?locationCode=IN-TN-KKM&fromDate=${firstSync.windowStart}&toDate=${firstSync.windowEnd}`)
      .set('Authorization', `Bearer ${viewerToken}`);
    expect(draftsRes.status).toBe(200);
    expect(draftsRes.body.data).toHaveLength(1);
    expect(draftsRes.body.data[0].triggerSource).toBe('SCHEDULED_CRON');
  });

  it('enforces RBAC, draft-only calculation, explicit publish approval, idempotency, forced-recalculation safeguards, failed-run isolation, overrides, and rollback', async () => {
    // 1. Viewer cannot trigger recalculation (403)
    const forbiddenCalc = await request(app)
      .post('/api/v1/admin/panjangam/recalculate')
      .set('Authorization', `Bearer ${viewerToken}`)
      .set('X-Requested-With', 'DivineBharatAdmin')
      .send({ mode: 'SINGLE', date: '2026-01-14', locationCode: 'IN-TN-MAA' });
    expect(forbiddenCalc.status).toBe(403);

    // 2. Manager with daily_panjangam:manage ONLY calculates a draft (NOT auto-published!)
    const firstCalc = await request(app)
      .post('/api/v1/admin/panjangam/recalculate')
      .set('Authorization', `Bearer ${managerOnlyToken}`)
      .set('X-Requested-With', 'DivineBharatAdmin')
      .send({
        mode: 'SINGLE',
        date: '2026-01-14',
        locationCode: 'IN-TN-MAA',
        adminRequestId: 'req-chennai-20260114-v1'
      });
    expect(firstCalc.status).toBe(200);
    expect(firstCalc.body.data.published).toBe(false);
    expect(firstCalc.body.data.publication).toBeNull();
    expect(firstCalc.body.data.result.status).toBe('SUCCEEDED');
    const firstResultId = firstCalc.body.data.result.id as string;

    // Public API MUST still return UNAVAILABLE before explicit admin publication
    const stillUnavailable = await request(app).get(
      '/api/v1/public/panjangam?location=IN-TN-MAA&date=2026-01-14'
    );
    expect(stillUnavailable.status).toBe(200);
    expect(stillUnavailable.body.data.status).toBe('UNAVAILABLE');

    // Manager without daily_panjangam:publish cannot publish the draft (403)
    const forbiddenPublish = await request(app)
      .post(`/api/v1/admin/panjangam/results/${firstResultId}/publish`)
      .set('Authorization', `Bearer ${managerOnlyToken}`)
      .set('X-Requested-With', 'DivineBharatAdmin')
      .send({ reason: 'Unauthorized attempt to publish without permission' });
    expect(forbiddenPublish.status).toBe(403);

    // 2b. Super Admin (holding daily_panjangam:publish) explicitly publishes the verified draft
    const publishRes = await request(app)
      .post(`/api/v1/admin/panjangam/results/${firstResultId}/publish`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set('X-Requested-With', 'DivineBharatAdmin')
      .send({ reason: 'Verified Chennai 2026-01-14 Thirukanitha output for launch' });
    expect(publishRes.status).toBe(201);
    expect(publishRes.body.data.version).toBe(1);
    expect(publishRes.body.data.activeResultId).toBe(firstResultId);
    const pubId = publishRes.body.data.id as string;

    // Re-calling /results/:id/publish when a publication already exists returns 409
    const dupPublishRes = await request(app)
      .post(`/api/v1/admin/panjangam/results/${firstResultId}/publish`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set('X-Requested-With', 'DivineBharatAdmin')
      .send({ reason: 'Duplicate initial publish attempt' });
    expect(dupPublishRes.status).toBe(409);
    expect(dupPublishRes.body.error.code).toBe('PUBLICATION_ALREADY_EXISTS');

    // 3. Duplicate adminRequestId with identical payload deduplicates cleanly
    const dupCalc = await request(app)
      .post('/api/v1/admin/panjangam/recalculate')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set('X-Requested-With', 'DivineBharatAdmin')
      .send({
        mode: 'SINGLE',
        date: '2026-01-14',
        locationCode: 'IN-TN-MAA',
        adminRequestId: 'req-chennai-20260114-v1'
      });
    expect(dupCalc.status).toBe(200);
    expect(dupCalc.body.data.deduplicated).toBe(true);
    expect(dupCalc.body.data.result.id).toBe(firstResultId);

    // 4. Reusing same adminRequestId with DIFFERENT parameters returns 409 conflict
    const conflictCalc = await request(app)
      .post('/api/v1/admin/panjangam/recalculate')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set('X-Requested-With', 'DivineBharatAdmin')
      .send({
        mode: 'SINGLE',
        date: '2026-01-15',
        locationCode: 'IN-TN-MAA',
        adminRequestId: 'req-chennai-20260114-v1'
      });
    expect(conflictCalc.status).toBe(409);
    expect(conflictCalc.body.error.code).toBe('IDEMPOTENCY_KEY_CONFLICT');

    // 5. Public API now serves AVAILABLE validated data for Chennai 2026-01-14
    const pubAvailable = await request(app).get(
      '/api/v1/public/panjangam?location=IN-TN-MAA&date=2026-01-14'
    );
    expect(pubAvailable.status).toBe(200);
    expect(pubAvailable.body.data.status).toBe('AVAILABLE');
    expect(pubAvailable.body.data.panjangam.sunrise.localHHMM).toBe('06:35');
    expect(pubAvailable.body.data.panjangam.tithi.label.ta).toBe('தேய்பிறை ஏகாதசி');

    // 6. Forced recalculation keeps currently published activeResultId unchanged until explicit promotion
    const forcedCalc = await request(app)
      .post('/api/v1/admin/panjangam/recalculate')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set('X-Requested-With', 'DivineBharatAdmin')
      .send({
        mode: 'SINGLE',
        date: '2026-01-14',
        locationCode: 'IN-TN-MAA',
        force: true,
        adminRequestId: 'req-chennai-20260114-force2'
      });
    expect(forcedCalc.status).toBe(200);
    expect(forcedCalc.body.data.published).toBe(false);
    expect(forcedCalc.body.data.keptExistingPublication).toBe(true);
    expect(forcedCalc.body.data.publication.activeResultId).toBe(firstResultId);
    const secondResultId = forcedCalc.body.data.result.id as string;
    expect(secondResultId).not.toBe(firstResultId);

    // 7. Failed calculation run is stored as FAILED and NEVER replaces the valid publication
    const failingProvider: PanjangamProvider = {
      engineName: 'failing-test-provider',
      engineVersion: '0.0.1',
      ephemerisVersion: 'test',
      supportedProfile: DEFAULT_CALCULATION_PROFILE,
      calculate: async () => {
        throw new Error('Simulated ephemeris failure');
      }
    };
    const failedOutcome = await calculateAndPersistPanjangam(prisma, {
      dateLocal: '2026-01-14',
      locationCode: 'IN-TN-MAA',
      triggerSource: 'ADMIN_MANUAL',
      force: true,
      provider: failingProvider
    });
    expect(failedOutcome.result.status).toBe('FAILED');
    expect(failedOutcome.published).toBe(false);
    expect(failedOutcome.publication?.activeResultId).toBe(firstResultId);

    // 8. Promote secondResultId explicitly with optimistic version check
    const stalePromote = await request(app)
      .post(`/api/v1/admin/panjangam/publications/${pubId}/promote`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set('X-Requested-With', 'DivineBharatAdmin')
      .send({
        resultId: secondResultId,
        expectedVersion: 99,
        reason: 'Testing optimistic version conflict'
      });
    expect(stalePromote.status).toBe(409);
    expect(stalePromote.body.error.code).toBe('PUBLICATION_VERSION_CONFLICT');

    const promoteRes = await request(app)
      .post(`/api/v1/admin/panjangam/publications/${pubId}/promote`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set('X-Requested-With', 'DivineBharatAdmin')
      .send({
        resultId: secondResultId,
        expectedVersion: 1,
        reason: 'Promoting verified recalculated generation'
      });
    expect(promoteRes.status).toBe(200);
    expect(promoteRes.body.data.version).toBe(2);
    expect(promoteRes.body.data.activeResultId).toBe(secondResultId);

    // Attempting to promote older firstResultId without allowHistoricalRollback -> 409
    const rollbackBlocked = await request(app)
      .post(`/api/v1/admin/panjangam/publications/${pubId}/promote`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set('X-Requested-With', 'DivineBharatAdmin')
      .send({
        resultId: firstResultId,
        expectedVersion: 2,
        reason: 'Attempt historical rollback without explicit flag'
      });
    expect(rollbackBlocked.status).toBe(409);
    expect(rollbackBlocked.body.error.code).toBe('HISTORICAL_ROLLBACK_CONFIRMATION_REQUIRED');

    // 9. Activate audited manual override -> reflected in public API
    const overrideRes = await request(app)
      .post(`/api/v1/admin/panjangam/publications/${pubId}/overrides`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set('X-Requested-With', 'DivineBharatAdmin')
      .send({
        expectedVersion: 2,
        reason: 'Temple almanac editorial sunrise note',
        overridePayload: {
          sunriseLocalHHMM: '06:37',
          editorialNoteEn: 'Adjusted by 1 minute per local temple horizon.',
          editorialNoteTa: 'உள்ளூர் கோவில் நேரத்தின்படி 1 நிமிடம் திருத்தப்பட்டது.'
        }
      });
    expect(overrideRes.status).toBe(201);
    expect(overrideRes.body.data.version).toBe(3);

    const pubOverridden = await request(app).get(
      '/api/v1/public/panjangam?location=IN-TN-MAA&date=2026-01-14'
    );
    expect(pubOverridden.status).toBe(200);
    expect(pubOverridden.body.data.isOverridden).toBe(true);
    expect(pubOverridden.body.data.panjangam.sunrise.localHHMM).toBe('06:37');
    expect(pubOverridden.body.data.editorialNote.en).toContain('1 minute');

    // 10. Revert override -> restores latest SUCCEEDED calculation result (06:36)
    const revertRes = await request(app)
      .post(`/api/v1/admin/panjangam/publications/${pubId}/overrides/revert`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set('X-Requested-With', 'DivineBharatAdmin')
      .send({
        expectedVersion: 3,
        reason: 'Reverting to pure Thirukanitha astronomical output'
      });
    expect(revertRes.status).toBe(200);
    expect(revertRes.body.data.version).toBe(4);
    expect(revertRes.body.data.restoredResultId).toBe(secondResultId);

    const pubRestored = await request(app).get(
      '/api/v1/public/panjangam?location=IN-TN-MAA&date=2026-01-14'
    );
    expect(pubRestored.status).toBe(200);
    expect(pubRestored.body.data.isOverridden).toBe(false);
    expect(pubRestored.body.data.panjangam.sunrise.localHHMM).toBe('06:35');

    // 11. Viewer can inspect full detail & append-only event audit history
    const detailRes = await request(app)
      .get(`/api/v1/admin/panjangam/publications/${pubId}`)
      .set('Authorization', `Bearer ${viewerToken}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.events.map((e: { eventType: string }) => e.eventType)).toEqual([
      'OVERRIDE_REVERTED',
      'OVERRIDE_ACTIVATED',
      'ADMIN_PROMOTED',
      'ADMIN_PROMOTED'
    ]);

    // Failed calculation result cannot be published via /results/:resultId/publish (422)
    const publishFailedRes = await request(app)
      .post(`/api/v1/admin/panjangam/results/${failedOutcome.result.id}/publish`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set('X-Requested-With', 'DivineBharatAdmin')
      .send({ reason: 'Attempting to publish failed calculation run' });
    expect(publishFailedRes.status).toBe(422);
    expect(publishFailedRes.body.error.code).toBe('INVALID_PUBLICATION_CANDIDATE');

    // 12. Settings runtime info reports panchangamEngineConfigured = true
    const settingsRes = await request(app)
      .get('/api/v1/admin/settings')
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(settingsRes.status).toBe(200);
    expect(settingsRes.body.data.safeRuntimeInfo.integrations.panchangamEngineConfigured).toBe(true);
  });

  it('enforces PostgreSQL composite FK override ownership and calculation payload CHECK constraints', async () => {
    const cjbCalc = await request(app)
      .post('/api/v1/admin/panjangam/recalculate')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set('X-Requested-With', 'DivineBharatAdmin')
      .send({ mode: 'SINGLE', date: '2026-01-14', locationCode: 'IN-TN-CJB' });
    expect(cjbCalc.status).toBe(200);
    expect(cjbCalc.body.data.published).toBe(false);
    const cjbPub = await request(app)
      .post(`/api/v1/admin/panjangam/results/${cjbCalc.body.data.result.id}/publish`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set('X-Requested-With', 'DivineBharatAdmin')
      .send({ reason: 'Publish Coimbatore 2026-01-14 for FK test' });
    expect(cjbPub.status).toBe(201);
    const cjbPubId = cjbPub.body.data.id as string;

    const ixmCalc = await request(app)
      .post('/api/v1/admin/panjangam/recalculate')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set('X-Requested-With', 'DivineBharatAdmin')
      .send({ mode: 'SINGLE', date: '2026-01-14', locationCode: 'IN-TN-IXM' });
    expect(ixmCalc.status).toBe(200);
    expect(ixmCalc.body.data.published).toBe(false);
    const ixmPub = await request(app)
      .post(`/api/v1/admin/panjangam/results/${ixmCalc.body.data.result.id}/publish`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set('X-Requested-With', 'DivineBharatAdmin')
      .send({ reason: 'Publish Madurai 2026-01-14 for FK test' });
    expect(ixmPub.status).toBe(201);
    const ixmPubId = ixmPub.body.data.id as string;

    // Create an override belonging to Coimbatore publication
    const cjbOv = await request(app)
      .post(`/api/v1/admin/panjangam/publications/${cjbPubId}/overrides`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set('X-Requested-With', 'DivineBharatAdmin')
      .send({
        expectedVersion: 1,
        reason: 'Composite FK ownership test',
        overridePayload: { editorialNoteEn: 'Coimbatore only' }
      });
    expect(cjbOv.status).toBe(201);
    const cjbOverrideId = cjbOv.body.data.overrideId as string;

    // Clear Coimbatore's active_override_id first so the unique constraint is not hit,
    // proving PostgreSQL's composite FK (active_override_id, id) -> panjangam_overrides(id, publication_id)
    // itself blocks attaching Coimbatore's override to Madurai's publication.
    await prisma.$executeRawUnsafe(
      `UPDATE daily_panjangam_publications SET active_override_id = NULL WHERE id = '${cjbPubId}'::uuid;`
    );

    await expect(
      prisma.$executeRawUnsafe(
        `UPDATE daily_panjangam_publications SET active_override_id = '${cjbOverrideId}'::uuid WHERE id = '${ixmPubId}'::uuid;`
      )
    ).rejects.toThrow(/daily_panjangam_pub_active_override_owner_fkey|23503/i);
  });
});
