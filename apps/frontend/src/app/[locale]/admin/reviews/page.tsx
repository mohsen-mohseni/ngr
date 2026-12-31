'use client';

import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { AdminResource } from '@/components/admin/AdminResource';
import { PublishedBadge } from '@/components/admin/shared';
import { Stars } from '@/components/content/TestimonialList';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/display';
import { api } from '@/lib/api/client';
import type { AdminReview } from '@/lib/api/types';
import { formatDate } from '@/lib/format';
import { useAppLocale } from '@/lib/hooks';
import { useApiError } from '@/lib/useApiError';

type Row = AdminReview & Record<string, unknown>;

export default function AdminReviewsPage() {
  const t = useTranslations('admin.reviews');
  const locale = useAppLocale();
  const { toastError } = useApiError();
  const toggle = useMutation({
    mutationFn: ({ id, publish }: { id: number; publish: boolean; done: () => void }) =>
      api.patch(`/admin/reviews/${id}`, { is_published: publish }),
    onSuccess: (_d, v) => v.done(),
    onError: toastError,
  });

  return (
    <AdminResource<Row>
      endpoint="/admin/reviews"
      title={t('title')}
      description={t('description')}
      searchable={false}
      canCreate={false}
      canDelete={false}
      updateMethod="PATCH"
      formSize="md"
      columns={[
        { key: 'rating', header: t('rating'), cell: (r) => <Stars rating={r.rating} label={t('ratingLabel', { rating: r.rating })} /> },
        {
          key: 'comment',
          header: t('comment'),
          className: 'min-w-72',
          cell: (r) => (
            <div>
              <p className="whitespace-pre-line text-sm" dir="auto">
                {r.comment}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                — <bdi>{r.display_name}</bdi> (<bdi>{r.student_name}</bdi>, <span dir="ltr">{r.student_email}</span>) · <bdi>{r.locale === 'fa' ? r.service_title_fa : r.service_title_en}</bdi> · {r.locale.toUpperCase()} · {t('orderItem', { id: r.order_item_id })}
              </p>
            </div>
          ),
        },
        {
          key: 'consent',
          header: t('consent'),
          cell: (r) => <Badge tone={r.allow_publish ? 'success' : 'warning'}>{r.allow_publish ? t('consentYes') : t('consentNo')}</Badge>,
        },
        { key: 'published', header: t('state'), cell: (r) => <PublishedBadge value={r.is_published} /> },
        { key: 'created', header: t('created'), cell: (r) => formatDate(r.created_at, locale) },
      ]}
      rowActions={(r, refresh) =>
        r.is_published ? (
          <Button size="sm" variant="ghost" onClick={() => toggle.mutate({ id: r.id, publish: false, done: refresh })}>
            {t('unpublish')}
          </Button>
        ) : r.allow_publish ? (
          <Button size="sm" onClick={() => toggle.mutate({ id: r.id, publish: true, done: refresh })}>
            {t('publish')}
          </Button>
        ) : null
      }
      fields={(item) => [
        { type: 'text', name: 'display_name', label: t('displayName'), required: true, wide: true, hint: t('displayNameHint') },
        ...(item?.allow_publish
          ? [{ type: 'checkbox' as const, name: 'is_published', label: t('isPublished'), wide: true }]
          : [
              {
                type: 'custom' as const,
                name: '__consent',
                label: '',
                readOnly: true,
                wide: true,
                render: () => <p className="text-sm text-amber-800">{t('noConsent')}</p>,
              },
            ]),
      ]}
      transformPayload={(body, item) => ({
        display_name: body.display_name,
        is_published: item?.allow_publish ? Boolean(body.is_published) : false,
      })}
    />
  );
}
