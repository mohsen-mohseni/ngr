'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { DateInput } from '@/components/ui/DateInput';
import { Card, CardBody, CardHeader, PageHeader } from '@/components/ui/display';
import { QueryState } from '@/components/ui/QueryState';
import { Link } from '@/i18n/navigation';
import { api } from '@/lib/api/client';
import type { AdminStats, TopEntry } from '@/lib/api/types';
import { formatMoney, formatNumber } from '@/lib/format';
import { useAppLocale } from '@/lib/hooks';

export default function AdminDashboardPage() {
  const t = useTranslations('admin.dashboard');
  const locale = useAppLocale();
  const [from, setFrom] = useState<string | null>(null);
  const [to, setTo] = useState<string | null>(null);
  const stats = useQuery({
    queryKey: ['admin', 'stats', from, to],
    queryFn: () => api.get<AdminStats>('/admin/stats', { from: from ?? undefined, to: to ?? undefined }),
  });

  return (
    <div>
      <PageHeader title={t('title')} description={t('description')} />
      <div className="mb-6 flex flex-wrap items-end gap-4">
        <div role="group" aria-label={t('from')} className="flex flex-col gap-1 text-xs font-medium text-slate-600">
          <span>{t('from')}</span>
          <DateInput value={from} onChange={setFrom} />
        </div>
        <div role="group" aria-label={t('to')} className="flex flex-col gap-1 text-xs font-medium text-slate-600">
          <span>{t('to')}</span>
          <DateInput value={to} onChange={setTo} />
        </div>
        <p className="pb-2 text-xs text-slate-500">{t('rangeHint')}</p>
      </div>
      <QueryState query={stats}>
        {(s) => (
          <div className="space-y-8">
            <section aria-label={t('attention')} className="grid gap-4 sm:grid-cols-3">
              <ActionTile href="/admin/payments" label={t('paymentsPending')} value={s.payments_pending} locale={locale} />
              <ActionTile href="/admin/requests" label={t('requestsOpen')} value={s.requests_open} locale={locale} />
              <ActionTile href="/admin/leads" label={t('leadsNew')} value={s.leads_new} locale={locale} />
            </section>
            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Stat label={t('usersTotal')} value={formatNumber(s.users_total, locale)} />
              <Stat label={t('studentsTotal')} value={formatNumber(s.students_total, locale)} />
              <Stat label={t('newUsers')} value={formatNumber(s.new_users, locale)} />
              <Stat label={t('ordersPaid')} value={formatNumber(s.orders_paid, locale)} />
              <Stat
                label={t('revenue')}
                value={s.revenue.length ? s.revenue.map((m) => formatMoney(m, locale)).join(' + ') : '—'}
              />
              <Stat label={t('conversion')} value={`${formatNumber(s.conversion_rate * 100, locale, 1)}${locale === 'fa' ? '٪' : '%'}`} hint={t('conversionHint')} />
            </section>
            <section className="grid gap-6 lg:grid-cols-2">
              <TopList title={t('topServices')} rows={s.top_services} unit={t('salesUnit')} locale={locale} />
              <TopList title={t('topProfessors')} rows={s.top_professors} unit={t('viewsUnit')} locale={locale} />
              <TopList title={t('topPositions')} rows={s.top_positions} unit={t('viewsUnit')} locale={locale} />
              <TopList title={t('topPrograms')} rows={s.top_programs} unit={t('viewsUnit')} locale={locale} />
            </section>
          </div>
        )}
      </QueryState>
    </div>
  );
}

function ActionTile({ href, label, value, locale }: { href: string; label: string; value: number; locale: 'fa' | 'en' }) {
  return (
    <Link
      href={href}
      className={`rounded-xl border p-5 transition hover:shadow-sm ${value > 0 ? 'border-gold-300 bg-gold-50' : 'border-slate-200 bg-white'}`}
    >
      <p className="text-sm text-slate-600">{label}</p>
      <p className="mt-1 text-3xl font-bold text-navy-900">{formatNumber(value, locale)}</p>
    </Link>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <p className="text-sm text-slate-600">{label}</p>
      <p className="mt-1 text-2xl font-bold text-navy-900">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

function TopList({ title, rows, unit, locale }: { title: string; rows: TopEntry[]; unit: string; locale: 'fa' | 'en' }) {
  const t = useTranslations('admin.dashboard');
  return (
    <Card>
      <CardHeader title={title} />
      <CardBody>
        {rows.length === 0 ? (
          <p className="text-sm text-slate-500">{t('noData')}</p>
        ) : (
          <ol className="space-y-2 text-sm">
            {rows.map((r, i) => (
              <li key={r.id} className="flex items-center justify-between gap-3">
                <span className="truncate">
                  <span className="me-2 text-slate-400">{formatNumber(i + 1, locale)}.</span>
                  <bdi>{r.name}</bdi>
                </span>
                <span className="shrink-0 text-slate-500">
                  {formatNumber(r.count, locale)} {unit}
                </span>
              </li>
            ))}
          </ol>
        )}
      </CardBody>
    </Card>
  );
}
