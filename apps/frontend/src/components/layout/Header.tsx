'use client';

import { useTranslations } from 'next-intl';
import { Suspense, useState } from 'react';
import { Link, usePathname } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import { LanguageSwitcher } from './LanguageSwitcher';
import { UserMenu } from './UserMenu';

const NAV = [
  { href: '/services', key: 'services' },
  { href: '/positions', key: 'positions' },
  { href: '/programs', key: 'programs' },
  { href: '/professors', key: 'professors' },
  { href: '/universities', key: 'universities' },
  { href: '/articles', key: 'articles' },
  { href: '/about', key: 'about' },
] as const;

export function Header({ brand }: { brand: string }) {
  const t = useTranslations('nav');
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:start-2 focus:top-2 focus:rounded focus:bg-white focus:px-3 focus:py-2">
        {t('skipToContent')}
      </a>
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2 text-lg font-bold text-navy-900">
          <span className="flex size-8 items-center justify-center rounded-lg bg-navy-800 text-sm text-gold-400" aria-hidden>
            A
          </span>
          {brand}
        </Link>

        <nav aria-label={t('main')} className="hidden items-center gap-1 lg:flex">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(item.href) ? 'page' : undefined}
              className={cn(
                'rounded-md px-3 py-2 text-sm font-medium transition-colors',
                isActive(item.href) ? 'text-navy-900' : 'text-slate-600 hover:text-navy-900',
              )}
            >
              {t(item.key)}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-1">
          <Suspense fallback={null}>
            <LanguageSwitcher className="hidden sm:inline-flex" />
          </Suspense>
          <UserMenu />
          <button
            type="button"
            className="rounded-md p-2 text-slate-700 hover:bg-slate-100 lg:hidden"
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav"
            aria-label={t('menu')}
            onClick={() => setMobileOpen((o) => !o)}
          >
            <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden>
              <path strokeLinecap="round" d={mobileOpen ? 'M6 6l12 12M18 6L6 18' : 'M4 7h16M4 12h16M4 17h16'} />
            </svg>
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          id="mobile-nav"
          aria-label={t('main')}
          className="border-t border-slate-200 bg-white lg:hidden"
          onClick={(e) => {
            if ((e.target as HTMLElement).closest('a')) setMobileOpen(false);
          }}
        >
          <div className="container-page flex flex-col py-2">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-md px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                {t(item.key)}
              </Link>
            ))}
            <Link href="/contact" className="rounded-md px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
              {t('contact')}
            </Link>
            <Suspense fallback={null}>
              <LanguageSwitcher className="mt-1 self-start" />
            </Suspense>
          </div>
        </nav>
      )}
    </header>
  );
}
