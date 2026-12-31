'use client';

import { useTranslations } from 'next-intl';
import { AdminResource } from '@/components/admin/AdminResource';
import { useAffiliationFields, useDirectoryFilters, useFreshnessFields } from '@/components/admin/directory';
import { idOf, professorLoader, PublishedBadge, refOption, useEnumOptions } from '@/components/admin/shared';
import { Badge } from '@/components/ui/display';
import { DEGREE_LEVELS, FUNDING_STATUSES, FUNDING_TYPES, type AdminPosition } from '@/lib/api/types';
import { formatDate, formatNumber } from '@/lib/format';
import { useAppLocale } from '@/lib/hooks';

type Row = AdminPosition & Record<string, unknown>;

export default function AdminPositionsPage() {
  const t = useTranslations('admin.positions');
  const d = useTranslations('admin.directory');
  const funding = useTranslations('enums.fundingStatus');
  const locale = useAppLocale();
  const degreeOptions = useEnumOptions('degreeLevel', DEGREE_LEVELS);
  const fundingOptions = useEnumOptions('fundingStatus', FUNDING_STATUSES);
  const fundingTypeOptions = useEnumOptions('fundingType', FUNDING_TYPES);
  const affiliation = useAffiliationFields();
  const freshness = useFreshnessFields();
  const filters = useDirectoryFilters();

  return (
    <AdminResource<Row>
      endpoint="/admin/positions"
      title={t('title')}
      description={t('description')}
      fetchDetail
      formSize="xl"
      defaults={{ degree_level: 'phd', funding_status: 'unknown', is_published: true, research_field_ids: [] }}
      filters={filters}
      columns={[
        {
          key: 'title',
          header: t('positionTitle'),
          cell: (p) => (
            <div className="max-w-md">
              <div className="font-medium" dir="auto">{p.title}</div>
              <div className="text-xs text-slate-500">
                <bdi>{p.university.name}</bdi>
                {p.professor && <> · <bdi>{p.professor.full_name}</bdi></>}
              </div>
            </div>
          ),
        },
        { key: 'funding', header: t('funding'), cell: (p) => funding(p.funding_status) },
        {
          key: 'deadline',
          header: t('deadline'),
          cell: (p) => (
            <div className="flex flex-col gap-1">
              <span>{formatDate(p.deadline, locale) || '—'}</span>
              {!p.is_open && <Badge tone="neutral">{t('closed')}</Badge>}
            </div>
          ),
        },
        { key: 'views', header: d('views'), cell: (p) => formatNumber(p.view_count, locale) },
        { key: 'published', header: d('published'), cell: (p) => <PublishedBadge value={p.is_published} /> },
        { key: 'verified', header: d('lastVerified'), cell: (p) => formatDate(p.last_verified_at, locale) || '—' },
      ]}
      fields={[
        { type: 'text', name: 'title', label: t('positionTitle'), required: true, wide: true, dir: 'auto' },
        { type: 'select', name: 'degree_level', label: t('degree'), required: true, options: degreeOptions },
        { type: 'text', name: 'slug', label: d('slug'), dir: 'ltr', hint: d('slugHint') },
        ...affiliation,
        {
          type: 'async-select',
          name: 'professor_id',
          label: t('supervisor'),
          load: professorLoader,
          deps: ['university_id'],
          fromItem: (it) => idOf(it.professor),
          knownFromItem: (it) => refOption(it.professor, (p) => String(p.full_name)),
        },
        { type: 'select', name: 'funding_status', label: t('funding'), required: true, options: fundingOptions },
        { type: 'select', name: 'funding_type', label: t('fundingType'), options: fundingTypeOptions },
        { type: 'text', name: 'funding_note', label: t('fundingNote'), wide: true, dir: 'auto' },
        { type: 'date', name: 'start_date', label: t('startDate') },
        { type: 'date', name: 'deadline', label: t('deadline'), hint: t('deadlineHint') },
        { type: 'url', name: 'apply_url', label: t('applyUrl'), wide: true },
        { type: 'markdown', name: 'description', label: t('descriptionField'), rows: 8, dir: 'auto' },
        { type: 'markdown', name: 'requirements', label: t('requirements'), rows: 5, dir: 'auto' },
        ...freshness,
      ]}
    />
  );
}
