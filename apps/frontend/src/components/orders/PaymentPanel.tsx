'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Link } from '@/i18n/navigation';
import { isApiError } from '@/lib/api/errors';
import { ordersApi, paymentsApi, publicApi } from '@/lib/api/endpoints';
import type { Order } from '@/lib/api/types';
import { formatDateTime, formatMoney } from '@/lib/format';
import { useAppLocale } from '@/lib/hooks';
import { useApiError } from '@/lib/useApiError';
import { Markdown } from '../content/Markdown';
import { validateFile, ACCEPTED_TYPES } from '../dashboard/FileUpload';
import { Button, buttonClasses } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Alert, Card, CardBody, CardHeader } from '../ui/display';
import { DateInput } from '../ui/DateInput';
import { Field } from '../ui/Field';
import { Input, Textarea } from '../ui/inputs';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/Toast';

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Payment options for a student's pending order: Zarinpal (IRR) or manual transfer with receipt. */
export function PaymentPanel({ order }: { order: Order }) {
  const t = useTranslations('payments');
  const errors = useTranslations('errors');
  const locale = useAppLocale();
  const qc = useQueryClient();
  const toast = useToast();
  const { messageFor, toastError } = useApiError();
  const [error, setError] = useState<{ code: string | null; message: string } | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [receipt, setReceipt] = useState<File | null>(null);
  const [reference, setReference] = useState('');
  const [paidAt, setPaidAt] = useState<string | null>(todayIso());
  const [note, setNote] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ receipt?: string; reference?: string; paidAt?: string }>({});

  const instructions = useQuery({
    queryKey: ['payment-instructions', order.currency],
    queryFn: () => publicApi.paymentInstructions(order.currency),
    enabled: order.status === 'pending_payment',
    staleTime: 10 * 60_000,
  });
  const payments = useQuery({ queryKey: ['payments'], queryFn: paymentsApi.list });
  const orderPayments = payments.data?.filter((p) => p.order_id === order.id) ?? [];

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['order', order.id] });
    void qc.invalidateQueries({ queryKey: ['orders'] });
    void qc.invalidateQueries({ queryKey: ['payments'] });
  };

  const handleError = (e: unknown) =>
    setError({ code: isApiError(e) && e.code === 'email_not_verified' ? e.code : null, message: messageFor(e) });

  const zarinpal = useMutation({
    mutationFn: () => paymentsApi.zarinpal(order.id),
    onSuccess: ({ redirect_url }) => {
      window.location.assign(redirect_url);
    },
    onError: handleError,
  });

  const manual = useMutation({
    mutationFn: () => paymentsApi.manual(order.id, { receipt: receipt!, reference: reference.trim(), paid_at: paidAt!, payer_note: note.trim() || undefined }),
    onSuccess: () => {
      toast.success(t('manualSubmitted'));
      refresh();
    },
    onError: handleError,
  });

  const cancel = useMutation({
    mutationFn: () => ordersApi.cancel(order.id),
    onSuccess: refresh,
    onError: toastError,
  });

  function submitManual() {
    const fe: typeof fieldErrors = {};
    if (!receipt) fe.receipt = t('receiptRequired');
    else {
      const invalid = validateFile(receipt);
      if (invalid) fe.receipt = errors(invalid);
    }
    if (!reference.trim()) fe.reference = 'required';
    if (!paidAt) fe.paidAt = 'required';
    setFieldErrors(fe);
    if (Object.keys(fe).length === 0) {
      setError(null);
      manual.mutate();
    }
  }

  const instructionText = instructions.data ? (locale === 'fa' ? instructions.data.instructions_fa : instructions.data.instructions_en) : '';

  return (
    <Card>
      <CardHeader title={t('title')} description={t('amountDue', { amount: formatMoney(order.total, locale) })} />
      <CardBody className="space-y-5">
        {error &&
          (error.code === 'email_not_verified' ? (
            <Alert tone="warning" title={t('verifyFirstTitle')}>
              {t('verifyFirst')}
            </Alert>
          ) : (
            <Alert tone="danger">{error.message}</Alert>
          ))}

        {order.status === 'awaiting_verification' && <Alert tone="info">{t('awaitingVerification')}</Alert>}

        {order.status === 'pending_payment' && (
          <>
            {order.expires_at && (
              <p className="text-sm text-slate-600">{t('expiresAt', { date: formatDateTime(order.expires_at, locale) })}</p>
            )}
            {order.currency === 'IRR' && (
              <div className="rounded-lg border border-navy-100 bg-navy-50/50 p-4">
                <p className="font-medium text-navy-900">{t('onlineTitle')}</p>
                <p className="mt-1 text-sm text-slate-600">{t('onlineText')}</p>
                <Button className="mt-3" variant="gold" loading={zarinpal.isPending} onClick={() => zarinpal.mutate()}>
                  {t('payOnline')}
                </Button>
              </div>
            )}

            <div className="rounded-lg border border-slate-200 p-4">
              <p className="font-medium text-navy-900">{t('manualTitle')}</p>
              {instructionText ? (
                <Markdown source={instructionText} className="prose-sm mt-2" />
              ) : (
                <p className="mt-1 text-sm text-slate-600">{t('manualFallback')}</p>
              )}
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field label={t('receipt')} error={fieldErrors.receipt} hint={t('receiptHint')} required>
                  <Input type="file" accept={ACCEPTED_TYPES} className="py-1.5" onChange={(e) => setReceipt(e.target.files?.[0] ?? null)} />
                </Field>
                <Field label={t('reference')} error={fieldErrors.reference} hint={t('referenceHint')} required>
                  <Input dir="ltr" value={reference} onChange={(e) => setReference(e.target.value)} />
                </Field>
                <Field label={t('paidAt')} error={fieldErrors.paidAt} required>
                  <DateInput value={paidAt} onChange={setPaidAt} />
                </Field>
                <Field label={t('payerNote')}>
                  <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
                </Field>
              </div>
              <Button className="mt-3" variant="secondary" loading={manual.isPending} onClick={submitManual}>
                {t('submitManual')}
              </Button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
              <Link href="/legal/refund-policy" className="text-navy-700 hover:underline">
                {t('refundPolicy')}
              </Link>
              <Button variant="ghost" size="sm" className="text-red-700" onClick={() => setConfirmCancel(true)}>
                {t('cancelOrder')}
              </Button>
            </div>
          </>
        )}

        {orderPayments.length > 0 && (
          <div>
            <p className="mb-2 text-sm font-medium text-slate-700">{t('history')}</p>
            <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 text-sm">
              {orderPayments.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                  <span>
                    {t(`method.${p.method}`)} · {formatMoney(p.amount, locale)}
                    {p.reference && <span dir="ltr"> · {p.reference}</span>}
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="text-xs text-slate-500">{formatDateTime(p.created_at, locale)}</span>
                    <StatusBadge ns="paymentStatus" value={p.status} />
                  </span>
                  {p.admin_note && <p className="w-full text-xs text-slate-500">{p.admin_note}</p>}
                </li>
              ))}
            </ul>
          </div>
        )}

        {order.status === 'paid' && (
          <div className="flex justify-end">
            <button type="button" onClick={() => window.print()} className={buttonClasses('outline', 'sm')}>
              {t('printReceipt')}
            </button>
          </div>
        )}
      </CardBody>
      <ConfirmDialog
        open={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        title={t('cancelTitle')}
        description={t('cancelConfirm')}
        tone="danger"
        loading={cancel.isPending}
        onConfirm={() => {
          cancel.mutate();
          setConfirmCancel(false);
        }}
      />
    </Card>
  );
}
