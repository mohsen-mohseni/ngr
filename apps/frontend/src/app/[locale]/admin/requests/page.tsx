'use client';

import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { AdminResource } from '@/components/admin/AdminResource';
import { useEnumOptions } from '@/components/admin/shared';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Field } from '@/components/ui/Field';
import { Input, Select, Textarea } from '@/components/ui/inputs';
import { Modal } from '@/components/ui/Modal';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useToast } from '@/components/ui/Toast';
import { Link } from '@/i18n/navigation';
import { api } from '@/lib/api/client';
import { CURRENCIES, SERVICE_REQUEST_STATUSES, type Currency, type ServiceRequest } from '@/lib/api/types';
import { displayToMinor, formatDate, formatMoney, localized } from '@/lib/format';
import { useAppLocale } from '@/lib/hooks';
import { useApiError } from '@/lib/useApiError';

type Row = ServiceRequest & Record<string, unknown>;

export default function AdminRequestsPage() {
  const t = useTranslations('admin.requests');
  const locale = useAppLocale();
  const statusOptions = useEnumOptions('serviceRequestStatus', SERVICE_REQUEST_STATUSES);
  const [quoting, setQuoting] = useState<{ row: Row; done: () => void } | null>(null);
  const [rejecting, setRejecting] = useState<{ row: Row; done: () => void } | null>(null);
  const { toastError } = useApiError();
  const toast = useToast();

  const reject = useMutation({
    mutationFn: ({ id, note }: { id: number; note: string }) =>
      api.post(`/admin/service-requests/${id}/reject`, { admin_note: note }),
    onSuccess: () => {
      toast.success(t('rejected'));
      rejecting?.done();
      setRejecting(null);
    },
    onError: toastError,
  });

  return (
    <>
      <AdminResource<Row>
        endpoint="/admin/service-requests"
        title={t('title')}
        description={t('description')}
        searchable={false}
        filters={[{ name: 'status', label: t('status'), options: statusOptions }]}
        columns={[
          {
            key: 'student',
            header: t('student'),
            cell: (r) => (
              <div>
                <bdi>{r.student.full_name}</bdi>
                <div className="text-xs text-slate-500" dir="ltr">
                  {r.student.email}
                </div>
              </div>
            ),
          },
          { key: 'service', header: t('service'), cell: (r) => localized(r.service, 'name', locale) },
          {
            key: 'message',
            header: t('message'),
            className: 'min-w-72',
            cell: (r) => (
              <p className="whitespace-pre-line text-sm" dir="auto">
                {r.message}
              </p>
            ),
          },
          { key: 'currency', header: t('currency'), cell: (r) => r.preferred_currency },
          { key: 'status', header: t('status'), cell: (r) => <StatusBadge ns="serviceRequestStatus" value={r.status} /> },
          {
            key: 'quote',
            header: t('quote'),
            cell: (r) =>
              r.quoted_amount ? (
                <div>
                  {formatMoney(r.quoted_amount, locale)}
                  {r.order_id && (
                    <Link href={`/admin/orders/${r.order_id}`} className="block text-xs text-navy-700 hover:underline">
                      {t('viewOrder')}
                    </Link>
                  )}
                </div>
              ) : (
                (r.admin_note ?? <span className="text-slate-400">—</span>)
              ),
          },
          { key: 'created', header: t('created'), cell: (r) => formatDate(r.created_at, locale) },
        ]}
        rowActions={(r, refresh) =>
          r.status === 'submitted' ? (
            <>
              <Button size="sm" onClick={() => setQuoting({ row: r, done: refresh })}>
                {t('sendQuote')}
              </Button>
              <Button size="sm" variant="ghost" className="text-red-700" onClick={() => setRejecting({ row: r, done: refresh })}>
                {t('reject')}
              </Button>
            </>
          ) : null
        }
      />
      {quoting && (
        <QuoteDialog
          request={quoting.row}
          onClose={() => setQuoting(null)}
          onDone={() => {
            quoting.done();
            setQuoting(null);
          }}
        />
      )}
      <ConfirmDialog
        open={rejecting !== null}
        onClose={() => setRejecting(null)}
        title={t('rejectTitle')}
        description={t('rejectHint')}
        withNote={t('rejectNote')}
        noteRequired
        tone="danger"
        confirmLabel={t('reject')}
        loading={reject.isPending}
        onConfirm={(note) => rejecting && reject.mutate({ id: rejecting.row.id, note })}
      />
    </>
  );
}

function QuoteDialog({ request, onClose, onDone }: { request: ServiceRequest; onClose: () => void; onDone: () => void }) {
  const t = useTranslations('admin.requests');
  const common = useTranslations('common');
  const v = useTranslations('validation');
  const cur = useTranslations('enums.currency');
  const toast = useToast();
  const { messageFor } = useApiError();
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<Currency>(request.preferred_currency);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const quote = useMutation({
    mutationFn: () =>
      api.post(`/admin/service-requests/${request.id}/quote`, {
        amount: displayToMinor(Number(amount), currency),
        currency,
        admin_note: note.trim() || null,
      }),
    onSuccess: () => {
      toast.success(t('quoted'));
      onDone();
    },
    onError: (e) => setError(messageFor(e)),
  });

  const amountInvalid = amount !== '' && !(Number(amount) > 0);

  return (
    <Modal open onClose={onClose} title={t('quoteTitle')}>
      <form
        noValidate
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!(Number(amount) > 0)) {
            setError(v('number'));
            return;
          }
          setError(null);
          quote.mutate();
        }}
      >
        <p className="text-sm text-slate-600">{t('quoteHint')}</p>
        {error && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('amount')} required error={amountInvalid ? 'number' : undefined} hint={currency === 'IRR' ? t('amountHintIrr') : undefined}>
            <Input type="number" dir="ltr" min={0} step="any" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </Field>
          <Field label={t('currency')} required>
            <Select value={currency} onChange={(e) => setCurrency(e.target.value as Currency)}>
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {cur(c)}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label={t('quoteNote')} hint={t('quoteNoteHint')}>
          <Textarea rows={4} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <Button variant="outline" onClick={onClose}>
            {common('cancel')}
          </Button>
          <Button type="submit" loading={quote.isPending}>
            {t('sendQuote')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
