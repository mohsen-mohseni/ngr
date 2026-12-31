'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useRouter as useNextRouter, useSearchParams } from 'next/navigation';
import { useTransition } from 'react';
import { usePathname } from '@/i18n/navigation';
import { authApi } from '@/lib/api/endpoints';
import type { Locale } from '@/lib/api/types';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/cn';

/**
 * Computes the URL to switch to. Pages whose slug differs between languages
 * (articles) publish <link rel="alternate" hreflang> tags; when present we follow
 * them, otherwise we keep the current path and swap the locale prefix.
 */
export function switchedHref(
  target: Locale,
  pathname: string,
  search: string,
  alternateHref: string | null,
): string {
  if (alternateHref) {
    try {
      const url = new URL(alternateHref, 'http://localhost');
      return url.pathname + url.search;
    } catch {
      // fall through to prefix swap
    }
  }
  const path = pathname === '/' ? '' : pathname;
  return `/${target}${path}${search ? `?${search}` : ''}`;
}

export function LanguageSwitcher({ className }: { className?: string }) {
  const locale = useLocale() as Locale;
  const t = useTranslations('common');
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useNextRouter();
  const { user, setUser } = useAuth();
  const [pending, startTransition] = useTransition();
  const target: Locale = locale === 'fa' ? 'en' : 'fa';

  function onSwitch() {
    const alt = document.querySelector<HTMLLinkElement>(`link[rel="alternate"][hreflang="${target}"]`);
    const href = switchedHref(target, pathname, searchParams.toString(), alt?.getAttribute('href') ?? null);
    if (user && user.locale !== target) {
      // Persist preference for emails/notifications; failure is non-blocking.
      authApi
        .updateMe({ locale: target })
        .then(setUser)
        .catch(() => undefined);
    }
    startTransition(() => router.push(href));
  }

  return (
    <button
      type="button"
      onClick={onSwitch}
      disabled={pending}
      lang={target}
      className={cn(
        'rounded-md px-2.5 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-60',
        className,
      )}
      aria-label={t('switchLanguage')}
    >
      {target === 'en' ? 'English' : 'فارسی'}
    </button>
  );
}
