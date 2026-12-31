'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { buttonClasses } from '@/components/ui/Button';
import { Alert, Card, CardBody, CardHeader, EmptyState, PageHeader } from '@/components/ui/display';
import { QueryState } from '@/components/ui/QueryState';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Link } from '@/i18n/navigation';
import { applicationsApi, ordersApi, profileApi, sessionsApi } from '@/lib/api/endpoints';
import { useAuth } from '@/lib/auth';
import { daysUntil, formatDate, formatDateTime, formatNumber } from '@/lib/format';
import { useAppLocale } from '@/lib/hooks';

export default function StudentOverviewPage() {
  const t = useTranslations('dashboard.overview');
  const locale = useAppLocale();
  const { user, hasRole } = useAuth();
  const isStudent = hasRole('student');

  const profile = useQuery({ queryKey: ['profile'], queryFn: profileApi.get, enabled: isStudent });
  const orders = useQuery({ queryKey: ['orders'], queryFn: ordersApi.list, enabled: isStudent });
  const sessions = useQuery({ queryKey: ['sessions', 'upcoming'], queryFn: () => sessionsApi.list(true), enabled: isStudent });
  const applications = useQuery({ queryKey: ['applications'], queryFn: () => applicationsApi.list(), enabled: isStudent });

  if (!isStudent) {
    return (
      <EmptyState
        title={t('notStudent')}
        action={
          <Link href={user?.roles.includes('admin') ? '/admin' : '/mentor'} className={buttonClasses('primary')}>
            {t('goToPanel')}
          </Link>
        }
      />
    );
  }

  const activeOrders = orders.data?.filter((o) => ['pending_payment', 'awaiting_verification', 'paid'].includes(o.status)) ?? [];
  const upcomingDeadlines =
    applications.data
      ?.filter((a) => a.deadline && daysUntil(a.deadline) >= 0 && !['accepted', 'rejected', 'declined', 'withdrawn'].includes(a.status))
      .sort((a, b) => (a.deadline! < b.deadline! ? -1 : 1))
      .slice(0, 5) ?? [];

  return (
    <div className="space-y-6">
      <PageHeader title={t('title', { name: user?.full_name ?? '' })} description={t('description')} />

      {profile.data && !profile.data.is_complete && (
        <Alert
          tone="info"
          title={t('profileIncompleteTitle')}
          action={
            <Link href="/dashboard/profile" className={buttonClasses('primary', 'sm')}>
              {t('completeProfile')}
            </Link>
          }
        >
          {t('profileIncomplete')}
        </Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label={t('activeOrders')} value={formatNumber(activeOrders.length, locale)} href="/dashboard/orders" />
        <Stat
          label={t('applications')}
          value={formatNumber(applications.data?.length ?? 0, locale)}
          href="/dashboard/applications"
        />
        <Stat
          label={t('upcomingSessions')}
          value={formatNumber(sessions.data?.length ?? 0, locale)}
          href="/dashboard/sessions"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title={t('ordersTitle')} actions={<Link href="/services" className="text-sm text-navy-700 hover:underline">{t('browseServices')}</Link>} />
          <CardBody>
            <QueryState query={orders}>
              {() =>
                activeOrders.length === 0 ? (
                  <p className="text-sm text-slate-500">{t('noOrders')}</p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {activeOrders.slice(0, 5).map((o) => (
                      <li key={o.id} className="flex items-center justify-between gap-3 py-2.5">
                        <Link href={`/dashboard/orders/${o.id}`} className="min-w-0 text-sm font-medium text-navy-800 hover:underline">
                          <span dir="ltr">{o.number}</span>
                          {o.unread_messages > 0 && (
                            <span className="ms-2 rounded-full bg-gold-100 px-2 text-xs text-gold-800">
                              {t('unread', { count: o.unread_messages })}
                            </span>
                          )}
                        </Link>
                        <StatusBadge ns="orderStatus" value={o.status} />
                      </li>
                    ))}
                  </ul>
                )
              }
            </QueryState>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title={t('sessionsTitle')} />
          <CardBody>
            <QueryState query={sessions}>
              {(list) =>
                list.length === 0 ? (
                  <p className="text-sm text-slate-500">{t('noSessions')}</p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {list.slice(0, 5).map((s) => (
                      <li key={s.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                        <span>
                          <span className="font-medium text-slate-900">{s.title}</span>
                          <span className="block text-xs text-slate-500">{formatDateTime(s.scheduled_at, locale)}</span>
                        </span>
                        {s.meeting_url && (
                          <a href={s.meeting_url} target="_blank" rel="noopener noreferrer" className={buttonClasses('outline', 'sm')}>
                            {t('join')}
                          </a>
                        )}
                      </li>
                    ))}
                  </ul>
                )
              }
            </QueryState>
          </CardBody>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader
            title={t('deadlinesTitle')}
            actions={<Link href="/dashboard/applications" className="text-sm text-navy-700 hover:underline">{t('allApplications')}</Link>}
          />
          <CardBody>
            <QueryState query={applications}>
              {() =>
                upcomingDeadlines.length === 0 ? (
                  <p className="text-sm text-slate-500">{t('noDeadlines')}</p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {upcomingDeadlines.map((a) => (
                      <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm">
                        <Link href={`/dashboard/applications/${a.id}`} className="font-medium text-navy-800 hover:underline">
                          {a.title}
                        </Link>
                        <span className="text-slate-600">
                          {formatDate(a.deadline, locale)} · {t('daysLeft', { count: daysUntil(a.deadline!) })}
                        </span>
                      </li>
                    ))}
                  </ul>
                )
              }
            </QueryState>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}

function Stat({ label, value, href }: { label: string; value: string; href: string }) {
  return (
    <Link href={href} className="rounded-xl border border-slate-200 bg-white p-5 transition hover:border-gold-300">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-3xl font-bold text-navy-900">{value}</p>
    </Link>
  );
}
