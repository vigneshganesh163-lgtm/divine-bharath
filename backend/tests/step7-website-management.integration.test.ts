import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../src/app';
import { disconnectPrisma } from '../src/config/prisma';
import { hashPassword } from '../src/utils/password';
import { runSeed } from '../prisma/seed';
import { ADMIN_CSRF_HEADER_NAME, ADMIN_CSRF_HEADER_VALUE } from '../src/middleware/csrf.middleware';
import { assertSafeTestDatabaseUrl } from './helpers/testDbGuard';

assertSafeTestDatabaseUrl(process.env.DATABASE_URL);

const REPO_ROOT = path.resolve(__dirname, '../..');
const CSRF_HEADERS = { [ADMIN_CSRF_HEADER_NAME]: ADMIN_CSRF_HEADER_VALUE };

interface MockElement {
  id: string;
  textContent: string;
  innerHTML: string;
  hidden: boolean;
  attrs: Record<string, string>;
  setAttribute: (name: string, val: string) => void;
  getAttribute: (name: string) => string | null;
}

function createMinimalHomepageHarness() {
  const mkEl = (id: string, initialText = '', initialHtml = '', initialSrc = ''): MockElement => {
    const attrs: Record<string, string> = {};
    if (initialSrc) attrs.src = initialSrc;
    return {
      id,
      textContent: initialText,
      innerHTML: initialHtml,
      hidden: false,
      attrs,
      setAttribute(name: string, val: string) {
        attrs[name] = val;
      },
      getAttribute(name: string) {
        return attrs[name] ?? null;
      }
    };
  };

  const elements: Record<string, MockElement> = {
    home: mkEl('home'),
    'hero-tagline-text': mkEl('hero-tagline-text', 'STATIC TAGLINE'),
    'hero-main-heading': mkEl('hero-main-heading', 'STATIC HERO HEADING'),
    'hero-subtitle': mkEl('hero-subtitle', 'STATIC SUBTITLE'),
    'hero-description': mkEl('hero-description', 'STATIC HERO DESCRIPTION'),
    'hero-image': mkEl('hero-image', '', '', '/assets/sri-yantra-gold.svg'),
    'why-choose-us': mkEl('why-choose-us'),
    'why-choose-heading': mkEl('why-choose-heading', 'STATIC WHY HEADING'),
    'why-choose-description': mkEl('why-choose-description', 'STATIC WHY DESC'),
    'why-choose-cards-grid': mkEl('why-choose-cards-grid', '', '<div class="static-fallback-card">Fallback</div>'),
    'spiritual-quotes': mkEl('spiritual-quotes'),
    'quotes-marquee-track': mkEl('quotes-marquee-track', '', '<div class="static-fallback-quote">Static Quote</div>')
  };

  return {
    elements,
    document: {
      readyState: 'complete',
      getElementById: (id: string) => elements[id] ?? null,
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: () => {}
    }
  };
}

function loadAppHydrationFunctions(
  harness: ReturnType<typeof createMinimalHomepageHarness>,
  mockFetch: (url: string) => Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }>
): {
  loadPublicWebsiteContent: () => Promise<boolean>;
  applyPublicWebsiteContent: (content: unknown) => void;
} {
  const appSource = fs.readFileSync(path.join(REPO_ROOT, 'app.js'), 'utf8');

  // Extract escapeHtml, getPublicApiBaseUrl, and the Website Management hydration block cleanly
  const escapeStart = appSource.indexOf('function escapeHtml(value)');
  const escapeEnd = appSource.indexOf('function mapLanguageLabelToCode');
  const hydrationStart = appSource.indexOf('const WHY_CHOOSE_CARD_ICONS = [');
  const hydrationEnd = appSource.indexOf('function initPublicApiIntegration()');

  if (escapeStart === -1 || escapeEnd === -1 || hydrationStart === -1 || hydrationEnd === -1) {
    throw new Error('Could not locate Website Management hydration functions in app.js');
  }

  const snippet = `${appSource.slice(escapeStart, escapeEnd)}\n${appSource.slice(hydrationStart, hydrationEnd)}\n({ loadPublicWebsiteContent, applyPublicWebsiteContent })`;

  const sandbox = {
    URL,
    window: {
      DIVINE_BHARAT_API_BASE: 'http://127.0.0.1:4000/api/v1',
      location: { hostname: 'localhost', port: '3000' }
    },
    document: harness.document,
    fetch: mockFetch
  };

  return vm.runInNewContext(snippet, sandbox) as {
    loadPublicWebsiteContent: () => Promise<boolean>;
    applyPublicWebsiteContent: (content: unknown) => void;
  };
}

describe('Strict Test Database Safety Guard (assertSafeTestDatabaseUrl)', () => {
  it('accepts local localhost/127.0.0.1 *_test URLs and rejects remote, dev, prod, and ambiguous URLs', () => {
    expect(assertSafeTestDatabaseUrl('postgresql://u:p@127.0.0.1:5432/divine_bharat_test')).toEqual({
      host: '127.0.0.1',
      databaseName: 'divine_bharat_test'
    });
    expect(assertSafeTestDatabaseUrl('postgres://u@localhost:5432/app_test')).toEqual({
      host: 'localhost',
      databaseName: 'app_test'
    });

    const rejectedUrls = [
      '',
      'not-a-url',
      'http://127.0.0.1:5432/divine_bharat_test',
      'postgresql://user@127.0.0.1:5432/divine_bharat_dev',
      'postgresql://user@127.0.0.1:5432/divine_bharat_prod',
      'postgresql://user_test:pass_test@127.0.0.1:5432/divine_bharat_prod',
      'postgresql://user@dpg-abc123.singapore-postgres.render.com/divine_bharat_test?sslmode=require',
      'postgresql://user@127.0.0.1:5432/_test'
    ];

    for (const bad of rejectedUrls) {
      expect(() => assertSafeTestDatabaseUrl(bad), `Expected rejection for "${bad}"`).toThrow();
    }
  });
});

describe('Divine Bharat Release 1 — Website Management Dynamic Integration (Admin → DB → Public API → Homepage)', () => {
  const prisma = new PrismaClient();
  const app = createApp();

  let superAdminToken = '';
  let viewerOnlyToken = '';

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
    await prisma.role.deleteMany({ where: { isSystemRole: false } });
  }

  async function loginAdmin(email: string, password: string): Promise<string> {
    const res = await request(app)
      .post('/api/v1/admin/auth/login')
      .set(CSRF_HEADERS)
      .send({ email, password });
    expect(res.status).toBe(200);
    return res.body.data.accessToken as string;
  }

  beforeAll(async () => {
    await cleanTables();
    const seedRes = await runSeed(prisma);

    const superHash = await hashPassword('Step7Super#2026!');
    const superAdmin = await prisma.adminUser.create({
      data: {
        email: 'step7.super@divinebharat.test',
        fullName: 'Step 7 Super Admin',
        passwordHash: superHash,
        isActive: true
      }
    });
    await prisma.userRole.create({
      data: { adminUserId: superAdmin.id, roleId: seedRes.superAdminRoleId }
    });
    superAdminToken = await loginAdmin('step7.super@divinebharat.test', 'Step7Super#2026!');

    // Create a viewer-only admin with website_management:view ONLY (no edit, no publish)
    const viewPerm = await prisma.permission.findUniqueOrThrow({
      where: { code: 'website_management:view' }
    });
    const viewerRole = await prisma.role.create({
      data: {
        slug: 'website_viewer_test',
        name: 'Website Viewer Test',
        isSystemRole: false,
        isActive: true
      }
    });
    await prisma.rolePermission.create({
      data: { roleId: viewerRole.id, permissionId: viewPerm.id }
    });
    const viewerHash = await hashPassword('Step7Viewer#2026!');
    const viewer = await prisma.adminUser.create({
      data: {
        email: 'step7.viewer@divinebharat.test',
        fullName: 'Step 7 Website Viewer',
        passwordHash: viewerHash,
        isActive: true
      }
    });
    await prisma.userRole.create({
      data: { adminUserId: viewer.id, roleId: viewerRole.id }
    });
    viewerOnlyToken = await loginAdmin('step7.viewer@divinebharat.test', 'Step7Viewer#2026!');
  });

  afterAll(async () => {
    await cleanTables();
    await prisma.$disconnect();
    await disconnectPrisma();
  });

  it('enforces RBAC, validates image URLs safely, supports Hero, Why Choose Us cards & Running Quotes CRUD, and filters unpublished/inactive records publicly', async () => {
    // 1. Viewer can read, but CANNOT edit, add cards/quotes, delete, or publish (403)
    const viewerGet = await request(app)
      .get('/api/v1/admin/website-content')
      .set('Authorization', `Bearer ${viewerOnlyToken}`);
    expect(viewerGet.status).toBe(200);
    expect(viewerGet.body.data.publicSync.staticHtmlBindingStatus).toBe('CONNECTED');

    const viewerPatch = await request(app)
      .patch('/api/v1/admin/website-content')
      .set('Authorization', `Bearer ${viewerOnlyToken}`)
      .set(CSRF_HEADERS)
      .send({ heroTitle: 'Unauthorized Change' });
    expect(viewerPatch.status).toBe(403);

    const viewerAddCard = await request(app)
      .post('/api/v1/admin/website-content/why-choose-cards')
      .set('Authorization', `Bearer ${viewerOnlyToken}`)
      .set(CSRF_HEADERS)
      .send({ title: 'Blocked', description: 'Blocked card', displayOrder: 1, isVisible: true });
    expect(viewerAddCard.status).toBe(403);

    const viewerAddQuote = await request(app)
      .post('/api/v1/admin/website-content/running-quotes')
      .set('Authorization', `Bearer ${viewerOnlyToken}`)
      .set(CSRF_HEADERS)
      .send({ quoteText: 'Blocked quote', attribution: '', displayOrder: 1, isActive: true });
    expect(viewerAddQuote.status).toBe(403);

    const viewerUnpub = await request(app)
      .patch('/api/v1/admin/website-content/publish')
      .set('Authorization', `Bearer ${viewerOnlyToken}`)
      .set(CSRF_HEADERS)
      .send({ isPublished: false });
    expect(viewerUnpub.status).toBe(403);

    // 2. Unsafe hero image URLs (local filesystem paths, javascript:, http://, localhost) must be rejected (400)
    for (const unsafeImg of [
      'javascript:alert(1)',
      'file:///etc/passwd',
      '/backend/src/config/env.ts',
      '/assets/../../package.json',
      'http://example.com/hero.jpg',
      'https://localhost/hero.jpg'
    ]) {
      const badImgRes = await request(app)
        .patch('/api/v1/admin/website-content')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .set(CSRF_HEADERS)
        .send({ heroImageUrl: unsafeImg });
      expect(badImgRes.status, `Expected 400 for unsafe image "${unsafeImg}"`).toBe(400);
    }

    // 3. Authorized Admin updates Hero + Why Choose Us header & cards + Running Quotes
    const updateHero = await request(app)
      .patch('/api/v1/admin/website-content')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set(CSRF_HEADERS)
      .send({
        tagline: 'SANATANA · LIVING TRADITION',
        heroTitle: 'Divine Bharat — Dynamic Sacred Portal',
        heroSubtitle: 'Vedic Wisdom · Authentic Seva · Holistic Wellness',
        heroDescription: 'Updated dynamically from the Admin Portal without redeploying the frontend.',
        heroImageUrl: '/assets/sri-yantra-gold.svg',
        whyChooseHeading: 'Why Devotees Trust Divine Bharat',
        whyChooseDescription: 'Verified lineage scholars and transparent guidance across Bharat.',
        whyChooseCards: [
          {
            id: 'card-second',
            title: 'Second Ordered Card',
            description: 'Should appear second by displayOrder.',
            displayOrder: 2,
            isVisible: true
          },
          {
            id: 'card-hidden',
            title: 'Hidden Internal Card',
            description: 'Must never appear in public API responses.',
            displayOrder: 1,
            isVisible: false
          },
          {
            id: 'card-first',
            title: 'First Ordered Card',
            description: 'Should appear first by displayOrder.',
            displayOrder: 1,
            isVisible: true
          }
        ],
        runningQuotes: [
          {
            id: 'q-second',
            quoteText: 'Dharmo Rakshati Rakshitah',
            attribution: 'Manusmriti',
            displayOrder: 2,
            isActive: true
          },
          {
            id: 'q-inactive',
            quoteText: 'Inactive Draft Quote',
            attribution: 'Internal Draft',
            displayOrder: 1,
            isActive: false
          },
          {
            id: 'q-first',
            quoteText: 'Vasudhaiva Kutumbakam',
            attribution: 'Maha Upanishad',
            displayOrder: 1,
            isActive: true
          }
        ]
      });
    expect(updateHero.status).toBe(200);

    // 4. Add, edit, and delete a card and quote via granular endpoints
    const addedCard = await request(app)
      .post('/api/v1/admin/website-content/why-choose-cards')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set(CSRF_HEADERS)
      .send({
        id: 'card-temp',
        title: 'Temporary Card',
        description: 'Created then edited and deleted.',
        displayOrder: 3,
        isVisible: true
      });
    expect(addedCard.status).toBe(201);

    const editedCard = await request(app)
      .patch('/api/v1/admin/website-content/why-choose-cards/card-temp')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set(CSRF_HEADERS)
      .send({ title: 'Edited Temporary Card' });
    expect(editedCard.status).toBe(200);

    const deletedCard = await request(app)
      .delete('/api/v1/admin/website-content/why-choose-cards/card-temp')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set(CSRF_HEADERS);
    expect(deletedCard.status).toBe(200);

    const addedQuote = await request(app)
      .post('/api/v1/admin/website-content/running-quotes')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set(CSRF_HEADERS)
      .send({
        id: 'quote-temp',
        quoteText: 'Temporary Sacred Quote',
        attribution: 'Vedas',
        displayOrder: 3,
        isActive: true
      });
    expect(addedQuote.status).toBe(201);

    const editedQuote = await request(app)
      .patch('/api/v1/admin/website-content/running-quotes/quote-temp')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set(CSRF_HEADERS)
      .send({ attribution: 'Rig Veda' });
    expect(editedQuote.status).toBe(200);

    const deletedQuote = await request(app)
      .delete('/api/v1/admin/website-content/running-quotes/quote-temp')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set(CSRF_HEADERS);
    expect(deletedQuote.status).toBe(200);

    // 5. Public API returns ONLY published visible cards & active quotes in displayOrder
    const publicRes = await request(app).get('/api/v1/public/website-content');
    expect(publicRes.status).toBe(200);
    expect(publicRes.body.data.tagline).toBe('SANATANA · LIVING TRADITION');
    expect(publicRes.body.data.heroTitle).toBe('Divine Bharat — Dynamic Sacred Portal');
    expect(publicRes.body.data.heroSubtitle).toBe('Vedic Wisdom · Authentic Seva · Holistic Wellness');
    expect(publicRes.body.data.heroImageUrl).toBe('/assets/sri-yantra-gold.svg');
    expect(publicRes.body.data.whyChoose.heading).toBe('Why Devotees Trust Divine Bharat');
    expect(publicRes.body.data.whyChoose.cards.map((c: { id: string }) => c.id)).toEqual([
      'card-first',
      'card-second'
    ]);
    expect(publicRes.body.data.runningQuotes.map((q: { id: string }) => q.id)).toEqual([
      'q-first',
      'q-second'
    ]);

    // 6. Verify actual app.js frontend hydration updates Hero, Why Choose Us, and Running Quotes dynamically
    const harness = createMinimalHomepageHarness();
    const { loadPublicWebsiteContent } = loadAppHydrationFunctions(harness, async (url) => {
      expect(url).toBe('http://127.0.0.1:4000/api/v1/public/website-content');
      return { ok: true, status: 200, json: async () => publicRes.body };
    });

    const hydrated = await loadPublicWebsiteContent();
    expect(hydrated).toBe(true);
    expect(harness.elements['hero-tagline-text'].textContent).toBe('SANATANA · LIVING TRADITION');
    expect(harness.elements['hero-main-heading'].textContent).toBe('Divine Bharat — Dynamic Sacred Portal');
    expect(harness.elements['hero-subtitle'].textContent).toBe('Vedic Wisdom · Authentic Seva · Holistic Wellness');
    expect(harness.elements['hero-image'].getAttribute('src')).toBe('/assets/sri-yantra-gold.svg');
    expect(harness.elements['why-choose-heading'].textContent).toBe('Why Devotees Trust Divine Bharat');
    expect(harness.elements['why-choose-cards-grid'].innerHTML).toContain('First Ordered Card');
    expect(harness.elements['why-choose-cards-grid'].innerHTML).toContain('Second Ordered Card');
    expect(harness.elements['why-choose-cards-grid'].innerHTML).not.toContain('Hidden Internal Card');
    expect(
      harness.elements['why-choose-cards-grid'].innerHTML.indexOf('First Ordered Card')
    ).toBeLessThan(
      harness.elements['why-choose-cards-grid'].innerHTML.indexOf('Second Ordered Card')
    );
    expect(harness.elements['quotes-marquee-track'].innerHTML).toContain('Vasudhaiva Kutumbakam');
    expect(harness.elements['quotes-marquee-track'].innerHTML).toContain('Dharmo Rakshati Rakshitah');
    expect(harness.elements['quotes-marquee-track'].innerHTML).not.toContain('Inactive Draft Quote');

    // 7. Section visibility toggles hide sections on public homepage
    const hideSections = await request(app)
      .patch('/api/v1/admin/website-content')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set(CSRF_HEADERS)
      .send({
        visibility: {
          showHeroSection: false,
          showWhyChooseSection: false,
          showRunningQuotes: false
        }
      });
    expect(hideSections.status).toBe(200);

    const publicHiddenSections = await request(app).get('/api/v1/public/website-content');
    expect(publicHiddenSections.status).toBe(200);
    const { applyPublicWebsiteContent } = loadAppHydrationFunctions(harness, async () => ({
      ok: true,
      status: 200,
      json: async () => publicHiddenSections.body
    }));
    applyPublicWebsiteContent(publicHiddenSections.body.data);
    expect(harness.elements.home.hidden).toBe(true);
    expect(harness.elements['why-choose-us'].hidden).toBe(true);
    expect(harness.elements['spiritual-quotes'].hidden).toBe(true);

    // 8. Unpublishing returns 404 on Public API, and API failure preserves static fallback HTML untouched
    const unpub = await request(app)
      .patch('/api/v1/admin/website-content/publish')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set(CSRF_HEADERS)
      .send({ isPublished: false });
    expect(unpub.status).toBe(200);

    const publicUnpublished = await request(app).get('/api/v1/public/website-content');
    expect(publicUnpublished.status).toBe(404);

    const fallbackHarness = createMinimalHomepageHarness();
    const { loadPublicWebsiteContent: loadOnFailure } = loadAppHydrationFunctions(
      fallbackHarness,
      async () => {
        throw new Error('Simulated backend outage');
      }
    );
    const failedResult = await loadOnFailure();
    expect(failedResult).toBe(false);
    expect(fallbackHarness.elements['hero-main-heading'].textContent).toBe('STATIC HERO HEADING');
    expect(fallbackHarness.elements['why-choose-cards-grid'].innerHTML).toContain('static-fallback-card');
    expect(fallbackHarness.elements['quotes-marquee-track'].innerHTML).toContain('static-fallback-quote');
    expect(fallbackHarness.elements.home.hidden).toBe(false);

    // 9. Verify activity logs recorded Website Management mutations
    const logsCount = await prisma.activityLog.count({
      where: { module: 'website_management' }
    });
    expect(logsCount).toBeGreaterThanOrEqual(8);
  });
});
