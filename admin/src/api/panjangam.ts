import { adminApiRequest, adminApiRequestWithMeta } from './client';

export interface BilingualLabel {
  en: string;
  ta: string;
}

export interface TimeWindow {
  startUtc: string;
  endUtc: string;
  startLocalHHMM: string;
  endLocalHHMM: string;
}

export interface LimbTransition {
  index: number;
  label: BilingualLabel;
  paksha?: BilingualLabel;
  startsAtUtc: string | null;
  endsAtUtc: string;
  endsAtLocalHHMM: string;
  endsOnNextLocalDate: boolean;
}

export interface PanjangamLimb {
  index: number;
  label: BilingualLabel;
  paksha?: BilingualLabel;
  endsAtUtc: string;
  endsAtLocalHHMM: string;
  endsOnNextLocalDate: boolean;
  transitions: LimbTransition[];
}

export interface PanjangamPayload {
  schemaVersion: 1;
  dateLocal: string;
  timezone: string;
  calculationProfile: string;
  ayanamsa: {
    name: string;
    degreesAtSunrise: number;
  };
  horizonConvention: string;
  vara: {
    index: number;
    label: BilingualLabel;
    sanskrit: string;
  };
  sunrise: {
    utc: string;
    localHHMM: string;
    localDateTime: string;
  };
  sunset: {
    utc: string;
    localHHMM: string;
    localDateTime: string;
  };
  nextSunriseUtc: string;
  tithi: PanjangamLimb;
  nakshatra: PanjangamLimb;
  yoga: PanjangamLimb;
  karana: PanjangamLimb;
  timings: {
    rahuKalam: TimeWindow;
    yamagandam: TimeWindow;
    gulikai: TimeWindow;
  };
  provenance: {
    engineName: string;
    engineVersion: string;
    ephemerisVersion: string;
    calculatedAtUtc: string;
  };
  deferredFieldsNotice: string[];
}

export interface AdminPanjangamLocation {
  id: string;
  code: string;
  nameEn: string;
  nameTa: string;
  state: string;
  countryCode: string;
  latitude: number;
  longitude: number;
  elevationMeters: number;
  timezone: string;
  isActive: boolean;
  displayOrder: number;
}

export interface AdminPanjangamActor {
  id: string;
  fullName: string;
  email: string;
}

export interface AdminPanjangamDraftItem {
  resultId: string;
  date: string;
  calculationProfile: string;
  status: 'SUCCEEDED' | 'FAILED';
  engineName: string;
  engineVersion: string;
  ephemerisVersion: string;
  fencingToken: string;
  triggerSource: string;
  triggeredBy: AdminPanjangamActor | null;
  calculatedAt: string;
  location: AdminPanjangamLocation;
  summary: {
    vara: { index: number; label: BilingualLabel; sanskrit: string };
    sunriseLocalHHMM: string;
    sunsetLocalHHMM: string;
    tithi: BilingualLabel;
    nakshatra: BilingualLabel;
    yoga: BilingualLabel;
    karana: BilingualLabel;
    rahuKalam: TimeWindow;
  };
}

export interface AdminPanjangamPublicationListItem {
  id: string;
  date: string;
  calculationProfile: string;
  version: number;
  lastAppliedFencingToken: string;
  publishedAt: string;
  updatedAt: string;
  isOverridden: boolean;
  location: AdminPanjangamLocation;
  activeResult: {
    id: string;
    engineName: string;
    engineVersion: string;
    ephemerisVersion: string;
    status: 'SUCCEEDED' | 'FAILED';
    fencingToken: string;
    calculatedAt: string;
  };
  summary: {
    vara: { index: number; label: BilingualLabel; sanskrit: string };
    sunriseLocalHHMM: string;
    sunsetLocalHHMM: string;
    tithi: BilingualLabel;
    nakshatra: BilingualLabel;
    yoga: BilingualLabel;
    karana: BilingualLabel;
    rahuKalam: TimeWindow;
  };
  activeOverride: {
    id: string;
    reason: string;
    createdAt: string;
    createdBy: AdminPanjangamActor | null;
  } | null;
}

export interface AdminPanjangamPublicationDetail {
  id: string;
  date: string;
  calculationProfile: string;
  version: number;
  lastAppliedFencingToken: string;
  publishedAt: string;
  updatedAt: string;
  isOverridden: boolean;
  location: AdminPanjangamLocation;
  effectivePayload: PanjangamPayload;
  editorialNote: { en: string | null; ta: string | null } | null;
  baseCalculatedPayload: PanjangamPayload;
  activeResultId: string;
  activeOverride: {
    id: string;
    status: 'APPROVED' | 'REVERTED';
    reason: string;
    overridePayload: Record<string, unknown>;
    createdAt: string;
    createdBy: AdminPanjangamActor | null;
  } | null;
  calculationHistory: Array<{
    id: string;
    status: 'SUCCEEDED' | 'FAILED';
    engineName: string;
    engineVersion: string;
    ephemerisVersion: string;
    fencingToken: string;
    triggerSource: string;
    triggeredBy: AdminPanjangamActor | null;
    adminRequestId: string | null;
    errorCode: string | null;
    errorMessage: string | null;
    calculatedAt: string;
    isActive: boolean;
  }>;
  overrides: Array<{
    id: string;
    status: 'APPROVED' | 'REVERTED';
    reason: string;
    overridePayload: Record<string, unknown>;
    createdAt: string;
    createdBy: AdminPanjangamActor | null;
    revertedAt: string | null;
    revertedReason: string | null;
    revertedBy: AdminPanjangamActor | null;
  }>;
  events: Array<{
    id: string;
    eventType: 'AUTO_PUBLISHED' | 'ADMIN_PROMOTED' | 'OVERRIDE_ACTIVATED' | 'OVERRIDE_REVERTED';
    previousResultId: string | null;
    newResultId: string;
    previousOverrideId: string | null;
    newOverrideId: string | null;
    actorType: string;
    actor: AdminPanjangamActor | null;
    reason: string | null;
    fencingToken: string | null;
    publicationVersion: number;
    createdAt: string;
  }>;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export async function fetchAdminPanjangamLocations(
  accessToken: string,
  signal?: AbortSignal
): Promise<AdminPanjangamLocation[]> {
  return adminApiRequest<AdminPanjangamLocation[]>('/admin/panjangam/locations', {
    accessToken,
    signal
  });
}

export async function fetchAdminPanjangamDrafts(
  accessToken: string,
  params: {
    locationCode?: string;
    fromDate?: string;
    toDate?: string;
    page?: number;
    pageSize?: number;
  },
  signal?: AbortSignal
): Promise<{ data: AdminPanjangamDraftItem[]; meta?: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params.locationCode) qs.set('locationCode', params.locationCode);
  if (params.fromDate) qs.set('fromDate', params.fromDate);
  if (params.toDate) qs.set('toDate', params.toDate);
  if (params.page) qs.set('page', String(params.page));
  if (params.pageSize) qs.set('pageSize', String(params.pageSize));
  const query = qs.toString();

  return adminApiRequestWithMeta<AdminPanjangamDraftItem[], PaginationMeta>(
    `/admin/panjangam/drafts${query ? `?${query}` : ''}`,
    { accessToken, signal }
  );
}

export async function publishPanjangamDraftResult(
  accessToken: string,
  resultId: string,
  body: { reason: string }
): Promise<Record<string, unknown>> {
  return adminApiRequest<Record<string, unknown>>(`/admin/panjangam/results/${resultId}/publish`, {
    method: 'POST',
    accessToken,
    includeCsrfHeader: true,
    body
  });
}

export async function fetchAdminPanjangamPublications(
  accessToken: string,
  params: {
    locationCode?: string;
    fromDate?: string;
    toDate?: string;
    overriddenOnly?: boolean;
    page?: number;
    pageSize?: number;
  },
  signal?: AbortSignal
): Promise<{ data: AdminPanjangamPublicationListItem[]; meta?: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params.locationCode) qs.set('locationCode', params.locationCode);
  if (params.fromDate) qs.set('fromDate', params.fromDate);
  if (params.toDate) qs.set('toDate', params.toDate);
  if (params.overriddenOnly) qs.set('overriddenOnly', 'true');
  if (params.page) qs.set('page', String(params.page));
  if (params.pageSize) qs.set('pageSize', String(params.pageSize));
  const query = qs.toString();

  return adminApiRequestWithMeta<AdminPanjangamPublicationListItem[], PaginationMeta>(
    `/admin/panjangam/publications${query ? `?${query}` : ''}`,
    { accessToken, signal }
  );
}

export async function fetchAdminPanjangamPublicationDetail(
  accessToken: string,
  id: string,
  signal?: AbortSignal
): Promise<AdminPanjangamPublicationDetail> {
  return adminApiRequest<AdminPanjangamPublicationDetail>(`/admin/panjangam/publications/${id}`, {
    accessToken,
    signal
  });
}

export async function triggerPanjangamRecalculate(
  accessToken: string,
  body:
    | {
        mode: 'SINGLE';
        date: string;
        locationCode: string;
        force?: boolean;
        adminRequestId?: string;
        reason?: string;
      }
    | {
        mode: 'ROLLING_WINDOW';
        daysBack?: number;
        daysAhead?: number;
        locationCode?: string;
        force?: boolean;
        reason?: string;
      }
): Promise<Record<string, unknown>> {
  return adminApiRequest<Record<string, unknown>>('/admin/panjangam/recalculate', {
    method: 'POST',
    accessToken,
    includeCsrfHeader: true,
    body
  });
}

export async function promotePanjangamResult(
  accessToken: string,
  publicationId: string,
  body: {
    resultId: string;
    expectedVersion: number;
    reason: string;
    allowHistoricalRollback?: boolean;
  }
): Promise<Record<string, unknown>> {
  return adminApiRequest<Record<string, unknown>>(
    `/admin/panjangam/publications/${publicationId}/promote`,
    {
      method: 'POST',
      accessToken,
      includeCsrfHeader: true,
      body
    }
  );
}

export async function activatePanjangamOverride(
  accessToken: string,
  publicationId: string,
  body: {
    expectedVersion: number;
    reason: string;
    overridePayload: Record<string, unknown>;
  }
): Promise<Record<string, unknown>> {
  return adminApiRequest<Record<string, unknown>>(
    `/admin/panjangam/publications/${publicationId}/overrides`,
    {
      method: 'POST',
      accessToken,
      includeCsrfHeader: true,
      body
    }
  );
}

export async function revertPanjangamOverride(
  accessToken: string,
  publicationId: string,
  body: {
    expectedVersion: number;
    reason: string;
  }
): Promise<Record<string, unknown>> {
  return adminApiRequest<Record<string, unknown>>(
    `/admin/panjangam/publications/${publicationId}/overrides/revert`,
    {
      method: 'POST',
      accessToken,
      includeCsrfHeader: true,
      body
    }
  );
}
