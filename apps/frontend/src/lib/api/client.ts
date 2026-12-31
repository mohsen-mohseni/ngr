import { ApiError, NETWORK_ERROR_CODE, toApiError } from './errors';
import { buildQuery, type QueryParams } from './query';

export const API_BASE = '/api/v1';

const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface RequestOptions {
  method?: HttpMethod;
  query?: QueryParams;
  /** JSON body; ignored when `form` is given. */
  body?: unknown;
  /** Multipart body. */
  form?: FormData;
  signal?: AbortSignal;
  /** Internal: prevents infinite refresh loops. */
  skipRefresh?: boolean;
}

export function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const prefix = `${name}=`;
  for (const part of document.cookie.split(';')) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) return decodeURIComponent(trimmed.slice(prefix.length));
  }
  return null;
}

function currentLocale(): string {
  if (typeof document === 'undefined') return 'fa';
  return document.documentElement.lang || 'fa';
}

let refreshInFlight: Promise<boolean> | null = null;

/** Calls POST /auth/refresh once for all concurrent callers. Resolves true on success. */
export function refreshSession(): Promise<boolean> {
  if (!refreshInFlight) {
    refreshInFlight = fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: buildHeaders('POST', false),
    })
      .then((r) => r.ok)
      .catch(() => false)
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

function buildHeaders(method: string, json: boolean): Headers {
  const headers = new Headers({ Accept: 'application/json', 'Accept-Language': currentLocale() });
  if (json) headers.set('Content-Type', 'application/json');
  if (UNSAFE_METHODS.has(method)) {
    const csrf = readCookie('csrf_token');
    if (csrf) headers.set('X-CSRF-Token', csrf);
  }
  return headers;
}

export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const method = options.method ?? 'GET';
  const isJson = options.form === undefined && options.body !== undefined;
  const init: RequestInit = {
    method,
    credentials: 'include',
    headers: buildHeaders(method, isJson),
    body: options.form ?? (isJson ? JSON.stringify(options.body) : undefined),
    signal: options.signal,
  };

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}${buildQuery(options.query)}`, init);
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e;
    throw new ApiError(0, NETWORK_ERROR_CODE, 'Network error');
  }

  if (response.status === 401 && !options.skipRefresh && !path.startsWith('/auth/refresh')) {
    const refreshed = await refreshSession();
    if (refreshed) return apiFetch<T>(path, { ...options, skipRefresh: true });
  }

  if (!response.ok) throw await toApiError(response);
  if (response.status === 204) return undefined as T;
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export const api = {
  get: <T>(path: string, query?: QueryParams, signal?: AbortSignal) => apiFetch<T>(path, { query, signal }),
  post: <T>(path: string, body?: unknown) => apiFetch<T>(path, { method: 'POST', body: body ?? {} }),
  put: <T>(path: string, body: unknown) => apiFetch<T>(path, { method: 'PUT', body }),
  patch: <T>(path: string, body: unknown) => apiFetch<T>(path, { method: 'PATCH', body }),
  delete: <T = void>(path: string) => apiFetch<T>(path, { method: 'DELETE' }),
  upload: <T>(path: string, form: FormData) => apiFetch<T>(path, { method: 'POST', form }),
};

/** URL usable in <a href> for authenticated downloads (cookies are sent automatically). */
export function documentDownloadUrl(id: number): string {
  return `${API_BASE}/documents/${id}/download`;
}
