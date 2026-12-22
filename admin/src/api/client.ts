import { API_BASE_URL } from './health';

export const ADMIN_CSRF_HEADER_NAME = 'X-Requested-With';
export const ADMIN_CSRF_HEADER_VALUE = 'DivineBharatAdmin';

export interface AdminRoleSummary {
  id: string;
  slug: string;
  name: string;
  isSystemRole: boolean;
}

export interface AdminUserProfile {
  id: string;
  email: string;
  fullName: string;
  phoneE164: string | null;
  roles: AdminRoleSummary[];
  permissions: string[];
}

export interface AdminLoginResponse {
  accessToken: string;
  expiresInSeconds: number;
  admin: AdminUserProfile;
}

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

interface ErrorEnvelope {
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
  };
}

interface DataEnvelope<T, M = unknown> {
  data: T;
  meta?: M;
}

async function parseJsonSafe(res: Response): Promise<unknown> {
  return res.json().catch(() => null);
}

export async function adminApiRequestWithMeta<T, M = Record<string, unknown>>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: unknown;
    accessToken?: string | null;
    includeCsrfHeader?: boolean;
    signal?: AbortSignal;
  } = {}
): Promise<{ data: T; meta?: M }> {
  const headers: Record<string, string> = {
    Accept: 'application/json'
  };

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.accessToken) {
    headers['Authorization'] = `Bearer ${options.accessToken}`;
  }
  if (options.includeCsrfHeader) {
    headers[ADMIN_CSRF_HEADER_NAME] = ADMIN_CSRF_HEADER_VALUE;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: options.method ?? 'GET',
    credentials: 'include',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    signal: options.signal
  });

  const payload = await parseJsonSafe(response);

  if (!response.ok) {
    const errBody = payload as ErrorEnvelope | null;
    throw new ApiClientError(
      response.status,
      errBody?.error?.code ?? 'REQUEST_FAILED',
      errBody?.error?.message ?? `Request failed with HTTP ${response.status}`,
      errBody?.error?.details
    );
  }

  const dataBody = payload as DataEnvelope<T, M> | null;
  if (!dataBody || dataBody.data === undefined) {
    throw new ApiClientError(500, 'INVALID_RESPONSE', 'Server returned an unexpected response');
  }

  return { data: dataBody.data, meta: dataBody.meta };
}

export async function adminApiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: unknown;
    accessToken?: string | null;
    includeCsrfHeader?: boolean;
    signal?: AbortSignal;
  } = {}
): Promise<T> {
  const res = await adminApiRequestWithMeta<T>(path, options);
  return res.data;
}

export async function loginAdminApi(email: string, password: string): Promise<AdminLoginResponse> {
  return adminApiRequest<AdminLoginResponse>('/admin/auth/login', {
    method: 'POST',
    body: { email, password },
    includeCsrfHeader: true
  });
}

export async function refreshAdminSessionApi(signal?: AbortSignal): Promise<AdminLoginResponse> {
  return adminApiRequest<AdminLoginResponse>('/admin/auth/refresh', {
    method: 'POST',
    includeCsrfHeader: true,
    signal
  });
}

export async function logoutAdminApi(): Promise<void> {
  await adminApiRequest<{ loggedOut: boolean }>('/admin/auth/logout', {
    method: 'POST',
    includeCsrfHeader: true
  });
}
