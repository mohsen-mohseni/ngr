'use client';

import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { AdminResource } from '@/components/admin/AdminResource';
import { useEnumOptions } from '@/components/admin/shared';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useToast } from '@/components/ui/Toast';
import { Link } from '@/i18n/navigation';
import { api, documentDownloadUrl } from '@/lib/api/client';
import { PAYMENT_STATUSES, type Payment } from '@/lib/api/types';
import { formatDateTime, formatMoney } from '@/lib/format';
import { useAppLocale } from '@/lib/hooks';
import { useApiError } from '@/lib/useApiError';

type Row = Payment & Record<string, unknown>;
type Action = 'approve' | 'reject' | 'refund';

export default function AdminPaymentsPage() {
  const t = useTranslations('admin.payments');
  const pm = useTranslations('payments.method');
  const locale = useAppLocale();
  const toast = useToast();
  const { toastError } = useApiError();
  const statusOptions = useEnumOptions('paymentStatus', PAYMENT_STATUSES);
  const [pending, setPending] = useState<{ row: Row; action: Action; done: () => void } | null>(null);

  const act = useMutation({
    mutationFn: ({ id, action, note }: { id: number; action: Action; note: string }) =>
      api.post(`/admin/payments/${id}/${action}`, { admin_note: note.trim() || null }),
    onSuccess: (_d, vars) => {
      toast.success(t(`done.${vars.action}`));
      pending?.done();
      setPending(null);
    },
    onError: toastError,
  });

  return (
    <>
      <AdminResource<Row>
        endpoint="/admin/payments"
        title={t('title')}
        description={t('description')}
        searchable={false}
        filters={[{ name: 'status', label: t('status'), options: statusOptions }]}
        columns={[
          {
            key: 'order',
            header: t('order'),
            cell: (p) => (
              <Link href={`/admin/orders/${p.order_id}`} className="font-medium text-navy-700 hover:underline" dir="ltr">
                {p.order_number}
              </Link>
            ),
          },
          { key: 'method', header: t('method'), cell: (p) => pm(p.method) },
          { key: 'amount', header: t('amount'), cell: (p) => formatMoney(p.amount, locale) },
          { key: 'status', header: t('status'), cell: (p) => <StatusBadge ns="paymentStatus" value={p.status} /> },
          {
            key: 'reference',
            header: t('reference'),
            cell: (p) => (
              <div className="text-xs">
                {p.reference && <div dir="ltr">{p.reference}</div>}
                {p.gateway_ref && <div dir="ltr" className="text-slate-500">{p.gateway_ref}</div>}
                {p.payer_note && <div className="mt-1 text-slate-600" dir="auto">{p.payer_note}</div>}
                {p.admin_note && <div className="mt-1 text-amber-800" dir="auto">{p.admin_note}</div>}
              </div>
            ),
          },
          { key: 'paid', header: t('paidAt'), cell: (p) => formatDateTime(p.paid_at ?? p.created_at, locale) },
          {
            key: 'receipt',
            header: t('receipt'),
            cell: (p) =>
              p.receipt_document_id ? (
                <a href={documentDownloadUrl(p.receipt_document_id)} target="_blank" rel="noopener" className="text-navy-700 hover:underline">
                  {t('download')}
                </a>
              ) : (
                <span className="text-slate-400">—</span>
              ),
          },
        ]}
        rowActions={(p, refresh) => (
          <>
            {p.status === 'pending_verification' && (
              <>
                <Button size="sm" onClick={() => setPending({ row: p, action: 'approve', done: refresh })}>
                  {t('approve')}
                </Button>
                <Button size="sm" variant="ghost" className="text-red-700" onClick={() => setPending({ row: p, action: 'reject', done: refresh })}>
                  {t('reject')}
                </Button>
              </>
            )}
            {p.status === 'succeeded' && (
              <Button size="sm" variant="ghost" onClick={() => setPending({ row: p, action: 'refund', done: refresh })}>
                {t('refund')}
              </Button>
            )}
          </>
        )}
      />
      <ConfirmDialog
        key={pending ? `${pending.row.id}-${pending.action}` : 'none'}
        open={pending !== null}
        onClose={() => setPending(null)}
        title={pending ? t(`confirm.${pending.action}Title`) : ''}
        description={pending ? t(`confirm.${pending.action}Text`, { amount: formatMoney(pending.row.amount, locale) }) : undefined}
        withNote={t('note')}
        noteRequired={pending?.action !== 'approve'}
        tone={pending?.action === 'approve' ? 'primary' : 'danger'}
        confirmLabel={pending ? t(pending.action) : undefined}
        loading={act.isPending}
        onConfirm={(note) => pending && act.mutate({ id: pending.row.id, action: pending.action, note })}
      />
    </>
  );
}
