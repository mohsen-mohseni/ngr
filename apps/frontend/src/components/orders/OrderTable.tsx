'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { useRouter } from '@/i18n/navigation';
import type { Order } from '@/lib/api/types';
import { formatDate, formatMoney, formatNumber, localized } from '@/lib/format';
import { useAppLocale } from '@/lib/hooks';
import { Badge } from '../ui/display';
import { StatusBadge } from '../ui/StatusBadge';
import { DataTable } from '../ui/Table';

/** Order list shared by student, mentor and admin areas; `basePath` decides where rows link to. */
export function OrderTable({
  orders,
  basePath,
  showStudent,
  empty,
}: {
  orders: Order[];
  basePath: string;
  showStudent?: boolean;
  empty: ReactNode;
}) {
  const t = useTranslations('orders');
  const locale = useAppLocale();
  const router = useRouter();

  return (
    <DataTable<Order>
      rows={orders}
      rowKey={(o) => o.id}
      onRowClick={(o) => router.push(`${basePath}/${o.id}`)}
      empty={empty}
      columns={[
        {
          key: 'number',
          header: t('number'),
          cell: (o) => (
            <div>
              <span className="font-medium text-navy-900" dir="ltr">
                {o.number}
              </span>
              {o.unread_messages > 0 && (
                <Badge tone="gold" className="ms-2">
                  {t('unread', { count: formatNumber(o.unread_messages, locale) })}
                </Badge>
              )}
            </div>
          ),
        },
        ...(showStudent
          ? [{ key: 'student', header: t('student'), cell: (o: Order) => o.student.full_name }]
          : []),
        {
          key: 'items',
          header: t('itemsColumn'),
          cell: (o) => (
            <span className="line-clamp-2 text-slate-700">{o.items.map((i) => localized(i, 'title', locale)).join('، ')}</span>
          ),
        },
        { key: 'status', header: t('status'), cell: (o) => <StatusBadge ns="orderStatus" value={o.status} /> },
        { key: 'total', header: t('total'), cell: (o) => <span className="whitespace-nowrap">{formatMoney(o.total, locale)}</span> },
        { key: 'date', header: t('date'), cell: (o) => <span className="whitespace-nowrap">{formatDate(o.created_at, locale)}</span> },
      ]}
    />
  );
}
