'use client';

import { useTranslations } from 'next-intl';
import { AdminResource } from '@/components/admin/AdminResource';
import { useEnumOptions } from '@/components/admin/shared';
import { Badge, DefinitionList } from '@/components/ui/display';
import { LEAD_KINDS, LEAD_STATUSES, type Lead } from '@/lib/api/types';
import { formatDateTime } from '@/lib/format';
import { useAppLocale } from '@/lib/hooks';

type Row = Lead & Record<string, unknown>;

export default function AdminLeadsPage() {
  const t = useTranslations('admin.leads');
  const kind = useTranslations('enums.leadKind');
  const status = useTranslations('enums.leadStatus');
  const degree = useTranslations('enums.degreeLevel');
  const locale = useAppLocale();
  const kindOptions = useEnumOptions('leadKind', LEAD_KINDS);
  const statusOptions = useEnumOptions('leadStatus', LEAD_STATUSES);

  return (
    <AdminResource<Row>
      endpoint="/admin/leads"
      title={t('title')}
      description={t('description')}
      searchable={false}
      canCreate={false}
      canDelete={false}
      updateMethod="PATCH"
      filters={[
        { name: 'kind', label: t('kind'), options: kindOptions },
        { name: 'status', label: t('status'), options: statusOptions },
      ]}
      columns={[
        { key: 'created', header: t('created'), cell: (l) => formatDateTime(l.created_at, locale) },
        { key: 'kind', header: t('kind'), cell: (l) => kind(l.kind) },
        {
          key: 'name',
          header: t('name'),
          cell: (l) => (
            <div>
              <bdi>{l.name}</bdi>
              <div className="text-xs text-slate-500" dir="ltr">
                {l.email}
              </div>
            </div>
          ),
        },
        {
          key: 'message',
          header: t('message'),
          className: 'min-w-72',
          cell: (l) => (
            <p className="line-clamp-3 text-sm" dir="auto">
              {l.subject && <strong className="me-1">{l.subject}:</strong>}
              {l.message}
            </p>
          ),
        },
        {
          key: 'status',
          header: t('status'),
          cell: (l) => <Badge tone={l.status === 'new' ? 'gold' : l.status === 'closed' ? 'neutral' : 'info'}>{status(l.status)}</Badge>,
        },
      ]}
      fields={[
        {
          type: 'custom',
          name: '__details',
          label: t('details'),
          wide: true,
          readOnly: true,
          fromItem: (item) => item,
          render: ({ value }) => {
            const l = value as Lead | null;
            if (!l) return null;
            return (
              <div className="rounded-lg bg-slate-50 p-4">
                <DefinitionList
                  items={[
                    { label: t('name'), value: <bdi>{l.name}</bdi> },
                    { label: t('email'), value: <a href={`mailto:${l.email}`} dir="ltr" className="text-navy-700">{l.email}</a> },
                    { label: t('phone'), value: l.phone ? <span dir="ltr">{l.phone}</span> : '—' },
                    { label: t('targetDegree'), value: l.target_degree ? degree(l.target_degree) : '—' },
                    { label: t('fieldOfStudy'), value: l.field_of_study ?? '—' },
                    { label: t('preferredContact'), value: l.preferred_contact ?? '—' },
                    { label: t('locale'), value: l.locale.toUpperCase() },
                  ]}
                />
                <p className="mt-4 whitespace-pre-line text-sm text-slate-800" dir="auto">
                  {l.message}
                </p>
              </div>
            );
          },
        },
        { type: 'select', name: 'status', label: t('status'), required: true, options: statusOptions },
        { type: 'textarea', name: 'admin_note', label: t('adminNote'), wide: true },
      ]}
    />
  );
}
