'use client';

import { useTranslations } from 'next-intl';
import { AdminResource } from '@/components/admin/AdminResource';
import type { AuditLog } from '@/lib/api/types';
import { formatDateTime } from '@/lib/format';
import { useAppLocale } from '@/lib/hooks';

type Row = AuditLog & Record<string, unknown>;

/** Entity types written by the backend's audit `record()` calls. */
const ENTITY_TYPES = [
  'user',
  'order',
  'order_item',
  'payment',
  'service_request',
  'service',
  'coupon',
  'university',
  'department',
  'professor',
  'position',
  'program',
  'country',
  'research_field',
  'article',
  'page',
  'faq',
  'review',
  'lead',
  'session',
  'settings',
  'media',
  // CSV imports are recorded with the (plural) import entity as entity_type.
  'universities',
  'professors',
  'positions',
  'programs',
] as const;

export default function AdminAuditLogsPage() {
  const t = useTranslations('admin.auditLogs');
  const locale = useAppLocale();
  return (
    <AdminResource<Row>
      endpoint="/admin/audit-logs"
      title={t('title')}
      description={t('description')}
      searchable={false}
      filters={[{ name: 'entity_type', label: t('entityType'), options: ENTITY_TYPES.map((e) => ({ value: e, label: e })) }]}
      columns={[
        { key: 'when', header: t('when'), cell: (l) => <span className="whitespace-nowrap">{formatDateTime(l.created_at, locale)}</span> },
        { key: 'actor', header: t('actor'), cell: (l) => (l.actor_name ? <bdi>{l.actor_name}</bdi> : <span className="text-slate-400">{t('system')}</span>) },
        { key: 'action', header: t('action'), cell: (l) => <code dir="ltr">{l.action}</code> },
        {
          key: 'entity',
          header: t('entity'),
          cell: (l) => (
            <code dir="ltr" className="text-xs">
              {l.entity_type}
              {l.entity_id ? ` #${l.entity_id}` : ''}
            </code>
          ),
        },
        {
          key: 'data',
          header: t('data'),
          cell: (l) =>
            l.data ? (
              <details>
                <summary className="cursor-pointer text-xs text-navy-700">{t('showData')}</summary>
                <pre dir="ltr" className="mt-1 max-w-md overflow-x-auto whitespace-pre-wrap break-all rounded bg-slate-50 p-2 text-[11px]">
                  {JSON.stringify(l.data, null, 2)}
                </pre>
              </details>
            ) : (
              '—'
            ),
        },
        { key: 'ip', header: t('ip'), cell: (l) => <span dir="ltr" className="text-xs text-slate-500">{l.ip ?? '—'}</span> },
      ]}
    />
  );
}
