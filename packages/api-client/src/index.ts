import type { ApiResponse, PortalAudience } from '@pathline/shared-types';

export interface ApiClientConfig {
  baseUrl: string;
  portal: PortalAudience;
  getAccessToken?: () => string | null;
  onRefreshToken?: () => Promise<string | null>;
  onAuthFailure?: () => void;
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

function getUserFacingErrorMessage(status: number, fallback?: string): string {
  if (status === 401) return fallback || 'Invalid email address, mobile number or password.';
  if (status === 403) return fallback || 'You do not have permission to access this service.';
  if (status === 404) return fallback || 'The requested service could not be found.';
  if (status === 429) return fallback || 'Too many requests. Please wait a moment and try again.';
  if (status >= 500) return 'The Pathline server is temporarily unavailable. Please try again shortly.';
  return fallback || 'Something went wrong. Please try again.';
}

async function readResponsePayload(res: Response): Promise<unknown> {
  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  const text = await res.text();
  if (!text) return null;

  const looksJson = contentType.includes('application/json') || contentType.includes('+json');
  if (looksJson) {
    try {
      return JSON.parse(text) as unknown;
    } catch {
      return null;
    }
  }

  const trimmed = text.trim();
  if ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
    try {
      return JSON.parse(trimmed) as unknown;
    } catch {
      return null;
    }
  }

  return null;
}

export function createApiClient(config: ApiClientConfig) {
  let inflightRefresh: Promise<string | null> | null = null;

  async function tryRefresh(): Promise<string | null> {
    if (!config.onRefreshToken) return null;
    if (!inflightRefresh) {
      inflightRefresh = config.onRefreshToken().finally(() => {
        inflightRefresh = null;
      });
    }
    return inflightRefresh;
  }

  async function request<T>(path: string, init: RequestInit = {}, isRetry = false): Promise<T> {
    const headers = new Headers(init.headers);
    if (!headers.has('Content-Type') && !(init.body instanceof FormData)) {
      headers.set('Content-Type', 'application/json');
    }
    headers.set('X-Portal-Audience', config.portal);

    const token = config.getAccessToken?.();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    let res: Response;
    try {
      res = await fetch(`${config.baseUrl}${path}`, {
        ...init,
        headers,
        credentials: 'include',
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw new ApiClientError('The request timed out. Please try again.', 0, 'REQUEST_TIMEOUT');
      }
      throw new ApiClientError(
        'Unable to connect to Pathline. Please check your internet connection and try again.',
        0,
        'NETWORK_ERROR',
      );
    }

    const payload = (await readResponsePayload(res)) as ApiResponse<T> | null;
    const parsed = payload && typeof payload === 'object' ? (payload as Partial<ApiResponse<T>>) : null;
    const successPayload = parsed?.success === true ? (parsed as Extract<ApiResponse<T>, { success: true }>) : null;
    const errorPayload = parsed?.success === false ? (parsed as Extract<ApiResponse<T>, { success: false }>) : null;

    const isAuthEndpoint =
      path.startsWith('/auth/login') ||
      path.startsWith('/auth/verify-mfa') ||
      path.startsWith('/auth/refresh') ||
      path.startsWith('/auth/send-otp') ||
      path.startsWith('/auth/resend-otp') ||
      path.startsWith('/auth/verify-otp') ||
      path.startsWith('/auth/register');

    if (!res.ok || !successPayload) {
      if (res.status === 401 && !isRetry && !isAuthEndpoint && config.onRefreshToken) {
        const nextToken = await tryRefresh();
        if (nextToken) {
          return request<T>(path, init, true);
        }
      }
      if (res.status === 401 && !isAuthEndpoint && config.onAuthFailure) {
        config.onAuthFailure();
      }
      const message = errorPayload?.error?.message || getUserFacingErrorMessage(res.status);
      throw new ApiClientError(
        message,
        res.status,
        errorPayload?.error?.code ?? (res.status >= 500 ? 'SERVER_ERROR' : 'HTTP_ERROR'),
        (errorPayload?.meta as { correlationId?: string } | undefined)?.correlationId,
      );
    }

    return successPayload.data;
  }

  return {
    get: <T>(path: string, init?: RequestInit) => request<T>(path, { ...init, method: 'GET' }),
    post: <T>(path: string, body?: unknown, init?: RequestInit) =>
      request<T>(path, { ...init, method: 'POST', body: body ? JSON.stringify(body) : undefined }),
    put: <T>(path: string, body?: unknown, init?: RequestInit) =>
      request<T>(path, { ...init, method: 'PUT', body: body ? JSON.stringify(body) : undefined }),
    patch: <T>(path: string, body?: unknown, init?: RequestInit) =>
      request<T>(path, { ...init, method: 'PATCH', body: body ? JSON.stringify(body) : undefined }),
    delete: <T>(path: string, init?: RequestInit) =>
      request<T>(path, { ...init, method: 'DELETE' }),
  };
}

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function generatePkceVerifier(): string {
  const bytes = new Uint8Array(48);
  crypto.getRandomValues(bytes);
  return base64UrlEncode(bytes);
}

export async function derivePkceChallenge(verifier: string): Promise<string> {
  const encoded = new TextEncoder().encode(verifier);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return base64UrlEncode(new Uint8Array(digest));
}

export function validateSafeRedirectPath(raw: string | null | undefined, fallback = '/'): string {
  if (!raw || typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return fallback;
  }
  return trimmed;
}
