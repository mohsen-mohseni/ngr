'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { NewApplicationDialog } from '@/components/dashboard/applications/NewApplicationDialog';
import { Button } from '@/components/ui/Button';
import { EmptyState, PageHeader } from '@/components/ui/display';
import { Select } from '@/components/ui/inputs';
import { QueryState } from '@/components/ui/QueryState';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { DataTable } from '@/components/ui/Table';
import { useRouter } from '@/i18n/navigation';
import { applicationsApi } from '@/lib/api/endpoints';
import { APPLICATION_STATUSES, type Application } from '@/lib/api/types';
import { daysUntil, formatDate, formatNumber } from '@/lib/format';
import { useAppLocale } from '@/lib/hooks';

export default function ApplicationsPage() {
  const t = useTranslations('applications');
  const e = useTranslations('enums');
  const locale = useAppLocale();
  const router = useRouter();
  const [status, setStatus] = useState('');
  const [creating, setCreating] = useState(false);
  const query = useQuery({
    queryKey: ['applications', status],
    queryFn: () => applicationsApi.list(status || undefined),
  });

  return (
    <div>
      <PageHeader
        title={t('title')}
        description={t('description')}
        actions={<Button onClick={() => setCreating(true)}>{t('new')}</Button>}
      />
      <div className="mb-4 max-w-xs">
        <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
          {t('filterStatus')}
          <Select value={status} onChange={(ev) => setStatus(ev.target.value)}>
            <option value="">{t('allStatuses')}</option>
            {APPLICATION_STATUSES.map((s) => (
              <option key={s} value={s}>
                {e(`applicationStatus.${s}`)}
              </option>
            ))}
          </Select>
        </label>
      </div>
      <QueryState query={query}>
        {(items) => (
          <DataTable<Application>
            rows={items}
            rowKey={(a) => a.id}
            onRowClick={(a) => router.push(`/dashboard/applications/${a.id}`)}
            empty={
              <EmptyState
                title={t('empty')}
                description={t('emptyText')}
                action={<Button onClick={() => setCreating(true)}>{t('new')}</Button>}
              />
            }
            columns={[
              {
                key: 'title',
                header: t('colTitle'),
                cell: (a) => (
                  <div>
                    <p className="font-medium text-navy-900">{a.title}</p>
                    <p className="text-xs text-slate-500">
                      <bdi>{a.university_name}</bdi> · {e(`degreeLevel.${a.degree_level}`)}
                    </p>
                  </div>
                ),
              },
              { key: 'status', header: t('colStatus'), cell: (a) => <StatusBadge ns="applicationStatus" value={a.status} /> },
              {
                key: 'deadline',
                header: t('colDeadline'),
                cell: (a) =>
                  a.deadline ? (
                    <span className={daysUntil(a.deadline) >= 0 && daysUntil(a.deadline) <= 14 ? 'font-semibold text-red-700' : ''}>
                      {formatDate(a.deadline, locale)}
                    </span>
                  ) : (
                    '—'
                  ),
              },
              {
                key: 'checklist',
                header: t('colChecklist'),
                cell: (a) =>
                  a.checklist_total > 0
                    ? `${formatNumber(a.checklist_done, locale)}/${formatNumber(a.checklist_total, locale)}`
                    : '—',
              },
              { key: 'priority', header: t('colPriority'), cell: (a) => t(`priority${a.priority}`) },
            ]}
          />
        )}
      </QueryState>
      {creating && <NewApplicationDialog onClose={() => setCreating(false)} />}
    </div>
  );
}
