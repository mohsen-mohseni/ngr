'use client';

import { useTranslations } from 'next-intl';
import { AdminResource } from '@/components/admin/AdminResource';
import { useAffiliationFields, useDirectoryFilters, useFreshnessFields } from '@/components/admin/directory';
import { PublishedBadge, useEnumOptions } from '@/components/admin/shared';
import { DEGREE_LEVELS, type AdminProgram } from '@/lib/api/types';
import { formatDate, formatNumber } from '@/lib/format';
import { useAppLocale } from '@/lib/hooks';

type Row = AdminProgram & Record<string, unknown>;

export default function AdminProgramsPage() {
  const t = useTranslations('admin.programs');
  const d = useTranslations('admin.directory');
  const degree = useTranslations('enums.degreeLevel');
  const locale = useAppLocale();
  const degreeOptions = useEnumOptions('degreeLevel', DEGREE_LEVELS);
  const affiliation = useAffiliationFields();
  const freshness = useFreshnessFields();
  const filters = useDirectoryFilters();
  const triState = [
    { value: 'true', label: t('required') },
    { value: 'false', label: t('notRequired') },
  ];

  return (
    <AdminResource<Row>
      endpoint="/admin/programs"
      title={t('title')}
      description={t('description')}
      fetchDetail
      formSize="xl"
      defaults={{ degree_level: 'master', is_published: true, research_field_ids: [] }}
      filters={filters}
      columns={[
        {
          key: 'name',
          header: t('name'),
          cell: (p) => (
            <div className="max-w-md">
              <div className="font-medium" dir="auto">{p.name}</div>
              <div className="text-xs text-slate-500">
                {degree(p.degree_level)} · <bdi>{p.university.name}</bdi>
              </div>
            </div>
          ),
        },
        { key: 'deadline', header: t('nextDeadline'), cell: (p) => formatDate(p.next_deadline, locale) || '—' },
        { key: 'views', header: d('views'), cell: (p) => formatNumber(p.view_count, locale) },
        { key: 'published', header: d('published'), cell: (p) => <PublishedBadge value={p.is_published} /> },
        { key: 'verified', header: d('lastVerified'), cell: (p) => formatDate(p.last_verified_at, locale) || '—' },
      ]}
      fields={[
        { type: 'text', name: 'name', label: t('name'), required: true, wide: true, dir: 'auto' },
        { type: 'select', name: 'degree_level', label: t('degree'), required: true, options: degreeOptions },
        { type: 'text', name: 'slug', label: d('slug'), dir: 'ltr', hint: d('slugHint') },
        ...affiliation,
        { type: 'text', name: 'language_of_instruction', label: t('language') },
        { type: 'number', name: 'duration_months', label: t('durationMonths'), step: '1', min: 1 },
        { type: 'text', name: 'tuition_note', label: t('tuitionNote'), wide: true, dir: 'auto' },
        { type: 'number', name: 'tuition_amount', label: t('tuitionAmount'), step: '1', min: 0, hint: t('tuitionAmountHint') },
        { type: 'text', name: 'tuition_currency', label: t('tuitionCurrency'), dir: 'ltr', hint: t('tuitionCurrencyHint') },
        { type: 'checkbox', name: 'scholarship_available', label: t('scholarship') },
        { type: 'text', name: 'intake_note', label: t('intake') },
        { type: 'date', name: 'next_deadline', label: t('nextDeadline') },
        { type: 'text', name: 'min_gpa_note', label: t('minGpa') },
        { type: 'number', name: 'ielts_min', label: t('ieltsMin'), step: '0.5', min: 0 },
        { type: 'number', name: 'toefl_min', label: t('toeflMin'), step: '1', min: 0 },
        {
          type: 'select',
          name: 'gre_required',
          label: t('greRequired'),
          options: triState,
          fromItem: (it) => (it.gre_required === null || it.gre_required === undefined ? '' : String(it.gre_required)),
        },
        { type: 'url', name: 'apply_url', label: t('applyUrl'), wide: true },
        { type: 'markdown', name: 'description', label: t('descriptionField'), rows: 8, dir: 'auto' },
        { type: 'markdown', name: 'requirements', label: t('requirements'), rows: 5, dir: 'auto' },
        ...freshness,
      ]}
      transformPayload={(body) => ({
        ...body,
        gre_required: body.gre_required === 'true' ? true : body.gre_required === 'false' ? false : null,
        tuition_currency: typeof body.tuition_currency === 'string' ? body.tuition_currency.toUpperCase() : null,
      })}
    />
  );
}
