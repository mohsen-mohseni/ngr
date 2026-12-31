import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api, readCookie, refreshSession } from './client';
import { ApiError } from './errors';
import { buildQuery } from './query';

function json(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const fetchMock = vi.fn<typeof fetch>();

function calls() {
  return fetchMock.mock.calls.map(([url, init]) => ({
    url: String(url),
    method: init?.method ?? 'GET',
    headers: new Headers(init?.headers),
  }));
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  document.documentElement.lang = 'fa';
  document.cookie = 'csrf_token=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('buildQuery', () => {
  it('skips empty values and repeats array keys', () => {
    expect(buildQuery({ q: 'ml', page: 2, empty: '', none: null, skip: undefined, open_only: false, ids: [1, 2] })).toBe(
      '?q=ml&page=2&open_only=false&ids=1&ids=2',
    );
    expect(buildQuery({})).toBe('');
  });
});

describe('readCookie', () => {
  it('reads and decodes a cookie value', () => {
    document.cookie = 'csrf_token=a%2Bb; path=/';
    expect(readCookie('csrf_token')).toBe('a+b');
    expect(readCookie('missing')).toBeNull();
  });
});

describe('apiFetch headers', () => {
  it('sends credentials, Accept-Language and no CSRF header on GET', async () => {
    document.cookie = 'csrf_token=tok123; path=/';
    document.documentElement.lang = 'en';
    fetchMock.mockResolvedValueOnce(json(200, { ok: true }));

    await expect(api.get('/catalog', { kind: 'package' })).resolves.toEqual({ ok: true });

    const [call] = calls();
    expect(call?.url).toBe('/api/v1/catalog?kind=package');
    expect(fetchMock.mock.calls[0]?.[1]?.credentials).toBe('include');
    expect(call?.headers.get('Accept-Language')).toBe('en');
    expect(call?.headers.get('X-CSRF-Token')).toBeNull();
  });

  it('adds X-CSRF-Token from the csrf_token cookie on unsafe methods', async () => {
    document.cookie = 'csrf_token=tok123; path=/';
    fetchMock.mockResolvedValue(json(200, {}));

    await api.post('/orders', { items: [] });
    await api.put('/me/profile', {});
    await api.patch('/auth/me', {});
    await api.delete('/me/saved/1');

    for (const call of calls()) {
      expect(call.headers.get('X-CSRF-Token')).toBe('tok123');
    }
    expect(calls()[0]?.headers.get('Content-Type')).toBe('application/json');
  });

  it('does not set a JSON content type for multipart uploads', async () => {
    fetchMock.mockResolvedValueOnce(json(201, { id: 1 }));
    const form = new FormData();
    form.set('title', 'CV');
    await api.upload('/documents', form);
    expect(calls()[0]?.headers.get('Content-Type')).toBeNull();
    expect(fetchMock.mock.calls[0]?.[1]?.body).toBe(form);
  });

  it('returns undefined for 204 responses', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(api.post('/auth/logout')).resolves.toBeUndefined();
  });
});

describe('401 handling', () => {
  it('refreshes once and retries the original request', async () => {
    fetchMock
      .mockResolvedValueOnce(json(401, { error: { code: 'not_authenticated', message: 'x', details: [] } }))
      .mockResolvedValueOnce(json(200, { user: {} })) // POST /auth/refresh
      .mockResolvedValueOnce(json(200, { id: 7 }));

    await expect(api.get('/auth/me')).resolves.toEqual({ id: 7 });

    expect(calls().map((c) => `${c.method} ${c.url}`)).toEqual([
      'GET /api/v1/auth/me',
      'POST /api/v1/auth/refresh',
      'GET /api/v1/auth/me',
    ]);
  });

  it('sends the CSRF header on the refresh call', async () => {
    document.cookie = 'csrf_token=tok123; path=/';
    fetchMock.mockResolvedValueOnce(json(200, {}));
    await expect(refreshSession()).resolves.toBe(true);
    expect(calls()[0]?.headers.get('X-CSRF-Token')).toBe('tok123');
  });

  it('throws the 401 as an ApiError when the refresh fails, without looping', async () => {
    fetchMock
      .mockResolvedValueOnce(json(401, { error: { code: 'not_authenticated', message: 'Please log in', details: [] } }))
      .mockResolvedValueOnce(json(401)); // refresh rejected

    const error = await api.get('/me/profile').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(401);
    expect((error as ApiError).code).toBe('not_authenticated');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('retries at most once even if the retried request is also 401', async () => {
    fetchMock
      .mockResolvedValueOnce(json(401))
      .mockResolvedValueOnce(json(200, {}))
      .mockResolvedValueOnce(json(401));

    await expect(api.get('/orders')).rejects.toBeInstanceOf(ApiError);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('shares one refresh between concurrent 401 responses', async () => {
    let resolveRefresh: (r: Response) => void = () => undefined;
    fetchMock.mockImplementation((input) => {
      const url = String(input);
      if (url.endsWith('/auth/refresh')) return new Promise<Response>((r) => (resolveRefresh = r));
      const retried = fetchMock.mock.calls.filter(([u]) => String(u) === url).length > 1;
      return Promise.resolve(retried ? json(200, { url }) : json(401));
    });

    const a = api.get('/orders');
    const b = api.get('/sessions');
    await vi.waitFor(() => expect(calls().filter((c) => c.url.endsWith('/auth/refresh'))).toHaveLength(1));
    resolveRefresh(json(200, {}));

    await expect(Promise.all([a, b])).resolves.toEqual([{ url: '/api/v1/orders' }, { url: '/api/v1/sessions' }]);
    expect(calls().filter((c) => c.url.endsWith('/auth/refresh'))).toHaveLength(1);
  });

  it('does not try to refresh when the refresh endpoint itself fails', async () => {
    fetchMock.mockResolvedValueOnce(json(401));
    await expect(api.post('/auth/refresh')).rejects.toBeInstanceOf(ApiError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('error mapping', () => {
  it('maps the backend error envelope including field details', async () => {
    fetchMock.mockResolvedValueOnce(
      json(422, {
        error: {
          code: 'validation_error',
          message: 'Some fields are invalid.',
          details: [{ field: 'email', code: 'email_taken', message: 'email_taken' }],
        },
      }),
    );
    const error = (await api.post('/auth/register', {}).catch((e: unknown) => e)) as ApiError;
    expect(error.code).toBe('validation_error');
    expect(error.fieldErrors()).toEqual({ email: 'email_taken' });
  });

  it('falls back to a status-based code for non-JSON errors', async () => {
    fetchMock.mockResolvedValueOnce(new Response('<html>Bad gateway</html>', { status: 502 }));
    const error = (await api.get('/catalog').catch((e: unknown) => e)) as ApiError;
    expect(error.status).toBe(502);
    expect(error.code).toBe('server_error');
  });

  it('turns network failures into a network_error ApiError', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const error = (await api.get('/catalog').catch((e: unknown) => e)) as ApiError;
    expect(error.status).toBe(0);
    expect(error.code).toBe('network_error');
  });
});
