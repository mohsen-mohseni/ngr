'use client';

import { useQuery } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { notificationsApi } from '@/lib/api/endpoints';
import type { Locale } from '@/lib/api/types';
import { formatNumber } from '@/lib/format';

export const UNREAD_COUNT_KEY = ['notifications', 'unread-count'] as const;

export function NotificationBell() {
  const t = useTranslations('nav');
  const locale = useLocale() as Locale;
  const { data } = useQuery({
    queryKey: UNREAD_COUNT_KEY,
    queryFn: notificationsApi.unreadCount,
    refetchInterval: 60_000,
  });
  const count = data?.count ?? 0;

  return (
    <Link
      href="/dashboard/notifications"
      className="relative rounded-md p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
      aria-label={count > 0 ? t('notificationsUnread', { count }) : t('notifications')}
    >
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden>
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0"
        />
      </svg>
      {count > 0 && (
        <span className="absolute -end-0.5 -top-0.5 flex min-w-5 items-center justify-center rounded-full bg-gold-500 px-1 text-[11px] font-bold text-navy-900">
          {count > 99 ? '99+' : formatNumber(count, locale)}
        </span>
      )}
    </Link>
  );
}
