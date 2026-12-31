'use client';

import { useTranslations } from 'next-intl';
import { Suspense, useEffect, useState, type ReactNode } from 'react';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import type { Role } from '@/lib/api/types';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/cn';
import { VerifyEmailBanner } from '../dashboard/VerifyEmailBanner';
import { Spinner } from '../ui/Spinner';
import { LanguageSwitcher } from './LanguageSwitcher';
import { UserMenu } from './UserMenu';

export type Area = 'student' | 'mentor' | 'admin';

interface NavItem {
  href: string;
  key: string;
  /** Only show for users with this role (defaults to the area's role). */
  role?: Role | 'any';
}

const NAV: Record<Area, NavItem[]> = {
  student: [
    { href: '/dashboard', key: 'overview', role: 'student' },
    { href: '/dashboard/profile', key: 'profile', role: 'student' },
    { href: '/dashboard/applications', key: 'applications', role: 'student' },
    { href: '/dashboard/saved', key: 'saved', role: 'student' },
    { href: '/dashboard/orders', key: 'orders', role: 'student' },
    { href: '/dashboard/requests', key: 'requests', role: 'student' },
    { href: '/dashboard/sessions', key: 'sessions', role: 'student' },
    { href: '/dashboard/documents', key: 'documents', role: 'student' },
    { href: '/dashboard/notifications', key: 'notifications', role: 'any' },
    { href: '/dashboard/settings', key: 'settings', role: 'any' },
  ],
  mentor: [
    { href: '/mentor', key: 'overview' },
    { href: '/mentor/orders', key: 'orders' },
    { href: '/mentor/students', key: 'students' },
    { href: '/mentor/sessions', key: 'sessions' },
  ],
  admin: [
    { href: '/admin', key: 'overview' },
    { href: '/admin/orders', key: 'orders' },
    { href: '/admin/requests', key: 'requests' },
    { href: '/admin/payments', key: 'payments' },
    { href: '/admin/leads', key: 'leads' },
    { href: '/admin/users', key: 'users' },
    { href: '/admin/services', key: 'services' },
    { href: '/admin/coupons', key: 'coupons' },
    { href: '/admin/universities', key: 'universities' },
    { href: '/admin/professors', key: 'professors' },
    { href: '/admin/positions', key: 'positions' },
    { href: '/admin/programs', key: 'programs' },
    { href: '/admin/research-fields', key: 'researchFields' },
    { href: '/admin/countries', key: 'countries' },
    { href: '/admin/import', key: 'import' },
    { href: '/admin/articles', key: 'articles' },
    { href: '/admin/pages', key: 'pages' },
    { href: '/admin/faqs', key: 'faqs' },
    { href: '/admin/reviews', key: 'reviews' },
    { href: '/admin/deletion-requests', key: 'deletionRequests' },
    { href: '/admin/audit-logs', key: 'auditLogs' },
    { href: '/admin/settings', key: 'settings' },
  ],
};

const AREA_ROLE: Record<Area, Role | null> = { student: null, mentor: 'mentor', admin: 'admin' };
const AREA_ROOT: Record<Area, string> = { student: '/dashboard', mentor: '/mentor', admin: '/admin' };

/**
 * Authenticated layout with role guard. The student area only requires a login
 * (notifications and settings are shared by every role); mentor/admin require the role.
 */
export function AppShell({ area, brand, children }: { area: Area; brand: string; children: ReactNode }) {
  const t = useTranslations('nav');
  const { user, isLoading, hasRole } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const required = AREA_ROLE[area];

  useEffect(() => {
    if (isLoading) return;
    if (!user) router.replace({ pathname: '/login', query: { next: pathname } });
  }, [isLoading, user, router, pathname]);

  if (isLoading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner className="size-8 text-navy-700" label={t('loading')} />
      </div>
    );
  }

  if (required && !hasRole(required)) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 px-4 text-center">
        <h1 className="text-xl font-bold text-navy-900">{t('forbiddenTitle')}</h1>
        <p className="text-slate-600">{t('forbiddenText')}</p>
        <Link href="/" className="font-medium text-navy-700 hover:underline">
          {t('home')}
        </Link>
      </div>
    );
  }

  const items = NAV[area].filter((i) => {
    const role = i.role ?? required;
    return role === 'any' || role === null || hasRole(role);
  });
  const root = AREA_ROOT[area];
  const isActive = (href: string) => (href === root ? pathname === root : pathname === href || pathname.startsWith(`${href}/`));

  const nav = (
    <nav aria-label={t(`area.${area}`)} className="flex flex-col gap-0.5 p-3" onClick={() => setOpen(false)}>
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={isActive(item.href) ? 'page' : undefined}
          className={cn(
            'rounded-lg px-3 py-2 text-sm font-medium transition-colors',
            isActive(item.href) ? 'bg-navy-800 text-white' : 'text-slate-700 hover:bg-slate-100',
          )}
        >
          {t(`sidebar.${item.key}`)}
        </Link>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            className="rounded-md p-2 text-slate-700 hover:bg-slate-100 lg:hidden"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-label={t('menu')}
          >
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden>
              <path strokeLinecap="round" d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>
          <Link href="/" className="font-bold text-navy-900">
            {brand}
          </Link>
          <span className="hidden rounded bg-gold-100 px-2 py-0.5 text-xs font-semibold text-gold-800 sm:inline">
            {t(`area.${area}`)}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <Suspense fallback={null}>
            <LanguageSwitcher className="hidden sm:inline-flex" />
          </Suspense>
          <UserMenu />
        </div>
      </header>
      <div className="flex">
        <aside className="sticky top-14 hidden h-[calc(100vh-3.5rem)] w-60 shrink-0 overflow-y-auto border-e border-slate-200 bg-white lg:block">
          {nav}
        </aside>
        {open && (
          <div className="fixed inset-0 top-14 z-20 bg-navy-950/40 lg:hidden" onClick={() => setOpen(false)}>
            <aside className="h-full w-64 overflow-y-auto bg-white" onClick={(e) => e.stopPropagation()}>
              {nav}
            </aside>
          </div>
        )}
        <main id="main" className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {area === 'student' && <VerifyEmailBanner />}
          {children}
        </main>
      </div>
    </div>
  );
}
