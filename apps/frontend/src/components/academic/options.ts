import 'server-only';
import { serverFetchSafe } from '@/lib/api/server';
import type { Country, Locale, ResearchField } from '@/lib/api/types';
import type { FilterOption } from './FilterBar';

export async function countryOptions(locale: Locale): Promise<FilterOption[]> {
  const countries = await serverFetchSafe<Country[]>('/countries', [], { locale, revalidate: 3600 });
  return countries
    .map((c) => ({ value: c.code, label: locale === 'fa' ? c.name_fa : c.name_en }))
    .sort((a, b) => a.label.localeCompare(b.label, locale));
}

/** Two-level taxonomy flattened into indented select options (parent includes its children server-side). */
export async function fieldOptions(locale: Locale): Promise<FilterOption[]> {
  const tree = await serverFetchSafe<ResearchField[]>('/research-fields', [], { locale, revalidate: 3600 });
  const name = (f: ResearchField) => (locale === 'fa' ? f.name_fa : f.name_en);
  const out: FilterOption[] = [];
  for (const parent of tree) {
    out.push({ value: parent.slug, label: name(parent) });
    for (const child of parent.children ?? []) out.push({ value: child.slug, label: `\u00A0\u00A0— ${name(child)}` });
  }
  return out;
}

export function enumOptions<T extends string>(values: readonly T[], label: (v: T) => string): FilterOption[] {
  return values.map((v) => ({ value: v, label: label(v) }));
}
