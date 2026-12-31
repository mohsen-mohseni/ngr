'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { OrderTable } from '@/components/orders/OrderTable';
import { buttonClasses } from '@/components/ui/Button';
import { EmptyState, PageHeader } from '@/components/ui/display';
import { QueryState } from '@/components/ui/QueryState';
import { Link } from '@/i18n/navigation';
import { ordersApi } from '@/lib/api/endpoints';

export default function StudentOrdersPage() {
  const t = useTranslations('orders');
  const query = useQuery({ queryKey: ['orders'], queryFn: ordersApi.list });
  return (
    <div>
      <PageHeader
        title={t('title')}
        description={t('description')}
        actions={
          <Link href="/services" className={buttonClasses('primary')}>
            {t('browseServices')}
          </Link>
        }
      />
      <QueryState query={query}>
        {(orders) => (
          <OrderTable
            orders={orders}
            basePath="/dashboard/orders"
            empty={
              <EmptyState
                title={t('empty')}
                description={t('emptyText')}
                action={
                  <Link href="/services" className={buttonClasses('primary')}>
                    {t('browseServices')}
                  </Link>
                }
              />
            }
          />
        )}
      </QueryState>
    </div>
  );
}
