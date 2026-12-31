'use client';

import { useTranslations } from 'next-intl';
import { AdminResource } from '@/components/admin/AdminResource';
import type { Country } from '@/lib/api/types';

type Row = Country & Record<string, unknown>;

export default function AdminCountriesPage() {
  const t = useTranslations('admin.countries');
  return (
    <AdminResource<Row>
      endpoint="/admin/countries"
      listMode="array"
      title={t('title')}
      description={t('description')}
      formSize="md"
      columns={[
        { key: 'code', header: t('code'), cell: (c) => <code dir="ltr">{c.code}</code> },
        { key: 'name_fa', header: t('nameFa'), cell: (c) => c.name_fa },
        { key: 'name_en', header: t('nameEn'), cell: (c) => <span dir="ltr">{c.name_en}</span> },
        { key: 'slug', header: t('slug'), cell: (c) => <span dir="ltr" className="text-slate-500">{c.slug}</span> },
      ]}
      fields={[
        { type: 'text', name: 'code', label: t('code'), required: true, dir: 'ltr', hint: t('codeHint') },
        { type: 'text', name: 'slug', label: t('slug'), dir: 'ltr', hint: t('slugHint') },
        { type: 'text', name: 'name_fa', label: t('nameFa'), required: true, dir: 'rtl' },
        { type: 'text', name: 'name_en', label: t('nameEn'), required: true, dir: 'ltr' },
      ]}
      transformPayload={(body) => ({ ...body, code: typeof body.code === 'string' ? body.code.toUpperCase() : body.code })}
    />
  );
}
