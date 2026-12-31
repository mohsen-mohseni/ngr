'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { AdminResource } from '@/components/admin/AdminResource';
import { DepartmentsDialog } from '@/components/admin/DepartmentsDialog';
import { useDirectoryFilters, useFreshnessFields } from '@/components/admin/directory';
import { PublishedBadge, useAdminCountryOptions } from '@/components/admin/shared';
import { Button } from '@/components/ui/Button';
import type { AdminUniversity } from '@/lib/api/types';
import { formatDate, formatNumber } from '@/lib/format';
import { useAppLocale } from '@/lib/hooks';

type Row = AdminUniversity & Record<string, unknown>;

export default function AdminUniversitiesPage() {
  const t = useTranslations('admin.universities');
  const d = useTranslations('admin.directory');
  const locale = useAppLocale();
  const countries = useAdminCountryOptions();
  const freshness = useFreshnessFields();
  const filters = useDirectoryFilters();
  const [departmentsOf, setDepartmentsOf] = useState<Row | null>(null);

  return (
    <>
      <AdminResource<Row>
        endpoint="/admin/universities"
        title={t('title')}
        description={t('description')}
        fetchDetail
        formSize="xl"
        defaults={{ is_published: true }}
        filters={[
          { name: 'country_id', label: d('country'), options: countries.map((c) => ({ value: String(c.value), label: c.label })) },
          ...filters,
        ]}
        columns={[
          {
            key: 'name',
            header: t('name'),
            cell: (u) => (
              <div>
                <div className="font-medium" dir="auto">{u.name}</div>
                {u.name_fa && <div className="text-xs text-slate-500">{u.name_fa}</div>}
              </div>
            ),
          },
          { key: 'country', header: d('country'), cell: (u) => (locale === 'fa' ? u.country.name_fa : u.country.name_en) },
          {
            key: 'counts',
            header: t('counts'),
            cell: (u) =>
              t('countsValue', {
                professors: formatNumber(u.professor_count, locale),
                positions: formatNumber(u.open_position_count, locale),
                programs: formatNumber(u.program_count, locale),
              }),
          },
          { key: 'published', header: d('published'), cell: (u) => <PublishedBadge value={u.is_published} /> },
          { key: 'verified', header: d('lastVerified'), cell: (u) => formatDate(u.last_verified_at, locale) || '—' },
        ]}
        rowActions={(u) => (
          <Button size="sm" variant="ghost" onClick={() => setDepartmentsOf(u)}>
            {t('departments')}
          </Button>
        )}
        fields={[
          { type: 'text', name: 'name', label: t('nameEn'), required: true, dir: 'ltr', hint: t('nameHint') },
          { type: 'text', name: 'name_fa', label: t('nameFa'), dir: 'rtl' },
          { type: 'text', name: 'slug', label: d('slug'), dir: 'ltr', hint: d('slugHint') },
          {
            type: 'select',
            name: 'country_id',
            label: d('country'),
            required: true,
            numeric: true,
            options: countries.map((c) => ({ value: String(c.value), label: c.label })),
            fromItem: (it) => (it as AdminUniversity).country?.id,
          },
          { type: 'text', name: 'city', label: t('city') },
          { type: 'url', name: 'website_url', label: t('website') },
          { type: 'text', name: 'ranking_note', label: t('rankingNote'), hint: t('rankingHint') },
          { type: 'image', name: 'logo_url', label: t('logo') },
          { type: 'textarea', name: 'description', label: t('descriptionField'), rows: 5, wide: true },
          ...freshness,
        ]}
      />
      {departmentsOf && (
        <DepartmentsDialog universityId={departmentsOf.id} title={departmentsOf.name} onClose={() => setDepartmentsOf(null)} />
      )}
    </>
  );
}
