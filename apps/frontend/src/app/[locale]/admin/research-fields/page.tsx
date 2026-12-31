'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { AdminResource } from '@/components/admin/AdminResource';
import { api } from '@/lib/api/client';
import type { ResearchField } from '@/lib/api/types';
import { useAppLocale } from '@/lib/hooks';

type Row = ResearchField & { sort_order?: number } & Record<string, unknown>;

export default function AdminResearchFieldsPage() {
  const t = useTranslations('admin.researchFields');
  const locale = useAppLocale();
  // Same cache entry as the AdminResource list, so parents stay in sync after edits.
  const all = useQuery({
    queryKey: ['admin', '/admin/research-fields', 'all', undefined],
    queryFn: () => api.get<Row[]>('/admin/research-fields'),
  });
  const rows = all.data ?? [];
  const name = (f: ResearchField) => (locale === 'fa' ? f.name_fa : f.name_en);
  const parentName = (id: number | null) => {
    const p = id === null ? undefined : rows.find((r) => r.id === id);
    return p ? name(p) : null;
  };
  const topLevel = rows.filter((r) => r.parent_id === null);

  return (
    <AdminResource<Row>
      endpoint="/admin/research-fields"
      listMode="array"
      title={t('title')}
      description={t('description')}
      formSize="md"
      defaults={{ sort_order: 0 }}
      filters={[
        {
          name: 'parent_id',
          label: t('parent'),
          options: topLevel.map((p) => ({ value: String(p.id), label: name(p) })),
        },
      ]}
      columns={[
        { key: 'name_fa', header: t('nameFa'), cell: (f) => f.name_fa },
        { key: 'name_en', header: t('nameEn'), cell: (f) => <span dir="ltr">{f.name_en}</span> },
        { key: 'parent', header: t('parent'), cell: (f) => parentName(f.parent_id) ?? <span className="text-slate-400">{t('topLevel')}</span> },
        { key: 'slug', header: t('slug'), cell: (f) => <span dir="ltr" className="text-slate-500">{f.slug}</span> },
      ]}
      fields={(item) => [
        { type: 'text', name: 'name_fa', label: t('nameFa'), required: true, dir: 'rtl' },
        { type: 'text', name: 'name_en', label: t('nameEn'), required: true, dir: 'ltr' },
        {
          type: 'select',
          name: 'parent_id',
          label: t('parent'),
          numeric: true,
          hint: t('parentHint'),
          options: topLevel.filter((p) => p.id !== item?.id).map((p) => ({ value: String(p.id), label: name(p) })),
        },
        { type: 'text', name: 'slug', label: t('slug'), dir: 'ltr', hint: t('slugHint') },
        { type: 'number', name: 'sort_order', label: t('sortOrder'), step: '1' },
      ]}
      transformPayload={(body) => ({ ...body, sort_order: body.sort_order ?? 0 })}
    />
  );
}
