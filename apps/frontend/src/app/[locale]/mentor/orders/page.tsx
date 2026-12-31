'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { OrderTable } from '@/components/orders/OrderTable';
import { EmptyState, PageHeader } from '@/components/ui/display';
import { Select } from '@/components/ui/inputs';
import { QueryState } from '@/components/ui/QueryState';
import { usePathname, useRouter } from '@/i18n/navigation';
import { mentorApi } from '@/lib/api/endpoints';
import { ORDER_ITEM_STATUSES } from '@/lib/api/types';

export default function MentorOrdersPage() {
  return (
    <Suspense fallback={null}>
      <MentorOrders />
    </Suspense>
  );
}

function MentorOrders() {
  const t = useTranslations('mentor.orders');
  const e = useTranslations('enums.orderItemStatus');
  const router = useRouter();
  const pathname = usePathname();
  const itemStatus = useSearchParams().get('item_status') ?? '';
  const query = useQuery({
    queryKey: ['mentor', 'orders', itemStatus],
    queryFn: () => mentorApi.orders({ item_status: itemStatus || undefined }),
  });

  return (
    <div>
      <PageHeader title={t('title')} description={t('description')} />
      <div className="mb-4 max-w-xs">
        <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
          {t('filterItemStatus')}
          <Select
            value={itemStatus}
            onChange={(ev) => router.replace(ev.target.value ? `${pathname}?item_status=${ev.target.value}` : pathname)}
          >
            <option value="">{t('all')}</option>
            {ORDER_ITEM_STATUSES.map((s) => (
              <option key={s} value={s}>
                {e(s)}
              </option>
            ))}
          </Select>
        </label>
      </div>
      <QueryState query={query}>
        {(orders) => <OrderTable orders={orders} basePath="/mentor/orders" showStudent empty={<EmptyState title={t('empty')} />} />}
      </QueryState>
    </div>
  );
}
