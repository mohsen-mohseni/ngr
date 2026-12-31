'use client';

import { useTranslations } from 'next-intl';
import { AdminResource } from '@/components/admin/AdminResource';
import { useEnumOptions } from '@/components/admin/shared';
import { Badge } from '@/components/ui/display';
import { ARTICLE_STATUSES, type AdminArticle } from '@/lib/api/types';
import { formatDate } from '@/lib/format';
import { useAppLocale } from '@/lib/hooks';

type Row = AdminArticle & Record<string, unknown>;

export default function AdminArticlesPage() {
  const t = useTranslations('admin.articles');
  const status = useTranslations('enums.articleStatus');
  const locale = useAppLocale();
  const statusOptions = useEnumOptions('articleStatus', ARTICLE_STATUSES);
  const localeOptions = [
    { value: 'fa', label: t('localeFa') },
    { value: 'en', label: t('localeEn') },
  ];

  return (
    <AdminResource<Row>
      endpoint="/admin/articles"
      title={t('title')}
      description={t('description')}
      fetchDetail
      formSize="xl"
      defaults={{ locale: 'fa', status: 'draft' }}
      filters={[{ name: 'locale', label: t('locale'), options: localeOptions }]}
      columns={[
        {
          key: 'title',
          header: t('articleTitle'),
          cell: (a) => (
            <div className="max-w-md">
              <div className="font-medium" dir={a.locale === 'fa' ? 'rtl' : 'ltr'}>
                {a.title}
              </div>
              <div className="text-xs text-slate-500" dir="ltr">
                /{a.locale}/articles/{a.slug}
              </div>
            </div>
          ),
        },
        { key: 'locale', header: t('locale'), cell: (a) => a.locale.toUpperCase() },
        {
          key: 'status',
          header: t('status'),
          cell: (a) => <Badge tone={a.status === 'published' ? 'success' : 'neutral'}>{status(a.status)}</Badge>,
        },
        { key: 'published', header: t('publishedAt'), cell: (a) => formatDate(a.published_at, locale) || '—' },
        {
          key: 'translations',
          header: t('translations'),
          cell: (a) => (a.translations.length ? a.translations.map((x) => x.locale.toUpperCase()).join(', ') : '—'),
        },
      ]}
      fields={[
        { type: 'text', name: 'title', label: t('articleTitle'), required: true, wide: true, dir: 'auto' },
        { type: 'select', name: 'locale', label: t('locale'), required: true, options: localeOptions },
        { type: 'text', name: 'slug', label: t('slug'), dir: 'ltr', hint: t('slugHint') },
        { type: 'select', name: 'status', label: t('status'), required: true, options: statusOptions },
        { type: 'datetime', name: 'published_at', label: t('publishedAt'), hint: t('publishedAtHint') },
        { type: 'text', name: 'translation_group', label: t('translationGroup'), dir: 'ltr', hint: t('translationGroupHint') },
        { type: 'image', name: 'cover_image_url', label: t('cover') },
        { type: 'textarea', name: 'excerpt', label: t('excerpt'), rows: 3, wide: true, dir: 'auto' },
        { type: 'markdown', name: 'body_markdown', label: t('body'), required: true, rows: 20, dir: 'auto' },
        { type: 'text', name: 'seo_title', label: t('seoTitle'), wide: true, dir: 'auto' },
        { type: 'textarea', name: 'seo_description', label: t('seoDescription'), rows: 2, wide: true, dir: 'auto' },
      ]}
    />
  );
}
