import createIntlMiddleware from 'next-intl/middleware';
import { NextResponse, type NextRequest } from 'next/server';
import { routing } from './i18n/routing';

const intl = createIntlMiddleware(routing);

const PROTECTED = /^\/(fa|en)\/(dashboard|mentor|admin)(\/|$)/;

/**
 * Next.js 16 request proxy (formerly `middleware`).
 * 1. Redirects anonymous visitors away from private areas before rendering.
 *    The refresh cookie is path-scoped to /api/v1/auth and therefore invisible here,
 *    so the readable `csrf_token` cookie (issued with the session) also counts as a session hint.
 *    Real authorization always happens in the API; this only avoids flashing private UI.
 * 2. Delegates locale detection / prefixing to next-intl.
 */
export default function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const match = PROTECTED.exec(pathname);

  if (match) {
    const hasSession =
      request.cookies.has('access_token') ||
      request.cookies.has('refresh_token') ||
      request.cookies.has('csrf_token');
    if (!hasSession) {
      const url = request.nextUrl.clone();
      url.pathname = `/${match[1]}/login`;
      url.search = `?next=${encodeURIComponent(pathname + search)}`;
      return NextResponse.redirect(url);
    }
  }

  return intl(request);
}

export const config = {
  matcher: ['/((?!api|_next|_vercel|.*\\..*).*)'],
};
