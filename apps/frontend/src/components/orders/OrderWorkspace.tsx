'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { Link } from '@/i18n/navigation';
import { api } from '@/lib/api/client';
import { ordersApi, sessionsApi } from '@/lib/api/endpoints';
import type { Order } from '@/lib/api/types';
import { formatDate, formatDateTime, formatMoney } from '@/lib/format';
import { useAppLocale } from '@/lib/hooks';
import { Alert, Card, CardBody, DefinitionList, PageHeader } from '../ui/display';
import { QueryState } from '../ui/QueryState';
import { StatusBadge } from '../ui/StatusBadge';
import { Tabs } from '../ui/Tabs';
import { AdminOrderControls } from './AdminOrderControls';
import { MessageThread } from './MessageThread';
import { OrderDocuments } from './OrderDocuments';
import { OrderItems } from './OrderItems';
import { PaymentPanel } from './PaymentPanel';
import { SessionList } from './SessionList';

export type OrderMode = 'student' | 'mentor' | 'admin';

const BACK: Record<OrderMode, string> = { student: '/dashboard/orders', mentor: '/mentor/orders', admin: '/admin/orders' };

/** One order seen by the student, the assigned mentor or an admin, with mode-specific actions. */
export function OrderWorkspace({ orderId, mode }: { orderId: number; mode: OrderMode }) {
  const query = useQuery({
    queryKey: mode === 'admin' ? ['admin', 'order', orderId] : ['order', orderId],
    queryFn: () => (mode === 'admin' ? api.get<Order>(`/admin/orders/${orderId}`) : ordersApi.get(orderId)),
    enabled: Number.isFinite(orderId),
  });
  return <QueryState query={query}>{(order) => <Workspace order={order} mode={mode} />}</QueryState>;
}

function PaymentResult() {
  const t = useTranslations('payments');
  const result = useSearchParams().get('payment');
  if (result === 'success') return <Alert tone="success">{t('resultSuccess')}</Alert>;
  if (result === 'failed') return <Alert tone="danger">{t('resultFailed')}</Alert>;
  return null;
}

function Workspace({ order, mode }: { order: Order; mode: OrderMode }) {
  const t = useTranslations('orders');
  const locale = useAppLocale();
  const [tab, setTab] = useState('messages');
  const sessions = useQuery({ queryKey: ['sessions', 'all'], queryFn: () => sessionsApi.list(), enabled: mode !== 'admin' });
  const orderSessions = sessions.data?.filter((s) => s.order_id === order.id) ?? [];
  const isActive = order.status === 'paid';

  return (
    <div className="space-y-6">
      <Link href={BACK[mode]} className="text-sm text-slate-500 hover:text-navy-800">
        ← {t('title')}
      </Link>
      <PageHeader
        title={
          <>
            {t('orderTitle')} <span dir="ltr">{order.number}</span>
          </>
        }
        actions={<StatusBadge ns="orderStatus" value={order.status} />}
      />
      {mode === 'student' && (
        <Suspense fallback={null}>
          <PaymentResult />
        </Suspense>
      )}

      <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-6">
          <OrderItems order={order} mode={mode} />
          {isActive || mode === 'admin' ? (
            <div>
              <Tabs
                value={tab}
                onChange={setTab}
                tabs={[
                  { id: 'messages', label: t('tabMessages') },
                  { id: 'documents', label: t('tabDocuments') },
                  ...(mode !== 'admin' ? [{ id: 'sessions', label: t('tabSessions') }] : []),
                ]}
              >
                {tab === 'messages' && <MessageThread orderId={order.id} />}
                {tab === 'documents' && <OrderDocuments orderId={order.id} canUpload={mode !== 'admin'} />}
                {tab === 'sessions' && (
                  <QueryState query={sessions}>
                    {() => (
                      <SessionList sessions={orderSessions} canManage={mode === 'mentor'} orderId={order.id} items={order.items} />
                    )}
                  </QueryState>
                )}
              </Tabs>
            </div>
          ) : (
            order.status !== 'cancelled' &&
            order.status !== 'refunded' && <Alert tone="info">{t('workspaceAfterPayment')}</Alert>
          )}
        </div>

        <aside className="space-y-6">
          <Card>
            <CardBody>
              <DefinitionList
                items={[
                  { label: t('student'), value: mode !== 'student' ? `${order.student.full_name}` : null },
                  { label: t('mentor'), value: order.mentor?.full_name ?? t('mentorPending') },
                  { label: t('subtotal'), value: formatMoney(order.subtotal, locale) },
                  {
                    label: t('discount'),
                    value: order.discount.amount > 0 ? `${formatMoney(order.discount, locale)} (${order.coupon_code ?? ''})` : null,
                  },
                  { label: t('total'), value: <strong>{formatMoney(order.total, locale)}</strong> },
                  { label: t('createdAt'), value: formatDate(order.created_at, locale) },
                  { label: t('paidAt'), value: order.paid_at ? formatDateTime(order.paid_at, locale) : null },
                ]}
              />
              {mode !== 'student' && (
                <p className="mt-3 text-xs text-slate-500" dir="ltr" style={{ textAlign: 'start' }}>
                  {order.student.email}
                </p>
              )}
              {mode === 'mentor' && (
                <Link href={`/mentor/students/${order.student.id}`} className="mt-2 inline-block text-sm font-medium text-navy-700 hover:underline">
                  {t('viewStudentProfile')}
                </Link>
              )}
            </CardBody>
          </Card>
          {mode === 'student' && <PaymentPanel order={order} />}
          {mode === 'admin' && <AdminOrderControls order={order} />}
        </aside>
      </div>
    </div>
  );
}
