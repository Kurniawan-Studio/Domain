export type BackendStatus = 'checking' | 'online' | 'offline';

interface HealthResponse {
  status: 'ok' | 'degraded';
  service: string;
}

const REQUEST_TIMEOUT_MS = 2_500;

export async function checkBackendHealth(): Promise<BackendStatus> {
  const controller = new AbortController();
  const timeout = globalThis.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${apiBaseUrl()}/api/health`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    if (!response.ok) {
      return 'offline';
    }

    const health = (await response.json()) as Partial<HealthResponse>;
    return health.status === 'ok' ? 'online' : 'offline';
  } catch {
    return 'offline';
  } finally {
    globalThis.clearTimeout(timeout);
  }
}

function apiBaseUrl(): string {
  const configuredBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();
  return configuredBaseUrl ? configuredBaseUrl.replace(/\/$/, '') : '';
}
