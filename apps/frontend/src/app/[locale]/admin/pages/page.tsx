'use client';

import { useTranslations } from 'next-intl';
import { AdminResource } from '@/components/admin/AdminResource';
import { PublishedBadge } from '@/components/admin/shared';
import type { AdminPage } from '@/lib/api/types';
import { formatDate } from '@/lib/format';
import { useAppLocale } from '@/lib/hooks';

type Row = AdminPage & Record<string, unknown>;

export default function AdminPagesPage() {
  const t = useTranslations('admin.pages');
  const locale = useAppLocale();
  return (
    <AdminResource<Row>
      endpoint="/admin/pages"
      listMode="array"
      title={t('title')}
      description={t('description')}
      fetchDetail
      formSize="xl"
      defaults={{ is_published: true }}
      columns={[
        { key: 'slug', header: t('slug'), cell: (p) => <code dir="ltr">{p.slug}</code> },
        { key: 'title', header: t('pageTitle'), cell: (p) => (locale === 'fa' ? p.title_fa : p.title_en) },
        { key: 'published', header: t('state'), cell: (p) => <PublishedBadge value={p.is_published} /> },
        { key: 'updated', header: t('updatedAt'), cell: (p) => formatDate(p.updated_at, locale) },
      ]}
      fields={[
        { type: 'text', name: 'slug', label: t('slug'), required: true, dir: 'ltr', hint: t('slugHint') },
        { type: 'checkbox', name: 'is_published', label: t('isPublished') },
        { type: 'text', name: 'title_fa', label: t('titleFa'), required: true, dir: 'rtl' },
        { type: 'text', name: 'title_en', label: t('titleEn'), required: true, dir: 'ltr' },
        { type: 'markdown', name: 'body_fa', label: t('bodyFa'), required: true, rows: 16, dir: 'rtl' },
        { type: 'markdown', name: 'body_en', label: t('bodyEn'), required: true, rows: 16, dir: 'ltr' },
        { type: 'textarea', name: 'seo_description_fa', label: t('seoFa'), rows: 2, dir: 'rtl' },
        { type: 'textarea', name: 'seo_description_en', label: t('seoEn'), rows: 2, dir: 'ltr' },
      ]}
    />
  );
}
