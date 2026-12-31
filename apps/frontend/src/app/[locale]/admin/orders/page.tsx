'use client';

import { useTranslations } from 'next-intl';
import { AdminResource } from '@/components/admin/AdminResource';
import { useEnumOptions } from '@/components/admin/shared';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Link, useRouter } from '@/i18n/navigation';
import { ORDER_STATUSES, type Order } from '@/lib/api/types';
import { formatDate, formatMoney } from '@/lib/format';
import { useAppLocale } from '@/lib/hooks';

type Row = Order & Record<string, unknown>;

export default function AdminOrdersPage() {
  const t = useTranslations('admin.orders');
  const locale = useAppLocale();
  const router = useRouter();
  const statusOptions = useEnumOptions('orderStatus', ORDER_STATUSES);

  return (
    <AdminResource<Row>
      endpoint="/admin/orders"
      title={t('title')}
      description={t('description')}
      filters={[{ name: 'status', label: t('status'), options: statusOptions }]}
      onRowClick={(o) => router.push(`/admin/orders/${o.id}`)}
      columns={[
        {
          key: 'number',
          header: t('number'),
          cell: (o) => (
            <Link href={`/admin/orders/${o.id}`} className="font-medium text-navy-700 hover:underline" dir="ltr">
              {o.number}
            </Link>
          ),
        },
        {
          key: 'student',
          header: t('student'),
          cell: (o) => (
            <div>
              <bdi>{o.student.full_name}</bdi>
              <div className="text-xs text-slate-500" dir="ltr">
                {o.student.email}
              </div>
            </div>
          ),
        },
        {
          key: 'items',
          header: t('items'),
          cell: (o) => (
            <span className="line-clamp-2">{o.items.map((i) => (locale === 'fa' ? i.title_fa : i.title_en)).join(locale === 'fa' ? '، ' : ', ')}</span>
          ),
        },
        { key: 'status', header: t('status'), cell: (o) => <StatusBadge ns="orderStatus" value={o.status} /> },
        { key: 'total', header: t('total'), cell: (o) => formatMoney(o.total, locale) },
        { key: 'mentor', header: t('mentor'), cell: (o) => o.mentor?.full_name ?? <span className="text-slate-400">—</span> },
        { key: 'created', header: t('created'), cell: (o) => formatDate(o.created_at, locale) },
      ]}
    />
  );
}
