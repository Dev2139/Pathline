import type { ApiResponse, PortalAudience } from '@pathline/shared-types';

export interface ApiClientConfig {
  baseUrl: string;
  portal: PortalAudience;
  getAccessToken?: () => string | null;
}

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly correlationId?: string;

  constructor(message: string, status: number, code: string, correlationId?: string) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.correlationId = correlationId;
  }
}

export function createApiClient(config: ApiClientConfig) {
  async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers = new Headers(init.headers);
    headers.set('Content-Type', 'application/json');
    headers.set('X-Portal-Audience', config.portal);

    const token = config.getAccessToken?.();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    const res = await fetch(`${config.baseUrl}${path}`, {
      ...init,
      headers,
      credentials: 'include',
    });

    const payload = (await res.json()) as ApiResponse<T>;
    if (!res.ok || !payload.success) {
      const errorPayload = !payload.success ? payload.error : undefined;
      throw new ApiClientError(
        errorPayload?.message ?? `Request failed with status ${res.status}`,
        res.status,
        errorPayload?.code ?? 'HTTP_ERROR',
        payload.meta?.correlationId,
      );
    }

    return payload.data;
  }

  return {
    get: <T>(path: string, init?: RequestInit) => request<T>(path, { ...init, method: 'GET' }),
    post: <T>(path: string, body?: unknown, init?: RequestInit) =>
      request<T>(path, { ...init, method: 'POST', body: body ? JSON.stringify(body) : undefined }),
    patch: <T>(path: string, body?: unknown, init?: RequestInit) =>
      request<T>(path, { ...init, method: 'PATCH', body: body ? JSON.stringify(body) : undefined }),
    delete: <T>(path: string, init?: RequestInit) =>
      request<T>(path, { ...init, method: 'DELETE' }),
  };
}
