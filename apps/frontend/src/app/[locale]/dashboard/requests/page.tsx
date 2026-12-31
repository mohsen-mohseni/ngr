'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { Button, buttonClasses } from '@/components/ui/Button';
import { EmptyState, PageHeader } from '@/components/ui/display';
import { QueryState } from '@/components/ui/QueryState';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Link } from '@/i18n/navigation';
import { requestsApi } from '@/lib/api/endpoints';
import { formatDate, formatMoney, localized } from '@/lib/format';
import { useAppLocale } from '@/lib/hooks';
import { useApiError } from '@/lib/useApiError';

export default function RequestsPage() {
  const t = useTranslations('requests');
  const locale = useAppLocale();
  const qc = useQueryClient();
  const { toastError } = useApiError();
  const query = useQuery({ queryKey: ['service-requests'], queryFn: requestsApi.list });
  const cancel = useMutation({
    mutationFn: (id: number) => requestsApi.cancel(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['service-requests'] }),
    onError: toastError,
  });

  return (
    <div>
      <PageHeader title={t('title')} description={t('description')} />
      <QueryState query={query}>
        {(items) =>
          items.length === 0 ? (
            <EmptyState
              title={t('empty')}
              description={t('emptyText')}
              action={
                <Link href="/services" className={buttonClasses('primary')}>
                  {t('browsePackages')}
                </Link>
              }
            />
          ) : (
            <ul className="space-y-4">
              {items.map((r) => (
                <li key={r.id} className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-navy-900">{localized(r.service, 'name', locale)}</p>
                      <p className="text-xs text-slate-500">{formatDate(r.created_at, locale)}</p>
                    </div>
                    <StatusBadge ns="serviceRequestStatus" value={r.status} />
                  </div>
                  <p className="mt-3 whitespace-pre-line text-sm text-slate-700" dir="auto">
                    {r.message}
                  </p>
                  {r.admin_note && (
                    <div className="mt-3 rounded-lg bg-navy-50 p-3 text-sm text-navy-900">
                      <p className="text-xs font-semibold">{t('consultantReply')}</p>
                      <p className="mt-1 whitespace-pre-line" dir="auto">
                        {r.admin_note}
                      </p>
                    </div>
                  )}
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    {r.status === 'quoted' && r.quoted_amount && (
                      <span className="text-sm font-semibold text-navy-900">
                        {t('quoted', { amount: formatMoney(r.quoted_amount, locale) })}
                      </span>
                    )}
                    {r.order_id && (
                      <Link href={`/dashboard/orders/${r.order_id}`} className={buttonClasses('gold', 'sm')}>
                        {t('viewOrder')}
                      </Link>
                    )}
                    {r.status === 'submitted' && (
                      <Button variant="ghost" size="sm" className="text-red-700" loading={cancel.isPending} onClick={() => cancel.mutate(r.id)}>
                        {t('cancel')}
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )
        }
      </QueryState>
    </div>
  );
}
