import { safeNext } from './auth';
import type { User } from './api/types';

/**
 * Normalizes a `next` target for the locale-aware router: strips a leading
 * /fa or /en (added by the proxy) and rejects anything that is not a local path.
 */
export function localNext(next: string | null | undefined): string | null {
  const safe = safeNext(next, '');
  if (!safe) return null;
  const stripped = safe.replace(/^\/(fa|en)(?=\/|$|\?)/, '');
  return stripped || '/';
}

/** Default landing page after login, by role. */
export function homeFor(user: User): string {
  if (user.roles.includes('admin')) return '/admin';
  if (user.roles.includes('mentor')) return '/mentor';
  return '/dashboard';
}
