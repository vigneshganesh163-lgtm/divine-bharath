import { adminApiRequest, adminApiRequestWithMeta } from './client';

export type EnquiryStatus =
  | 'NEW'
  | 'ASSIGNED'
  | 'CONTACTED'
  | 'IN_PROGRESS'
  | 'CONFIRMED'
  | 'COMPLETED'
  | 'CANCELLED';

export type EnquiryPriority = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
export type FollowUpChannel = 'CALL' | 'WHATSAPP' | 'EMAIL' | 'INTERNAL_NOTE';
export type FollowUpOutcome =
  | 'CONNECTED'
  | 'NO_ANSWER'
  | 'CALLBACK_REQUESTED'
  | 'INFO_SENT'
  | 'CONFIRMED'
  | 'DECLINED';

export interface EnquiryAssigneeOption {
  id: string;
  fullName: string;
  email: string;
}

export interface EnquiryListItem {
  id: string;
  referenceCode: string;
  service: { id: string; slug: string; name: string };
  isGuestEnquiry: boolean;
  contactVerificationStatus: string;
  guestContact: {
    fullName: string | null;
    phoneE164: string | null;
    email: string | null;
    city: string | null;
  } | null;
  customer: {
    id: string;
    fullName: string | null;
    primaryPhoneE164: string | null;
    isPhoneVerified: boolean;
    email: string | null;
    city?: string | null;
  } | null;
  source: string;
  preferredLanguage: string;
  message: string | null;
  status: EnquiryStatus;
  priority: EnquiryPriority;
  assignedTo: EnquiryAssigneeOption | null;
  hasAstrologyDetails: boolean;
  hasYogaWellnessDetails: boolean;
  followUpsCount: number;
  notesCount: number;
  nextFollowUpAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EnquiryDetail extends Omit<EnquiryListItem, 'hasAstrologyDetails' | 'hasYogaWellnessDetails' | 'followUpsCount' | 'notesCount'> {
  lastContactedAt: string | null;
  closedAt: string | null;
  astrologyDetails: {
    consultationType: string | null;
    birthDate: string;
    birthTime: string | null;
    birthPlace: string;
    requestDescription: string | null;
  } | null;
  astrologyDetailsRestricted: boolean;
  yogaWellnessDetails: {
    requestedProgram: string;
    preferredSchedule: string;
    enquiryDescription: string | null;
  } | null;
  statusHistory: {
    id: string;
    fromStatus: EnquiryStatus | null;
    toStatus: EnquiryStatus;
    reason: string | null;
    createdAt: string;
    changedBy: EnquiryAssigneeOption | null;
  }[];
  internalNotes: {
    id: string;
    note: string;
    createdAt: string;
    author: EnquiryAssigneeOption;
  }[];
  followUps: {
    id: string;
    channel: FollowUpChannel;
    outcome: FollowUpOutcome;
    notes: string;
    nextFollowUpAt: string | null;
    isCompleted: boolean;
    completedAt: string | null;
    createdAt: string;
    author: EnquiryAssigneeOption;
  }[];
}

export interface FollowUpQueueItem {
  id: string;
  enquiryId: string;
  channel: FollowUpChannel;
  outcome: FollowUpOutcome;
  notes: string;
  nextFollowUpAt: string | null;
  isCompleted: boolean;
  completedAt: string | null;
  isOverdue: boolean;
  createdAt: string;
  author: EnquiryAssigneeOption;
  enquiry: {
    id: string;
    referenceCode: string;
    status: EnquiryStatus;
    service: { id: string; slug: string; name: string };
    isGuestEnquiry: boolean;
    contactName: string | null;
    contactPhoneE164: string | null;
  };
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
}

export interface FollowUpMeta extends PaginationMeta {
  summary: {
    overdueCount: number;
    upcomingCount: number;
    completedCount: number;
  };
}

export interface CreateEnquiryPayload {
  serviceSlug: string;
  guestFullName: string;
  guestPhoneE164: string;
  guestEmail?: string;
  guestCity?: string;
  preferredLanguage: 'EN' | 'TA' | 'HI';
  source: 'WEBSITE' | 'WHATSAPP' | 'PHONE' | 'ADMIN';
  priority: EnquiryPriority;
  message?: string;
  astrologyDetails?: {
    consultationType?: string;
    birthDate: string;
    birthTime?: string;
    birthPlace: string;
    requestDescription?: string;
  };
  yogaWellnessDetails?: {
    requestedProgram: string;
    preferredSchedule: string;
    enquiryDescription?: string;
  };
}

export async function fetchAdminEnquiries(
  accessToken: string,
  params: {
    page?: number;
    limit?: number;
    search?: string;
    serviceSlug?: string;
    status?: string;
    dateFrom?: string;
    dateTo?: string;
  },
  signal?: AbortSignal
): Promise<{ data: EnquiryListItem[]; meta: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.search) qs.set('search', params.search);
  if (params.serviceSlug) qs.set('serviceSlug', params.serviceSlug);
  if (params.status) qs.set('status', params.status);
  if (params.dateFrom) qs.set('dateFrom', params.dateFrom);
  if (params.dateTo) qs.set('dateTo', params.dateTo);

  const query = qs.toString();
  const res = await adminApiRequestWithMeta<EnquiryListItem[], PaginationMeta>(
    `/admin/enquiries${query ? `?${query}` : ''}`,
    { accessToken, signal }
  );
  return {
    data: res.data,
    meta: res.meta ?? { page: 1, limit: 20, total: res.data.length }
  };
}

export async function fetchAdminEnquiryById(
  accessToken: string,
  id: string,
  signal?: AbortSignal
): Promise<EnquiryDetail> {
  return adminApiRequest<EnquiryDetail>(`/admin/enquiries/${id}`, { accessToken, signal });
}

export async function fetchEnquiryAssignees(
  accessToken: string,
  signal?: AbortSignal
): Promise<EnquiryAssigneeOption[]> {
  return adminApiRequest<EnquiryAssigneeOption[]>('/admin/enquiries/assignees', {
    accessToken,
    signal
  });
}

export async function createAdminEnquiry(
  accessToken: string,
  payload: CreateEnquiryPayload
): Promise<{ id: string; referenceCode: string }> {
  return adminApiRequest<{ id: string; referenceCode: string }>('/admin/enquiries', {
    method: 'POST',
    accessToken,
    body: payload
  });
}

export async function updateEnquiryStatus(
  accessToken: string,
  id: string,
  payload: { status: EnquiryStatus; priority?: EnquiryPriority; reason?: string }
): Promise<void> {
  await adminApiRequest(`/admin/enquiries/${id}/status`, {
    method: 'PATCH',
    accessToken,
    body: payload
  });
}

export async function assignEnquiry(
  accessToken: string,
  id: string,
  assignedToId: string | null
): Promise<void> {
  await adminApiRequest(`/admin/enquiries/${id}/assign`, {
    method: 'PATCH',
    accessToken,
    body: { assignedToId }
  });
}

export async function addEnquiryNote(
  accessToken: string,
  id: string,
  note: string
): Promise<void> {
  await adminApiRequest(`/admin/enquiries/${id}/notes`, {
    method: 'POST',
    accessToken,
    body: { note }
  });
}

export async function fetchAdminFollowUps(
  accessToken: string,
  params: { page?: number; limit?: number; bucket?: 'all' | 'overdue' | 'upcoming' | 'completed' },
  signal?: AbortSignal
): Promise<{ data: FollowUpQueueItem[]; meta: FollowUpMeta }> {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.bucket) qs.set('bucket', params.bucket);

  const query = qs.toString();
  const res = await adminApiRequestWithMeta<FollowUpQueueItem[], FollowUpMeta>(
    `/admin/follow-ups${query ? `?${query}` : ''}`,
    { accessToken, signal }
  );
  return {
    data: res.data,
    meta: res.meta ?? {
      page: 1,
      limit: 20,
      total: res.data.length,
      summary: { overdueCount: 0, upcomingCount: 0, completedCount: 0 }
    }
  };
}

export async function createEnquiryFollowUp(
  accessToken: string,
  enquiryId: string,
  payload: {
    channel: FollowUpChannel;
    outcome: FollowUpOutcome;
    notes: string;
    nextFollowUpAt?: string | null;
  }
): Promise<void> {
  await adminApiRequest(`/admin/enquiries/${enquiryId}/follow-ups`, {
    method: 'POST',
    accessToken,
    body: payload
  });
}

export async function updateFollowUp(
  accessToken: string,
  followUpId: string,
  payload: { isCompleted?: boolean; notes?: string; nextFollowUpAt?: string | null }
): Promise<void> {
  await adminApiRequest(`/admin/follow-ups/${followUpId}`, {
    method: 'PATCH',
    accessToken,
    body: payload
  });
}
