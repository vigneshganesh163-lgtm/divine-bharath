import type { ServiceExperienceType, ServiceStatus } from '@prisma/client';
export { SUPER_ADMIN_ROLE_SLUG } from '../src/constants/rbac';

export interface PermissionSeedDef {
  code: string;
  module: string;
  action: string;
  description: string;
}

export const PERMISSION_SEEDS: readonly PermissionSeedDef[] = [
  // 1. Dashboard
  { code: 'dashboard:view', module: 'dashboard', action: 'view', description: 'View Admin Portal dashboard overview' },

  // 2. Website Management
  { code: 'website_management:view', module: 'website_management', action: 'view', description: 'View website banners, sections, and FAQs' },
  { code: 'website_management:create', module: 'website_management', action: 'create', description: 'Create website content items' },
  { code: 'website_management:edit', module: 'website_management', action: 'edit', description: 'Edit website content items' },
  { code: 'website_management:delete', module: 'website_management', action: 'delete', description: 'Delete website content items' },
  { code: 'website_management:publish', module: 'website_management', action: 'publish', description: 'Publish or archive website content' },

  // 3. Service Management
  { code: 'service_management:view', module: 'service_management', action: 'view', description: 'View official services and offerings' },
  { code: 'service_management:create', module: 'service_management', action: 'create', description: 'Create service offerings' },
  { code: 'service_management:edit', module: 'service_management', action: 'edit', description: 'Edit service metadata and offerings' },
  { code: 'service_management:delete', module: 'service_management', action: 'delete', description: 'Delete service offerings' },
  { code: 'service_management:manage', module: 'service_management', action: 'manage', description: 'Manage service visibility status and ordering' },

  // 4. Enquiries
  { code: 'enquiries:view', module: 'enquiries', action: 'view', description: 'View unified service enquiries' },
  { code: 'enquiries:view_astrology', module: 'enquiries', action: 'view_astrology', description: 'View confidential Astrology birth details on enquiries' },
  { code: 'enquiries:create', module: 'enquiries', action: 'create', description: 'Manually log enquiries' },
  { code: 'enquiries:edit', module: 'enquiries', action: 'edit', description: 'Update enquiry status and notes' },
  { code: 'enquiries:manage', module: 'enquiries', action: 'manage', description: 'Assign and manage enquiries across services' },

  // 5. Follow-ups
  { code: 'follow_ups:view', module: 'follow_ups', action: 'view', description: 'View enquiry follow-up schedules and history' },
  { code: 'follow_ups:create', module: 'follow_ups', action: 'create', description: 'Log new follow-up interactions' },
  { code: 'follow_ups:edit', module: 'follow_ups', action: 'edit', description: 'Update follow-up reminders' },
  { code: 'follow_ups:manage', module: 'follow_ups', action: 'manage', description: 'Manage team follow-up queues' },

  // 6. Customers
  { code: 'customers:view', module: 'customers', action: 'view', description: 'View verified customer directory and history' },
  { code: 'customers:create', module: 'customers', action: 'create', description: 'Create customer records' },
  { code: 'customers:edit', module: 'customers', action: 'edit', description: 'Edit customer contact details' },
  { code: 'customers:manage', module: 'customers', action: 'manage', description: 'Manage customer verification status and privacy requests' },

  // 7. Daily Panjangam
  { code: 'daily_panjangam:view', module: 'daily_panjangam', action: 'view', description: 'View Daily Panjangam calculations and publications' },
  { code: 'daily_panjangam:publish', module: 'daily_panjangam', action: 'publish', description: 'Promote or publish Daily Panjangam results' },
  { code: 'daily_panjangam:manage', module: 'daily_panjangam', action: 'manage', description: 'Trigger recalculations, overrides, and regional festivals' },

  // 8. User Management
  { code: 'user_management:view', module: 'user_management', action: 'view', description: 'View Admin Portal users' },
  { code: 'user_management:create', module: 'user_management', action: 'create', description: 'Create new Admin Portal users' },
  { code: 'user_management:edit', module: 'user_management', action: 'edit', description: 'Edit Admin Portal users and status' },
  { code: 'user_management:manage', module: 'user_management', action: 'manage', description: 'Assign roles and manage Admin user sessions' },

  // 9. Roles & Permissions
  { code: 'roles_permissions:view', module: 'roles_permissions', action: 'view', description: 'View roles and permission definitions' },
  { code: 'roles_permissions:create', module: 'roles_permissions', action: 'create', description: 'Create custom Admin roles' },
  { code: 'roles_permissions:edit', module: 'roles_permissions', action: 'edit', description: 'Edit roles and assign permissions' },
  { code: 'roles_permissions:delete', module: 'roles_permissions', action: 'delete', description: 'Delete custom Admin roles' },
  { code: 'roles_permissions:manage', module: 'roles_permissions', action: 'manage', description: 'Full management of RBAC roles and permissions' },

  // 10. Activity Logs
  { code: 'activity_logs:view', module: 'activity_logs', action: 'view', description: 'View immutable Admin activity audit logs' },

  // 11. Settings
  { code: 'settings:view', module: 'settings', action: 'view', description: 'View platform settings' },
  { code: 'settings:edit', module: 'settings', action: 'edit', description: 'Edit platform settings' },
  { code: 'settings:manage', module: 'settings', action: 'manage', description: 'Manage security and operational settings' }
] as const;

export interface OfficialServiceSeedDef {
  slug: string;
  name: string;
  shortDescription: string;
  introContent: string;
  status: ServiceStatus;
  enquiryEnabled: boolean;
  publicExperienceType: ServiceExperienceType;
  externalPagePath: string | null;
  displayOrder: number;
}

/**
 * Official 11 Divine Bharat Release 1 Services (independent records).
 * All 11 are publicly visible at launch with enquiryEnabled = true:
 * - Astrology & Yoga & Wellness: ACTIVE (functional Release 1 services)
 * - Services 3–11: ENQUIRY_ONLY
 */
export const OFFICIAL_11_SERVICES: readonly OfficialServiceSeedDef[] = [
  {
    slug: 'astrology',
    name: 'Astrology',
    shortDescription: 'Personalized Vedic Jothidam, Janma Jathagam, Thirumana Porutham, Dosha Pariharam, and Subha Muhurtham guidance.',
    introContent: 'Connect with verified Vedic scholars for horoscope analysis, marriage compatibility, dosha remedies, and auspicious muhurtham guidance.',
    status: 'ACTIVE',
    enquiryEnabled: true,
    publicExperienceType: 'FUNCTIONAL_WORKFLOW',
    externalPagePath: null,
    displayOrder: 1
  },
  {
    slug: 'yoga-wellness',
    name: 'Yoga & Wellness',
    shortDescription: 'Classical Hatha Yoga, Pranayama breathwork, guided meditation, and sattvic lifestyle sessions.',
    introContent: 'Join structured online and in-person yoga, pranayama, and mindful wellness programs tailored to your practice level.',
    status: 'ACTIVE',
    enquiryEnabled: true,
    publicExperienceType: 'FUNCTIONAL_WORKFLOW',
    externalPagePath: null,
    displayOrder: 2
  },
  {
    slug: 'temple-tour-pilgrimage',
    name: 'Temple Tour & Pilgrimage',
    shortDescription: 'Curated sacred temple circuits including Char Dham, Jyotirlingam, Navagraha, and Arupadai Veedu journeys.',
    introContent: 'Explore guided pilgrimage itineraries and temple heritage circuits across Bharat. Submit an enquiry for upcoming yatra schedules.',
    status: 'ENQUIRY_ONLY',
    enquiryEnabled: true,
    publicExperienceType: 'CATALOG_SHOWCASE',
    externalPagePath: '/trips.html',
    displayOrder: 3
  },
  {
    slug: 'siddha-ayurveda',
    name: 'Siddha & Ayurveda',
    shortDescription: 'Traditional Tamil Siddha and classical Ayurvedic holistic wellness guidance and lifestyle consultations.',
    introContent: 'Discover time-tested Siddha and Ayurveda traditions for seasonal balance and daily wellbeing. Raise an enquiry for consultation availability.',
    status: 'ENQUIRY_ONLY',
    enquiryEnabled: true,
    publicExperienceType: 'INTRO_AND_ENQUIRY',
    externalPagePath: null,
    displayOrder: 4
  },
  {
    slug: 'healing',
    name: 'Healing',
    shortDescription: 'Sound healing, Pranic alignment, Reiki, and subtle-energy restorative sessions.',
    introContent: 'Experience calming sound resonance and holistic energetic healing practices. Submit an enquiry to connect with certified practitioners.',
    status: 'ENQUIRY_ONLY',
    enquiryEnabled: true,
    publicExperienceType: 'INTRO_AND_ENQUIRY',
    externalPagePath: null,
    displayOrder: 5
  },
  {
    slug: 'mantras-chanting',
    name: 'Mantras & Chanting',
    shortDescription: 'Authentic Vedic mantra recitals, Sahasranamam parayanam, and guided chanting circles.',
    introContent: 'Learn and participate in swara-accurate Sanskrit and Tamil stotra chanting circles. Enquire for upcoming group sessions.',
    status: 'ENQUIRY_ONLY',
    enquiryEnabled: true,
    publicExperienceType: 'INTRO_AND_ENQUIRY',
    externalPagePath: null,
    displayOrder: 6
  },
  {
    slug: 'spiritual-academy-traditional-teaching',
    name: 'Spiritual Academy & Traditional Teaching',
    shortDescription: 'Structured Gurukulam learning in Bhagavad Gita, Upanishads, Sanskrit, Thirumurai, and traditional wisdom.',
    introContent: 'Enroll in Acharya-led study tracks for adults, youth, and families rooted in Sanatana traditions. Submit an enquiry for cohort details.',
    status: 'ENQUIRY_ONLY',
    enquiryEnabled: true,
    publicExperienceType: 'INTRO_AND_ENQUIRY',
    externalPagePath: null,
    displayOrder: 7
  },
  {
    slug: 'sanatana-media-heritage-history',
    name: 'Sanatana Media & Heritage History',
    shortDescription: 'Temple Sthala Puranam archives, stone inscription studies, and Sanatana cultural documentaries.',
    introContent: 'Explore Bharat’s living temple heritage, sacred architecture, and curated Sanatana discourses. Submit an enquiry for heritage programs.',
    status: 'ENQUIRY_ONLY',
    enquiryEnabled: true,
    publicExperienceType: 'INTRO_AND_ENQUIRY',
    externalPagePath: null,
    displayOrder: 8
  },
  {
    slug: 'divine-fm',
    name: 'Divine FM',
    shortDescription: 'Continuous devotional audio programming featuring Suprabhatam, stotras, discourses, and sacred music.',
    introContent: 'Stay tuned for curated 24/7 devotional audio streams tuned to morning, midday, and twilight rhythms. Enquire to receive launch updates.',
    status: 'ENQUIRY_ONLY',
    enquiryEnabled: true,
    publicExperienceType: 'INTRO_AND_ENQUIRY',
    externalPagePath: null,
    displayOrder: 9
  },
  {
    slug: 'divine-store',
    name: 'Divine Store',
    shortDescription: 'Authentic temple-sanctified essentials, pooja kits, Karungali artifacts, Rudraksha malas, and yantras.',
    introContent: 'Browse our curated showcase of devotional products and sacred essentials. Submit an enquiry for bulk or bespoke requirements.',
    status: 'ENQUIRY_ONLY',
    enquiryEnabled: true,
    publicExperienceType: 'CATALOG_SHOWCASE',
    externalPagePath: '/store.html',
    displayOrder: 10
  },
  {
    slug: 'pooja-ritual-services',
    name: 'Pooja & Ritual Services',
    shortDescription: 'Temple archana bookings, homams, sankalpam rituals, doorstep prasad, and certified Vedic priest services.',
    introContent: 'Arrange authentic Vedic poojas, homams, and temple archana services performed with your family sankalpam. Submit an enquiry to schedule.',
    status: 'ENQUIRY_ONLY',
    enquiryEnabled: true,
    publicExperienceType: 'INTRO_AND_ENQUIRY',
    externalPagePath: null,
    displayOrder: 11
  }
] as const;

export interface PanjangamLocationSeedDef {
  code: string;
  nameEn: string;
  nameTa: string;
  state: string;
  countryCode: string;
  latitude: number;
  longitude: number;
  elevationMeters: number;
  timezone: string;
  displayOrder: number;
}

/**
 * Approved Release 1 Initial Tamil Nadu Locations for Daily Panjangam.
 * Visitor-selected: no location is silently assumed as a public default.
 */
export const INITIAL_PANJANGAM_LOCATIONS: readonly PanjangamLocationSeedDef[] = [
  {
    code: 'IN-TN-MAA',
    nameEn: 'Chennai',
    nameTa: 'சென்னை',
    state: 'Tamil Nadu',
    countryCode: 'IN',
    latitude: 13.0827,
    longitude: 80.2707,
    elevationMeters: 6,
    timezone: 'Asia/Kolkata',
    displayOrder: 1
  },
  {
    code: 'IN-TN-CJB',
    nameEn: 'Coimbatore',
    nameTa: 'கோயம்புத்தூர்',
    state: 'Tamil Nadu',
    countryCode: 'IN',
    latitude: 11.0168,
    longitude: 76.9558,
    elevationMeters: 411,
    timezone: 'Asia/Kolkata',
    displayOrder: 2
  },
  {
    code: 'IN-TN-IXM',
    nameEn: 'Madurai',
    nameTa: 'மதுரை',
    state: 'Tamil Nadu',
    countryCode: 'IN',
    latitude: 9.9252,
    longitude: 78.1198,
    elevationMeters: 134,
    timezone: 'Asia/Kolkata',
    displayOrder: 3
  },
  {
    code: 'IN-TN-KKM',
    nameEn: 'Kanyakumari',
    nameTa: 'கன்னியாகுமரி',
    state: 'Tamil Nadu',
    countryCode: 'IN',
    latitude: 8.0883,
    longitude: 77.5385,
    elevationMeters: 30,
    timezone: 'Asia/Kolkata',
    displayOrder: 4
  }
] as const;
