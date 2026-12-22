export interface HealthResponseData {
  status: 'ok' | 'degraded';
  service: string;
  apiVersion: string;
  environment: string;
  timestamp: string;
  uptimeSeconds: number;
  database: {
    status: 'connected' | 'disconnected' | 'unconfigured';
    latencyMs?: number;
  };
}

interface ApiSuccessEnvelope<T> {
  data: T;
}

function resolveApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, '');
  if (configured) {
    return configured;
  }

  // Strictly dead-code-eliminated by Vite in production builds (import.meta.env.DEV === false)
  if (import.meta.env.DEV) {
    return 'http://localhost:4000/api/v1';
  }

  throw new Error(
    'VITE_API_BASE_URL is not configured for this production Admin Portal build.'
  );
}

export const API_BASE_URL = resolveApiBaseUrl();

export async function fetchBackendHealth(signal?: AbortSignal): Promise<HealthResponseData> {
  const response = await fetch(`${API_BASE_URL}/health`, {
    method: 'GET',
    headers: {
      Accept: 'application/json'
    },
    signal
  });

  const payload = (await response.json().catch(() => null)) as ApiSuccessEnvelope<HealthResponseData> | null;

  if (!payload || !payload.data) {
    throw new Error(`Health endpoint returned HTTP ${response.status} without a valid payload`);
  }

  return payload.data;
}
