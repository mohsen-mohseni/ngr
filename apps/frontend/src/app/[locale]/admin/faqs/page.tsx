'use client';

import { useTranslations } from 'next-intl';
import { AdminResource } from '@/components/admin/AdminResource';
import { PublishedBadge } from '@/components/admin/shared';
import type { AdminFaq } from '@/lib/api/types';
import { useAppLocale } from '@/lib/hooks';

type Row = AdminFaq & Record<string, unknown>;

export default function AdminFaqsPage() {
  const t = useTranslations('admin.faqs');
  const locale = useAppLocale();
  return (
    <AdminResource<Row>
      endpoint="/admin/faqs"
      listMode="array"
      title={t('title')}
      description={t('description')}
      formSize="xl"
      defaults={{ is_published: true, sort_order: 0 }}
      columns={[
        {
          key: 'question',
          header: t('question'),
          cell: (f) => <span className="line-clamp-2 max-w-lg">{locale === 'fa' ? f.question_fa : f.question_en}</span>,
        },
        { key: 'category', header: t('category'), cell: (f) => f.category ?? '—' },
        { key: 'sort', header: t('sortOrder'), cell: (f) => f.sort_order },
        { key: 'published', header: t('state'), cell: (f) => <PublishedBadge value={f.is_published} /> },
      ]}
      fields={[
        { type: 'text', name: 'question_fa', label: t('questionFa'), required: true, wide: true, dir: 'rtl' },
        { type: 'markdown', name: 'answer_fa', label: t('answerFa'), required: true, rows: 6, dir: 'rtl' },
        { type: 'text', name: 'question_en', label: t('questionEn'), required: true, wide: true, dir: 'ltr' },
        { type: 'markdown', name: 'answer_en', label: t('answerEn'), required: true, rows: 6, dir: 'ltr' },
        { type: 'text', name: 'category', label: t('category'), hint: t('categoryHint') },
        { type: 'number', name: 'sort_order', label: t('sortOrder'), step: '1' },
        { type: 'checkbox', name: 'is_published', label: t('isPublished') },
      ]}
      transformPayload={(body) => ({ ...body, sort_order: body.sort_order ?? 0 })}
    />
  );
}
