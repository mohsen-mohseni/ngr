'use client';

import { useTranslations } from 'next-intl';
import { AdminResource } from '@/components/admin/AdminResource';
import { useAffiliationFields, useDirectoryFilters, useFreshnessFields } from '@/components/admin/directory';
import { PublishedBadge, useEnumOptions } from '@/components/admin/shared';
import { ACADEMIC_TITLES, ACCEPTING_STUDENTS, type AdminProfessor } from '@/lib/api/types';
import { formatDate, formatNumber } from '@/lib/format';
import { useAppLocale } from '@/lib/hooks';

type Row = AdminProfessor & Record<string, unknown>;

export default function AdminProfessorsPage() {
  const t = useTranslations('admin.professors');
  const d = useTranslations('admin.directory');
  const title = useTranslations('enums.academicTitle');
  const locale = useAppLocale();
  const titleOptions = useEnumOptions('academicTitle', ACADEMIC_TITLES);
  const acceptingOptions = useEnumOptions('acceptingStudents', ACCEPTING_STUDENTS);
  const affiliation = useAffiliationFields();
  const freshness = useFreshnessFields();
  const filters = useDirectoryFilters();

  return (
    <AdminResource<Row>
      endpoint="/admin/professors"
      title={t('title')}
      description={t('description')}
      fetchDetail
      formSize="xl"
      defaults={{ title: 'professor', accepting_students: 'unknown', is_published: true, research_field_ids: [] }}
      filters={filters}
      columns={[
        {
          key: 'name',
          header: t('name'),
          cell: (p) => (
            <div>
              <div className="font-medium" dir="auto">{p.full_name}</div>
              <div className="text-xs text-slate-500">{title(p.title)}</div>
            </div>
          ),
        },
        { key: 'university', header: d('university'), cell: (p) => <bdi>{p.university.name}</bdi> },
        { key: 'email', header: t('email'), cell: (p) => (p.email ? <span dir="ltr" className="text-xs">{p.email}</span> : '—') },
        { key: 'views', header: d('views'), cell: (p) => formatNumber(p.view_count, locale) },
        { key: 'published', header: d('published'), cell: (p) => <PublishedBadge value={p.is_published} /> },
        { key: 'verified', header: d('lastVerified'), cell: (p) => formatDate(p.last_verified_at, locale) || '—' },
      ]}
      fields={[
        { type: 'text', name: 'full_name', label: t('name'), required: true, dir: 'ltr' },
        { type: 'select', name: 'title', label: t('academicTitle'), required: true, options: titleOptions },
        { type: 'text', name: 'slug', label: d('slug'), dir: 'ltr', hint: d('slugHint') },
        { type: 'select', name: 'accepting_students', label: t('accepting'), required: true, options: acceptingOptions },
        ...affiliation,
        { type: 'email', name: 'email', label: t('email') },
        { type: 'checkbox', name: 'email_hidden', label: t('emailHidden') },
        { type: 'url', name: 'profile_url', label: t('profileUrl') },
        { type: 'url', name: 'lab_url', label: t('labUrl') },
        { type: 'url', name: 'scholar_url', label: t('scholarUrl') },
        { type: 'url', name: 'personal_website_url', label: t('personalUrl') },
        { type: 'textarea', name: 'bio', label: t('bio'), rows: 5, wide: true, dir: 'auto' },
        ...freshness,
      ]}
    />
  );
}
