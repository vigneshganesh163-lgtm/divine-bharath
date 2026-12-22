import type { ModuleIconName } from '../components/ui/Icons';

export type NavGroupName = 'Overview' | 'Operations' | 'Website' | 'Administration';

export interface AdminModuleNavItem {
  id: ModuleIconName;
  label: string;
  path: string;
  requiredPermission: string;
  group: NavGroupName;
  shortDescription: string;
  step2ApiStatus: string;
}

export const ADMIN_MODULES: readonly AdminModuleNavItem[] = [
  // Overview
  {
    id: 'dashboard',
    label: 'Dashboard',
    path: '/',
    requiredPermission: 'dashboard:view',
    group: 'Overview',
    shortDescription: 'Live KPIs, follow-up queues, 11-service breakdown, and recent activity.',
    step2ApiStatus: 'Functional · Live Database Metrics'
  },

  // Operations
  {
    id: 'enquiries',
    label: 'Enquiries',
    path: '/enquiries',
    requiredPermission: 'enquiries:view',
    group: 'Operations',
    shortDescription: 'Unified enquiry inbox across Astrology, Yoga & Wellness, and all other services.',
    step2ApiStatus: 'Functional · Search, Filters, Details, Notes, Assignment'
  },
  {
    id: 'follow-ups',
    label: 'Follow-ups',
    path: '/follow-ups',
    requiredPermission: 'follow_ups:view',
    group: 'Operations',
    shortDescription: 'Track overdue, upcoming, and completed customer callbacks.',
    step2ApiStatus: 'Functional · Overdue & Upcoming Queue'
  },
  {
    id: 'customers',
    label: 'Customers',
    path: '/customers',
    requiredPermission: 'customers:view',
    group: 'Operations',
    shortDescription: 'Verified devotee customer profiles isolated from unverified guest enquiries.',
    step2ApiStatus: 'Functional · Verified Customers Directory'
  },

  // Website
  {
    id: 'website-management',
    label: 'Website Management',
    path: '/website-management',
    requiredPermission: 'website_management:view',
    group: 'Website',
    shortDescription: 'Manage hero copy, tagline, intro/about content, footer, contact, and visibility.',
    step2ApiStatus: 'Functional · Persisted & Exposed via Public API'
  },
  {
    id: 'service-management',
    label: 'Service Management',
    path: '/service-management',
    requiredPermission: 'service_management:view',
    group: 'Website',
    shortDescription: 'Manage all 11 official Divine Bharat services, statuses, and ordering.',
    step2ApiStatus: 'Functional · All 11 Official Services'
  },
  {
    id: 'daily-panjangam',
    label: 'Daily Panchangam',
    path: '/daily-panjangam',
    requiredPermission: 'daily_panjangam:view',
    group: 'Website',
    shortDescription: 'Manage Thirukanitha Drik Ganita calculations, promotions, and audited overrides.',
    step2ApiStatus: 'Functional · astronomy-engine@2.1.19 + Audited Overrides'
  },

  // Administration
  {
    id: 'user-management',
    label: 'User Management',
    path: '/user-management',
    requiredPermission: 'user_management:view',
    group: 'Administration',
    shortDescription: 'Create, edit, activate, deactivate, and assign roles to Admin staff accounts.',
    step2ApiStatus: 'Functional · Session Revocation & Super Admin Safeguard'
  },
  {
    id: 'roles-permissions',
    label: 'Roles & Permissions',
    path: '/roles-permissions',
    requiredPermission: 'roles_permissions:view',
    group: 'Administration',
    shortDescription: 'Configure dynamic database-backed roles and granular module permissions.',
    step2ApiStatus: 'Functional · Live DB RBAC'
  },
  {
    id: 'activity-logs',
    label: 'Activity Logs',
    path: '/activity-logs',
    requiredPermission: 'activity_logs:view',
    group: 'Administration',
    shortDescription: 'Inspect immutable, confidentiality-redacted audit records.',
    step2ApiStatus: 'Functional · Paginated Audit Viewer'
  },
  {
    id: 'settings',
    label: 'Settings',
    path: '/settings',
    requiredPermission: 'settings:view',
    group: 'Administration',
    shortDescription: 'Manage platform branding, contact details, operational defaults, and status.',
    step2ApiStatus: 'Functional · Secret-Safe Release 1 Settings'
  }
] as const;

export const NAV_GROUPS: readonly NavGroupName[] = [
  'Overview',
  'Operations',
  'Website',
  'Administration'
];
