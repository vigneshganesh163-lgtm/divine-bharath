import path from 'path';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import {
  INITIAL_PANJANGAM_LOCATIONS,
  OFFICIAL_11_SERVICES,
  PERMISSION_SEEDS,
  SUPER_ADMIN_ROLE_SLUG
} from './seedData';
import {
  DEFAULT_HERO_CONTENT,
  DEFAULT_RUNNING_QUOTES,
  DEFAULT_WEBSITE_VISIBILITY,
  DEFAULT_WHY_CHOOSE_CARDS,
  DEFAULT_WHY_CHOOSE_DESCRIPTION,
  DEFAULT_WHY_CHOOSE_HEADING
} from '../src/constants/websiteDefaults';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

export async function runSeed(prisma: PrismaClient): Promise<{
  permissionsCount: number;
  superAdminRoleId: string;
  servicesCount: number;
  panjangamLocationsCount: number;
}> {
  // 1. Seed all database permissions idempotently without overwriting existing metadata
  const permissionRecords = [];
  for (const perm of PERMISSION_SEEDS) {
    const record = await prisma.permission.upsert({
      where: { code: perm.code },
      update: {},
      create: {
        code: perm.code,
        module: perm.module,
        action: perm.action,
        description: perm.description
      }
    });
    permissionRecords.push(record);
  }

  // 2. Seed Super Admin system role with ALL permissions (no default user credentials!)
  // Preserve admin-edited role name/description while ensuring system-role flags remain intact.
  const superAdminRole = await prisma.role.upsert({
    where: { slug: SUPER_ADMIN_ROLE_SLUG },
    update: {
      isSystemRole: true,
      isActive: true
    },
    create: {
      slug: SUPER_ADMIN_ROLE_SLUG,
      name: 'Super Admin',
      description: 'System role with full permissions across all Divine Bharat Admin Portal modules.',
      isSystemRole: true,
      isActive: true
    }
  });

  await prisma.rolePermission.createMany({
    data: permissionRecords.map((perm) => ({
      roleId: superAdminRole.id,
      permissionId: perm.id
    })),
    skipDuplicates: true
  });

  // 3. Seed the exact 11 official Divine Bharat services as independent records.
  // Safe to rerun: never overwrite administrator-edited names, descriptions, status,
  // visibility, enquiry availability, or display order on existing records.
  for (const svc of OFFICIAL_11_SERVICES) {
    await prisma.service.upsert({
      where: { slug: svc.slug },
      update: {},
      create: {
        slug: svc.slug,
        name: svc.name,
        shortDescription: svc.shortDescription,
        introContent: svc.introContent,
        status: svc.status,
        enquiryEnabled: svc.enquiryEnabled,
        publicExperienceType: svc.publicExperienceType,
        externalPagePath: svc.externalPagePath,
        displayOrder: svc.displayOrder
      }
    });
  }

  // 4. Seed initial WebsiteContent & PlatformSetting defaults without overwriting admin edits
  await prisma.websiteContent.upsert({
    where: { key: 'default_home' },
    update: {},
    create: {
      key: 'default_home',
      heroTitle: DEFAULT_HERO_CONTENT.heroTitle,
      heroSubtitle: DEFAULT_HERO_CONTENT.heroSubtitle,
      heroDescription: DEFAULT_HERO_CONTENT.heroDescription,
      heroImageUrl: DEFAULT_HERO_CONTENT.heroImageUrl,
      tagline: DEFAULT_HERO_CONTENT.tagline,
      whyChooseHeading: DEFAULT_WHY_CHOOSE_HEADING,
      whyChooseDescription: DEFAULT_WHY_CHOOSE_DESCRIPTION,
      whyChooseCardsJson: DEFAULT_WHY_CHOOSE_CARDS as unknown as object,
      runningQuotesJson: DEFAULT_RUNNING_QUOTES as unknown as object,
      introHeading: 'Explore Our Official Divine Bharat Services',
      introContent:
        'Astrology and Yoga & Wellness feature dedicated guided intake workflows in Release 1, while all 11 official services remain independently visible and open for devotee enquiries.',
      aboutHeading: 'About Divine Bharat',
      aboutContent:
        'Divine Bharat connects devotees across Bharat with verified Vedic scholars, Yoga & Wellness guides, hereditary temple priests, and living Sanatana traditions with strict respect for personal privacy.',
      footerSummary:
        'A unified Sanatana Dharma digital ecosystem connecting Bharat through authentic Vedic Jothidam, Yoga & Wellness, sanctified temple rituals, sacred pilgrimages, and living heritage.',
      footerCopyright:
        '© 2026 DIVINE BHARAT • SANVAYA Spiritual Ecosystem. Preserving Sanatana Heritage Across Bharat.',
      publicPhone: '1800-SANVAYA (Toll Free)',
      publicEmail: 'namaste@divinebharat.in',
      publicLocation: 'Rooted in Tamil Nadu • Serving All Bharat',
      socialLinksJson: {
        instagram: '',
        youtube: '',
        facebook: '',
        whatsapp: ''
      },
      visibilityJson: DEFAULT_WEBSITE_VISIBILITY as unknown as object,
      isPublished: true,
      publishedAt: new Date()
    }
  });

  await prisma.platformSetting.upsert({
    where: { key: 'release1_default' },
    update: {},
    create: {
      key: 'release1_default',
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
    }
  });

  // 5. Seed the 4 approved Release 1 Tamil Nadu Panjangam locations idempotently
  // without overwriting administrator-managed location metadata or active status.
  for (const loc of INITIAL_PANJANGAM_LOCATIONS) {
    await prisma.panjangamLocation.upsert({
      where: { code: loc.code },
      update: {},
      create: {
        code: loc.code,
        nameEn: loc.nameEn,
        nameTa: loc.nameTa,
        state: loc.state,
        countryCode: loc.countryCode,
        latitude: loc.latitude,
        longitude: loc.longitude,
        elevationMeters: loc.elevationMeters,
        timezone: loc.timezone,
        isActive: true,
        displayOrder: loc.displayOrder
      }
    });
  }

  return {
    permissionsCount: permissionRecords.length,
    superAdminRoleId: superAdminRole.id,
    servicesCount: OFFICIAL_11_SERVICES.length,
    panjangamLocationsCount: INITIAL_PANJANGAM_LOCATIONS.length
  };
}

async function main(): Promise<void> {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL must be set before running prisma seed');
  }

  const prisma = new PrismaClient();
  try {
    const result = await runSeed(prisma);
    console.log(
      `Seed completed cleanly: ${result.permissionsCount} permissions, Super Admin role (${result.superAdminRoleId}), ${result.servicesCount} official services, and ${result.panjangamLocationsCount} Panjangam locations.`
    );
    console.log(
      'Note: No default Super Admin user was created. Use "npm run bootstrap:super-admin" with explicit credentials.'
    );
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  });
}
