'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { api } from '@/lib/api/client';
import type { Country, Locale, ResearchField } from '@/lib/api/types';
import { useAppLocale } from '@/lib/hooks';
import { Badge } from '../ui/display';
import type { Option } from '../ui/MultiSelect';
import type { OptionLoader } from './AsyncSelect';
import { listLoader } from './fields';

type EnumNs =
  | 'degreeLevel'
  | 'serviceCategory'
  | 'orderStatus'
  | 'orderItemStatus'
  | 'serviceRequestStatus'
  | 'paymentStatus'
  | 'sessionStatus'
  | 'documentKind'
  | 'applicationStatus'
  | 'fundingStatus'
  | 'fundingType'
  | 'academicTitle'
  | 'acceptingStudents'
  | 'leadKind'
  | 'leadStatus'
  | 'articleStatus'
  | 'role'
  | 'currency';

/** Translated select options for an enum (labels from `enums.<ns>`). */
export function useEnumOptions<T extends string>(ns: EnumNs, values: readonly T[]): Option<string>[] {
  const t = useTranslations(`enums.${ns}`);
  return values.map((v) => ({ value: v, label: t(v) }));
}

export function useYesNoOptions(): Option<string>[] {
  const t = useTranslations('admin.common');
  return [
    { value: 'true', label: t('yes') },
    { value: 'false', label: t('no') },
  ];
}

export function PublishedBadge({ value }: { value: boolean }) {
  const t = useTranslations('admin.common');
  return <Badge tone={value ? 'success' : 'neutral'}>{value ? t('published') : t('hidden')}</Badge>;
}

export function YesNo({ value }: { value: boolean | null | undefined }) {
  const t = useTranslations('admin.common');
  if (value === null || value === undefined) return <span className="text-slate-400">—</span>;
  return <span>{value ? t('yes') : t('no')}</span>;
}

/** Countries from the admin endpoint (plain array) as id-valued options. */
export function useAdminCountryOptions(): Option<number>[] {
  const locale = useAppLocale();
  const q = useQuery({
    queryKey: ['admin', '/admin/countries', 'all', undefined],
    queryFn: () => api.get<Country[]>('/admin/countries'),
    staleTime: 5 * 60_000,
  });
  return (q.data ?? [])
    .map((c) => ({ value: c.id, label: locale === 'fa' ? c.name_fa : c.name_en }))
    .sort((a, b) => a.label.localeCompare(b.label, locale));
}

/** Flat research-field list (admin endpoint) as indented id-valued options. */
export function useAdminFieldOptions(): Option<number>[] {
  const locale = useAppLocale();
  const q = useQuery({
    queryKey: ['admin', '/admin/research-fields', 'all', undefined],
    queryFn: () => api.get<ResearchField[]>('/admin/research-fields'),
    staleTime: 5 * 60_000,
  });
  return fieldTreeOptions(q.data ?? [], locale);
}

export function fieldTreeOptions(rows: ResearchField[], locale: Locale): Option<number>[] {
  const name = (f: ResearchField) => (locale === 'fa' ? f.name_fa : f.name_en);
  const parents = rows.filter((f) => f.parent_id === null);
  const out: Option<number>[] = [];
  for (const p of parents) {
    out.push({ value: p.id, label: name(p) });
    for (const c of rows.filter((r) => r.parent_id === p.id)) out.push({ value: c.id, label: `— ${name(c)}` });
  }
  // Orphans (parent missing) are still selectable.
  for (const r of rows) if (!out.some((o) => o.value === r.id)) out.push({ value: r.id, label: name(r) });
  return out;
}

export const universityLoader: OptionLoader = listLoader('/admin/universities', (row) =>
  [row.name, row.name_fa].filter(Boolean).join(' — '),
);

/** Departments of the university currently selected in the form (`university_id`). */
export const departmentLoader: OptionLoader = async (_q, values) => {
  const id = values.university_id;
  if (typeof id !== 'number') return [];
  const u = await api.get<{ departments?: { id: number; name: string }[] }>(`/admin/universities/${id}`);
  return (u.departments ?? []).map((d) => ({ value: d.id, label: d.name }));
};

export const professorLoader: OptionLoader = listLoader(
  '/admin/professors',
  (row) => String(row.full_name),
  (values) => ({ university_id: typeof values.university_id === 'number' ? values.university_id : undefined }),
);

export const mentorLoader: OptionLoader = listLoader('/admin/users', (row) => `${row.full_name} (${row.email})`, () => ({
  role: 'mentor',
}));

/** Reads `{id, name}`-style nested refs from API records for async-select labels. */
export function refOption(ref: unknown, label: (r: Record<string, unknown>) => string): Option<number> | null {
  if (!ref || typeof ref !== 'object') return null;
  const r = ref as Record<string, unknown>;
  return typeof r.id === 'number' ? { value: r.id, label: label(r) } : null;
}

export function idOf(ref: unknown): number | null {
  return ref && typeof ref === 'object' && typeof (ref as { id?: unknown }).id === 'number'
    ? (ref as { id: number }).id
    : null;
}

export function idsOf(refs: unknown): number[] {
  return Array.isArray(refs) ? refs.map(idOf).filter((x): x is number => x !== null) : [];
}
