'use client';

import { useTranslations } from 'next-intl';
import type { FieldConfig } from './fields';
import type { ListFilter } from './AdminResource';
import { departmentLoader, idOf, idsOf, refOption, universityLoader, useAdminFieldOptions, useYesNoOptions } from './shared';

/** Fields shared by every directory entity (FreshnessIn on the backend). */
export function useFreshnessFields(): FieldConfig[] {
  const t = useTranslations('admin.directory');
  return [
    { type: 'checkbox', name: 'is_published', label: t('isPublished') },
    { type: 'datetime', name: 'last_verified_at', label: t('lastVerified'), hint: t('lastVerifiedHint') },
    { type: 'url', name: 'source_url', label: t('sourceUrl') },
    { type: 'textarea', name: 'note_fa', label: t('noteFa'), rows: 3, dir: 'rtl', hint: t('noteFaHint') },
  ];
}

/** university_id / department_id / research_field_ids fields used by professors, positions and programs. */
export function useAffiliationFields(): FieldConfig[] {
  const t = useTranslations('admin.directory');
  const fieldOptions = useAdminFieldOptions();
  return [
    {
      type: 'async-select',
      name: 'university_id',
      label: t('university'),
      required: true,
      load: universityLoader,
      fromItem: (it) => idOf(it.university),
      knownFromItem: (it) => refOption(it.university, (u) => String(u.name)),
    },
    {
      type: 'async-select',
      name: 'department_id',
      label: t('department'),
      load: departmentLoader,
      deps: ['university_id'],
      fromItem: (it) => idOf(it.department),
      knownFromItem: (it) => refOption(it.department, (d) => String(d.name)),
    },
    {
      type: 'multiselect',
      name: 'research_field_ids',
      label: t('researchFields'),
      options: fieldOptions,
      wide: true,
      fromItem: (it) => idsOf(it.research_fields),
    },
  ];
}

/** Filters supported by the admin directory list endpoints. */
export function useDirectoryFilters(): ListFilter[] {
  const t = useTranslations('admin.directory');
  const yesNo = useYesNoOptions();
  return [
    { name: 'published', label: t('published'), options: yesNo },
    {
      name: 'stale_days',
      label: t('stale'),
      options: [
        { value: '90', label: t('staleDays', { days: 90 }) },
        { value: '180', label: t('staleDays', { days: 180 }) },
        { value: '365', label: t('staleDays', { days: 365 }) },
      ],
    },
  ];
}
