import 'server-only';
import { notFound } from 'next/navigation';
import { toApiError } from './errors';
import { buildQuery, type QueryParams } from './query';

const API_INTERNAL_URL = process.env.API_INTERNAL_URL ?? 'http://localhost:8000';

export interface ServerFetchOptions {
  query?: QueryParams;
  locale?: string;
  /** Seconds for ISR caching; defaults to 300. Use 0 for no caching. */
  revalidate?: number;
  tags?: string[];
}

/**
 * Fetches public (anonymous) data from the API during server rendering.
 * Throws ApiError on failure. Use `serverFetchOrNotFound` for detail pages.
 */
export async function serverFetch<T>(path: string, options: ServerFetchOptions = {}): Promise<T> {
  const revalidate = options.revalidate ?? 300;
  const response = await fetch(`${API_INTERNAL_URL}/api/v1${path}${buildQuery(options.query)}`, {
    headers: { Accept: 'application/json', 'Accept-Language': options.locale ?? 'fa' },
    ...(revalidate === 0 ? { cache: 'no-store' as const } : { next: { revalidate, tags: options.tags } }),
  });
  if (!response.ok) throw await toApiError(response);
  return (await response.json()) as T;
}

export async function serverFetchOrNotFound<T>(path: string, options: ServerFetchOptions = {}): Promise<T> {
  try {
    return await serverFetch<T>(path, options);
  } catch (e) {
    if (e instanceof Error && 'status' in e && (e as { status: number }).status === 404) notFound();
    throw e;
  }
}

/** Like serverFetch but returns `fallback` on any failure (for optional page sections). */
export async function serverFetchSafe<T>(path: string, fallback: T, options: ServerFetchOptions = {}): Promise<T> {
  try {
    return await serverFetch<T>(path, options);
  } catch {
    return fallback;
  }
}
