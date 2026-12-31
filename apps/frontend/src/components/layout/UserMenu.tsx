'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { Link, useRouter } from '@/i18n/navigation';
import { useAuth } from '@/lib/auth';
import { buttonClasses } from '../ui/Button';
import { NotificationBell } from './NotificationBell';

export function UserMenu() {
  const t = useTranslations('nav');
  const { user, isLoading, hasRole, logout } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (isLoading) return <div className="h-9 w-24" aria-hidden />;

  if (!user) {
    return (
      <div className="flex items-center gap-2">
        <Link href="/login" className={buttonClasses('ghost', 'sm')}>
          {t('login')}
        </Link>
        <Link href="/register" className={buttonClasses('primary', 'sm', 'hidden sm:inline-flex')}>
          {t('register')}
        </Link>
      </div>
    );
  }

  const initials = user.full_name.trim().slice(0, 1).toUpperCase();

  return (
    <div className="flex items-center gap-1">
      <NotificationBell />
      <div className="relative" ref={ref}>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-haspopup="menu"
          className="flex items-center gap-2 rounded-full p-0.5 pe-2 hover:bg-slate-100"
        >
          <span className="flex size-8 items-center justify-center rounded-full bg-navy-800 text-sm font-semibold text-white">
            {initials}
          </span>
          <span className="hidden max-w-32 truncate text-sm font-medium text-slate-700 md:inline">{user.full_name}</span>
        </button>
        {open && (
          <div
            role="menu"
            className="absolute end-0 z-40 mt-2 w-56 overflow-hidden rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
          >
            <p className="truncate border-b border-slate-100 px-4 py-2 text-xs text-slate-500" dir="ltr">
              {user.email}
            </p>
            {hasRole('student') && <MenuLink href="/dashboard" label={t('dashboard')} onSelect={() => setOpen(false)} />}
            {hasRole('mentor') && <MenuLink href="/mentor" label={t('mentorPanel')} onSelect={() => setOpen(false)} />}
            {hasRole('admin') && <MenuLink href="/admin" label={t('adminPanel')} onSelect={() => setOpen(false)} />}
            <MenuLink href="/dashboard/settings" label={t('settings')} onSelect={() => setOpen(false)} />
            <button
              type="button"
              role="menuitem"
              className="block w-full px-4 py-2 text-start text-sm text-red-700 hover:bg-red-50"
              onClick={async () => {
                setOpen(false);
                await logout();
                router.replace('/');
              }}
            >
              {t('logout')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function MenuLink({ href, label, onSelect }: { href: string; label: string; onSelect: () => void }) {
  return (
    <Link href={href} role="menuitem" onClick={onSelect} className="block px-4 py-2 text-sm text-slate-700 hover:bg-slate-50">
      {label}
    </Link>
  );
}
