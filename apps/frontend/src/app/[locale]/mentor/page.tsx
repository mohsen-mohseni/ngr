'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { SessionList } from '@/components/orders/SessionList';
import { Card, CardBody, CardHeader, PageHeader } from '@/components/ui/display';
import { QueryState } from '@/components/ui/QueryState';
import { Link } from '@/i18n/navigation';
import { mentorApi } from '@/lib/api/endpoints';
import { formatNumber } from '@/lib/format';
import { useAppLocale } from '@/lib/hooks';

export default function MentorDashboardPage() {
  const t = useTranslations('mentor.dashboard');
  const locale = useAppLocale();
  const query = useQuery({ queryKey: ['mentor', 'dashboard'], queryFn: mentorApi.dashboard });

  return (
    <div className="space-y-6">
      <PageHeader title={t('title')} description={t('description')} />
      <QueryState query={query}>
        {(d) => (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[
                { label: t('activeOrders'), value: d.active_orders, href: '/mentor/orders' },
                { label: t('inProgress'), value: d.items_in_progress, href: '/mentor/orders?item_status=in_progress' },
                { label: t('awaitingConfirmation'), value: d.items_delivered_awaiting_confirmation, href: '/mentor/orders?item_status=delivered' },
                { label: t('unreadMessages'), value: d.unread_messages, href: '/mentor/orders' },
              ].map((s) => (
                <Link key={s.label} href={s.href} className="rounded-xl border border-slate-200 bg-white p-5 hover:border-gold-300">
                  <p className="text-sm text-slate-500">{s.label}</p>
                  <p className="mt-1 text-3xl font-bold text-navy-900">{formatNumber(s.value, locale)}</p>
                </Link>
              ))}
            </div>
            <Card>
              <CardHeader title={t('upcomingSessions')} />
              <CardBody>
                <SessionList sessions={d.upcoming_sessions} canManage showStudent />
              </CardBody>
            </Card>
          </>
        )}
      </QueryState>
    </div>
  );
}
