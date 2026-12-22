import { adminApiRequest, adminApiRequestWithMeta } from './client';

// ============================================================================
// User Management
// ============================================================================
export interface AdminUserListItem {
  id: string;
  email: string;
  fullName: string;
  phoneE164: string | null;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
  activeSessionCount: number;
  roles: {
    id: string;
    slug: string;
    name: string;
    isSystemRole?: boolean;
    isActive?: boolean;
  }[];
}

export interface PaginatedMeta {
  page: number;
  limit: number;
  total: number;
}

export async function fetchAdminUsers(
  accessToken: string,
  params: { search?: string; isActive?: string; roleSlug?: string; page?: number; limit?: number } = {},
  signal?: AbortSignal
): Promise<{ data: AdminUserListItem[]; meta: PaginatedMeta }> {
  const qs = new URLSearchParams();
  if (params.search) qs.set('search', params.search);
  if (params.isActive) qs.set('isActive', params.isActive);
  if (params.roleSlug) qs.set('roleSlug', params.roleSlug);
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  const query = qs.toString();

  const res = await adminApiRequestWithMeta<AdminUserListItem[], PaginatedMeta>(
    `/admin/users${query ? `?${query}` : ''}`,
    { accessToken, signal }
  );
  return { data: res.data, meta: res.meta ?? { page: 1, limit: 50, total: res.data.length } };
}

export async function createAdminUser(
  accessToken: string,
  payload: {
    email: string;
    fullName: string;
    phoneE164?: string;
    password: string;
    roleSlugs: string[];
  }
) {
  return adminApiRequest<{
    id: string;
    email: string;
    fullName: string;
    invitationEmailSent: boolean;
    invitationNote: string;
  }>('/admin/users', {
    method: 'POST',
    accessToken,
    includeCsrfHeader: true,
    body: payload
  });
}

export async function updateAdminUser(
  accessToken: string,
  id: string,
  payload: {
    fullName?: string;
    phoneE164?: string | null;
    isActive?: boolean;
    roleSlugs?: string[];
  }
) {
  return adminApiRequest<{
    id: string;
    isActive: boolean;
    revokedSessionsCount?: number;
  }>(`/admin/users/${id}`, {
    method: 'PATCH',
    accessToken,
    includeCsrfHeader: true,
    body: payload
  });
}

// ============================================================================
// Roles & Permissions
// ============================================================================
export interface PermissionDefinition {
  id: string;
  code: string;
  module: string;
  action: string;
  description: string | null;
}

export interface AdminRoleDetail {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  isSystemRole: boolean;
  isActive: boolean;
  userCount: number;
  users: { id: string; fullName: string; email: string; isActive: boolean }[];
  permissions: string[];
  createdAt: string;
  updatedAt: string;
}

export async function fetchAdminPermissions(
  accessToken: string,
  signal?: AbortSignal
): Promise<{
  data: PermissionDefinition[];
  groupedByModule: Record<string, PermissionDefinition[]>;
}> {
  const res = await adminApiRequestWithMeta<
    PermissionDefinition[],
    { total: number; groupedByModule?: Record<string, PermissionDefinition[]> }
  >('/admin/permissions', { accessToken, signal });

  const grouped: Record<string, PermissionDefinition[]> = res.meta?.groupedByModule ?? {};
  if (Object.keys(grouped).length === 0) {
    for (const p of res.data) {
      if (!grouped[p.module]) grouped[p.module] = [];
      grouped[p.module]!.push(p);
    }
  }

  return { data: res.data, groupedByModule: grouped };
}

export async function fetchAdminRoles(
  accessToken: string,
  signal?: AbortSignal
): Promise<AdminRoleDetail[]> {
  return adminApiRequest<AdminRoleDetail[]>('/admin/roles', { accessToken, signal });
}

export async function createAdminRole(
  accessToken: string,
  payload: { slug: string; name: string; description?: string; permissionCodes: string[] }
): Promise<AdminRoleDetail> {
  return adminApiRequest<AdminRoleDetail>('/admin/roles', {
    method: 'POST',
    accessToken,
    includeCsrfHeader: true,
    body: payload
  });
}

export async function updateAdminRole(
  accessToken: string,
  id: string,
  payload: {
    name?: string;
    description?: string | null;
    isActive?: boolean;
    permissionCodes?: string[];
  }
) {
  return adminApiRequest<AdminRoleDetail>(`/admin/roles/${id}`, {
    method: 'PATCH',
    accessToken,
    includeCsrfHeader: true,
    body: payload
  });
}

export async function deleteAdminRole(accessToken: string, id: string) {
  return adminApiRequest<{ deleted: boolean; id: string }>(`/admin/roles/${id}`, {
    method: 'DELETE',
    accessToken,
    includeCsrfHeader: true
  });
}

// ============================================================================
// Activity Logs
// ============================================================================
export interface ActivityLogEntry {
  id: string;
  actorId: string | null;
  actorType: 'ADMIN' | 'CUSTOMER' | 'SYSTEM';
  actor: { id: string; email: string; fullName: string } | null;
  module: string;
  action: string;
  entityType: string;
  entityId: string | null;
  beforeJson: unknown;
  afterJson: unknown;
  ipAddress: string | null;
  createdAt: string;
}

export interface ActivityLogsMeta extends PaginatedMeta {
  filters: {
    modules: string[];
    actions: string[];
    actors: { id: string; fullName: string; email: string }[];
  };
}

export async function fetchAdminActivityLogs(
  accessToken: string,
  params: {
    page?: number;
    limit?: number;
    actorId?: string;
    module?: string;
    action?: string;
    dateFrom?: string;
    dateTo?: string;
    search?: string;
  } = {},
  signal?: AbortSignal
): Promise<{ data: ActivityLogEntry[]; meta: ActivityLogsMeta }> {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.actorId) qs.set('actorId', params.actorId);
  if (params.module) qs.set('module', params.module);
  if (params.action) qs.set('action', params.action);
  if (params.dateFrom) qs.set('dateFrom', params.dateFrom);
  if (params.dateTo) qs.set('dateTo', params.dateTo);
  if (params.search) qs.set('search', params.search);
  const query = qs.toString();

  const res = await adminApiRequestWithMeta<ActivityLogEntry[], ActivityLogsMeta>(
    `/admin/activity-logs${query ? `?${query}` : ''}`,
    { accessToken, signal }
  );

  return {
    data: res.data,
    meta: res.meta ?? {
      page: 1,
      limit: 25,
      total: res.data.length,
      filters: { modules: [], actions: [], actors: [] }
    }
  };
}

// ============================================================================
// Verified Customers
// ============================================================================
export interface VerifiedCustomerListItem {
  id: string;
  fullName: string | null;
  primaryPhoneE164: string | null;
  isPhoneVerified: boolean;
  email: string | null;
  isEmailVerified: boolean;
  city: string | null;
  preferredLanguage: string;
  isActive: boolean;
  privacyNoticeVersion: string | null;
  consentAcceptedAt: string | null;
  enquiriesCount: number;
  lastEnquiryAt: string | null;
  lastEnquiryReference: string | null;
  createdAt: string;
}

export interface VerifiedCustomerDetail {
  id: string;
  fullName: string | null;
  primaryPhoneE164: string | null;
  isPhoneVerified: boolean;
  email: string | null;
  isEmailVerified: boolean;
  city: string | null;
  preferredLanguage: string;
  isActive: boolean;
  privacyNoticeVersion: string | null;
  consentAcceptedAt: string | null;
  createdAt: string;
  enquiries: {
    id: string;
    referenceCode: string;
    status: string;
    priority: string;
    source: string;
    message: string | null;
    service: { id: string; slug: string; name: string };
    assignedTo: { id: string; fullName: string; email: string } | null;
    followUpsCount: number;
    notesCount: number;
    createdAt: string;
    statusHistory: {
      id: string;
      fromStatus: string | null;
      toStatus: string;
      reason: string | null;
      createdAt: string;
      changedBy: { id: string; fullName: string } | null;
    }[];
  }[];
}

export async function fetchAdminCustomers(
  accessToken: string,
  params: { page?: number; limit?: number; search?: string } = {},
  signal?: AbortSignal
): Promise<{
  data: VerifiedCustomerListItem[];
  meta: PaginatedMeta & { isolatedGuestEnquiriesCount: number };
}> {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.search) qs.set('search', params.search);
  const query = qs.toString();

  const res = await adminApiRequestWithMeta<
    VerifiedCustomerListItem[],
    PaginatedMeta & { isolatedGuestEnquiriesCount: number }
  >(`/admin/customers${query ? `?${query}` : ''}`, { accessToken, signal });

  return {
    data: res.data,
    meta: res.meta ?? { page: 1, limit: 20, total: res.data.length, isolatedGuestEnquiriesCount: 0 }
  };
}

export async function fetchAdminCustomerDetail(
  accessToken: string,
  id: string,
  signal?: AbortSignal
): Promise<VerifiedCustomerDetail> {
  return adminApiRequest<VerifiedCustomerDetail>(`/admin/customers/${id}`, {
    accessToken,
    signal
  });
}

// ============================================================================
// Website Management
// ============================================================================
export interface WebsiteWhyChooseCard {
  id: string;
  title: string;
  description: string;
  displayOrder: number;
  isVisible: boolean;
}

export interface WebsiteRunningQuote {
  id: string;
  quoteText: string;
  attribution: string;
  displayOrder: number;
  isActive: boolean;
}

export interface WebsiteContentData {
  id: string;
  key: string;
  heroTitle: string;
  heroSubtitle: string;
  heroDescription: string;
  heroImageUrl: string | null;
  tagline: string;
  whyChooseHeading: string;
  whyChooseDescription: string;
  whyChooseCards: WebsiteWhyChooseCard[];
  runningQuotes: WebsiteRunningQuote[];
  introHeading: string;
  introContent: string;
  aboutHeading: string;
  aboutContent: string;
  footerSummary: string;
  footerCopyright: string;
  publicPhone: string;
  publicEmail: string;
  publicLocation: string;
  socialLinks: {
    instagram: string;
    youtube: string;
    facebook: string;
    whatsapp: string;
  };
  visibility: {
    showHeroSection: boolean;
    showWhyChooseSection: boolean;
    showRunningQuotes: boolean;
    showIntroSection: boolean;
    showAboutSection: boolean;
    showFooterContact: boolean;
    showSocialLinks: boolean;
  };
  isPublished: boolean;
  publishedAt: string | null;
  updatedBy: { id: string; fullName: string; email: string } | null;
  updatedAt: string;
  publicSync: {
    apiEndpoint: string;
    staticHtmlBindingStatus: string;
    notice: string;
  };
}

export async function fetchAdminWebsiteContent(
  accessToken: string,
  signal?: AbortSignal
): Promise<WebsiteContentData> {
  return adminApiRequest<WebsiteContentData>('/admin/website-content', { accessToken, signal });
}

export async function updateAdminWebsiteContent(
  accessToken: string,
  payload: Partial<
    Omit<WebsiteContentData, 'id' | 'key' | 'isPublished' | 'publishedAt' | 'updatedBy' | 'updatedAt' | 'publicSync'>
  >
): Promise<WebsiteContentData> {
  return adminApiRequest<WebsiteContentData>('/admin/website-content', {
    method: 'PATCH',
    accessToken,
    includeCsrfHeader: true,
    body: payload
  });
}

export async function createWhyChooseCard(
  accessToken: string,
  payload: Omit<WebsiteWhyChooseCard, 'id'>
): Promise<WebsiteContentData> {
  return adminApiRequest<WebsiteContentData>('/admin/website-content/why-choose-cards', {
    method: 'POST',
    accessToken,
    includeCsrfHeader: true,
    body: payload
  });
}

export async function updateWhyChooseCard(
  accessToken: string,
  cardId: string,
  payload: Partial<Omit<WebsiteWhyChooseCard, 'id'>>
): Promise<WebsiteContentData> {
  return adminApiRequest<WebsiteContentData>(`/admin/website-content/why-choose-cards/${cardId}`, {
    method: 'PATCH',
    accessToken,
    includeCsrfHeader: true,
    body: payload
  });
}

export async function deleteWhyChooseCard(
  accessToken: string,
  cardId: string
): Promise<WebsiteContentData> {
  return adminApiRequest<WebsiteContentData>(`/admin/website-content/why-choose-cards/${cardId}`, {
    method: 'DELETE',
    accessToken,
    includeCsrfHeader: true
  });
}

export async function createRunningQuote(
  accessToken: string,
  payload: Omit<WebsiteRunningQuote, 'id'>
): Promise<WebsiteContentData> {
  return adminApiRequest<WebsiteContentData>('/admin/website-content/running-quotes', {
    method: 'POST',
    accessToken,
    includeCsrfHeader: true,
    body: payload
  });
}

export async function updateRunningQuote(
  accessToken: string,
  quoteId: string,
  payload: Partial<Omit<WebsiteRunningQuote, 'id'>>
): Promise<WebsiteContentData> {
  return adminApiRequest<WebsiteContentData>(`/admin/website-content/running-quotes/${quoteId}`, {
    method: 'PATCH',
    accessToken,
    includeCsrfHeader: true,
    body: payload
  });
}

export async function deleteRunningQuote(
  accessToken: string,
  quoteId: string
): Promise<WebsiteContentData> {
  return adminApiRequest<WebsiteContentData>(`/admin/website-content/running-quotes/${quoteId}`, {
    method: 'DELETE',
    accessToken,
    includeCsrfHeader: true
  });
}

export async function toggleAdminWebsitePublish(
  accessToken: string,
  isPublished: boolean
): Promise<WebsiteContentData> {
  return adminApiRequest<WebsiteContentData>('/admin/website-content/publish', {
    method: 'PATCH',
    accessToken,
    includeCsrfHeader: true,
    body: { isPublished }
  });
}

// ============================================================================
// Dashboard
// ============================================================================
export interface AdminDashboardData {
  generatedAt: string;
  enquiries: {
    total: number;
    new: number;
    assigned: number;
    contacted: number;
    inProgress: number;
    confirmed: number;
    completed: number;
    cancelled: number;
  };
  followUps: {
    overdue: number;
    upcoming: number;
    completed: number;
  };
  breakdownByService: {
    id: string;
    slug: string;
    name: string;
    status: string;
    displayOrder: number;
    enquiryCount: number;
  }[];
  summary: {
    verifiedCustomersCount: number;
    activeAdminUsersCount: number;
    totalServicesCount: number;
  };
  recentActivity: {
    id: string;
    actorType: string;
    actorName: string;
    actorEmail: string | null;
    module: string;
    action: string;
    entityType: string;
    entityId: string | null;
    createdAt: string;
  }[];
}

export async function fetchAdminDashboard(
  accessToken: string,
  signal?: AbortSignal
): Promise<AdminDashboardData> {
  return adminApiRequest<AdminDashboardData>('/admin/dashboard', { accessToken, signal });
}

// ============================================================================
// Platform Settings
// ============================================================================
export interface PlatformSettingsData {
  id: string;
  key: string;
  platformName: string;
  brandTagline: string;
  supportPhone: string;
  supportEmail: string;
  supportLocation: string;
  defaultTimezone: string;
  defaultLanguage: 'EN' | 'TA' | 'HI';
  privacyNoticeVersion: string;
  guestEnquiriesEnabled: boolean;
  enquiryReferencePrefix: string;
  updatedBy: { id: string; fullName: string; email: string } | null;
  updatedAt: string;
  safeRuntimeInfo: {
    environment: string;
    apiVersion: string;
    corsAllowedOriginsCount: number;
    adminSessionTtlDays: number;
    adminAccessTokenTtlSeconds: number;
    integrations: {
      emailProviderConfigured: boolean;
      smsOtpProviderConfigured: boolean;
      panchangamEngineConfigured: boolean;
      paymentGatewayConfigured: boolean;
    };
  };
}

export async function fetchAdminSettings(
  accessToken: string,
  signal?: AbortSignal
): Promise<PlatformSettingsData> {
  return adminApiRequest<PlatformSettingsData>('/admin/settings', { accessToken, signal });
}

export async function updateAdminSettings(
  accessToken: string,
  payload: Partial<{
    platformName: string;
    brandTagline: string;
    supportPhone: string;
    supportEmail: string;
    supportLocation: string;
    privacyNoticeVersion: string;
    defaultTimezone: string;
    defaultLanguage: 'EN' | 'TA' | 'HI';
    guestEnquiriesEnabled: boolean;
    enquiryReferencePrefix: string;
  }>
): Promise<PlatformSettingsData> {
  return adminApiRequest<PlatformSettingsData>('/admin/settings', {
    method: 'PATCH',
    accessToken,
    includeCsrfHeader: true,
    body: payload
  });
}
