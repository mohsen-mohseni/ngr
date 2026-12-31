'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { api } from '@/lib/api/client';
import { documentsApi, mentorApi, ordersApi } from '@/lib/api/endpoints';
import type { ID, Order, OrderItem, OrderItemStatus } from '@/lib/api/types';
import { useAuth } from '@/lib/auth';
import { formatDateTime, formatMoney, formatNumber, localized } from '@/lib/format';
import { useAppLocale } from '@/lib/hooks';
import { useApiError } from '@/lib/useApiError';
import { DocumentUploader } from '../dashboard/FileUpload';
import { Stars } from '../content/TestimonialList';
import { Button } from '../ui/Button';
import { Card, CardBody, CardHeader } from '../ui/display';
import { Field } from '../ui/Field';
import { Checkbox, Input, Select, Textarea } from '../ui/inputs';
import { Modal } from '../ui/Modal';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/Toast';
import type { OrderMode } from './OrderWorkspace';

export function OrderItems({ order, mode }: { order: Order; mode: OrderMode }) {
  const t = useTranslations('orders.items');
  const locale = useAppLocale();
  const [delivering, setDelivering] = useState<OrderItem | null>(null);
  const [reviewing, setReviewing] = useState<OrderItem | null>(null);
  const [adminEditing, setAdminEditing] = useState<OrderItem | null>(null);
  const qc = useQueryClient();
  const { toastError } = useApiError();
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['order', order.id] });
    void qc.invalidateQueries({ queryKey: ['orders'] });
  };

  const confirm = useMutation({ mutationFn: (id: ID) => ordersApi.confirmItem(id), onSuccess: refresh, onError: toastError });
  const setStatus = useMutation({
    mutationFn: ({ id, status }: { id: ID; status: 'in_progress' | 'not_started' }) => mentorApi.updateItem(id, status),
    onSuccess: refresh,
    onError: toastError,
  });

  const active = order.status === 'paid';

  return (
    <Card>
      <CardHeader title={t('title')} />
      <CardBody className="p-0">
        <ul className="divide-y divide-slate-100">
          {order.items.map((item) => (
            <li key={item.id} className="flex flex-wrap items-start justify-between gap-4 px-5 py-4">
              <div className="min-w-0 space-y-1">
                <p className="font-medium text-navy-900">
                  {localized(item, 'title', locale)}
                  {item.quantity > 1 && <span className="text-slate-500"> × {formatNumber(item.quantity, locale)}</span>}
                </p>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <StatusBadge ns="orderItemStatus" value={item.status} />
                  <span>{formatMoney(item.unit_price, locale)}</span>
                  {item.revisions_allowed > 0 && (
                    <span>
                      {t('revisions', {
                        used: formatNumber(item.revisions_used, locale),
                        allowed: formatNumber(item.revisions_allowed, locale),
                      })}
                    </span>
                  )}
                  {item.delivered_at && <span>{t('deliveredAt', { date: formatDateTime(item.delivered_at, locale) })}</span>}
                </div>
                {item.review && (
                  <div className="flex items-center gap-2 text-xs text-slate-600">
                    <Stars rating={item.review.rating} label={`${item.review.rating}/5`} />
                    <span className="line-clamp-1">{item.review.comment}</span>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {mode === 'student' && item.status === 'delivered' && (
                  <>
                    <Button size="sm" loading={confirm.isPending} onClick={() => confirm.mutate(item.id)}>
                      {t('confirm')}
                    </Button>
                  </>
                )}
                {mode === 'student' && item.status === 'completed' && !item.review && (
                  <Button size="sm" variant="outline" onClick={() => setReviewing(item)}>
                    {t('review')}
                  </Button>
                )}
                {mode === 'mentor' && active && ['not_started', 'in_progress', 'delivered'].includes(item.status) && (
                  <>
                    {item.status === 'not_started' && (
                      <Button size="sm" variant="outline" onClick={() => setStatus.mutate({ id: item.id, status: 'in_progress' })}>
                        {t('start')}
                      </Button>
                    )}
                    <Button
                      size="sm"
                      onClick={() => setDelivering(item)}
                      disabled={item.revisions_allowed > 0 && item.revisions_used >= item.revisions_allowed}
                    >
                      {item.revisions_used > 0 ? t('deliverRevision') : t('deliver')}
                    </Button>
                  </>
                )}
                {mode === 'admin' && (
                  <Button size="sm" variant="outline" onClick={() => setAdminEditing(item)}>
                    {t('adjust')}
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
        {mode === 'student' && order.items.some((i) => i.status === 'delivered') && (
          <p className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">{t('confirmHint')}</p>
        )}
      </CardBody>
      {delivering && <DeliverDialog order={order} item={delivering} onClose={() => setDelivering(null)} onDone={refresh} />}
      {reviewing && <ReviewDialog item={reviewing} onClose={() => setReviewing(null)} onDone={refresh} />}
      {adminEditing && <AdminItemDialog item={adminEditing} onClose={() => setAdminEditing(null)} onDone={refresh} />}
    </Card>
  );
}

function DeliverDialog({ order, item, onClose, onDone }: { order: Order; item: OrderItem; onClose: () => void; onDone: () => void }) {
  const t = useTranslations('orders.items');
  const common = useTranslations('common');
  const locale = useAppLocale();
  const qc = useQueryClient();
  const { toastError } = useApiError();
  const [note, setNote] = useState('');
  const [docIds, setDocIds] = useState<ID[]>([]);
  const docs = useQuery({ queryKey: ['documents', order.id], queryFn: () => documentsApi.list(order.id) });

  const deliver = useMutation({
    mutationFn: () => mentorApi.deliverItem(item.id, { note: note.trim() || undefined, document_ids: docIds }),
    onSuccess: () => {
      onDone();
      void qc.invalidateQueries({ queryKey: ['messages', order.id] });
      onClose();
    },
    onError: toastError,
  });

  return (
    <Modal
      open
      onClose={onClose}
      title={t('deliverTitle', { item: localized(item, 'title', locale) })}
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {common('cancel')}
          </Button>
          <Button loading={deliver.isPending} onClick={() => deliver.mutate()}>
            {t('deliver')}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="text-sm text-slate-600">{t('deliverHint')}</p>
        <Field label={t('deliverNote')}>
          <Textarea rows={4} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-slate-700">{t('attachDocuments')}</legend>
          <div className="max-h-48 space-y-1 overflow-y-auto">
            {docs.data?.map((d) => (
              <Checkbox
                key={d.id}
                id={`deliver-doc-${d.id}`}
                label={d.title}
                checked={docIds.includes(d.id)}
                onChange={(e) => setDocIds((prev) => (e.target.checked ? [...prev, d.id] : prev.filter((x) => x !== d.id)))}
                className="flex"
              />
            ))}
          </div>
        </fieldset>
        <div className="rounded-lg bg-slate-50 p-3">
          <DocumentUploader
            compact
            orderId={order.id}
            orderItemId={item.id}
            defaultKind="deliverable"
            onUploaded={(doc) => {
              setDocIds((prev) => [...prev, doc.id]);
              void qc.invalidateQueries({ queryKey: ['documents', order.id] });
            }}
          />
        </div>
      </div>
    </Modal>
  );
}

function ReviewDialog({ item, onClose, onDone }: { item: OrderItem; onClose: () => void; onDone: () => void }) {
  const t = useTranslations('orders.review');
  const common = useTranslations('common');
  const { user } = useAuth();
  const toast = useToast();
  const { toastError } = useApiError();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [displayName, setDisplayName] = useState(user?.full_name ?? '');
  const [allowPublish, setAllowPublish] = useState(true);
  const [error, setError] = useState<string>();

  const submit = useMutation({
    mutationFn: () =>
      ordersApi.reviewItem(item.id, { rating, comment: comment.trim(), display_name: displayName.trim(), allow_publish: allowPublish }),
    onSuccess: () => {
      toast.success(t('thanks'));
      onDone();
      onClose();
    },
    onError: toastError,
  });

  return (
    <Modal
      open
      onClose={onClose}
      title={t('title')}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {common('cancel')}
          </Button>
          <Button
            loading={submit.isPending}
            onClick={() => {
              if (comment.trim().length < 10) setError('minLength10');
              else submit.mutate();
            }}
          >
            {t('submit')}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-slate-700">{t('rating')}</legend>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setRating(n)}
                aria-pressed={rating === n}
                aria-label={t('stars', { count: n })}
                className={`text-2xl ${n <= rating ? 'text-gold-500' : 'text-slate-300'}`}
              >
                ★
              </button>
            ))}
          </div>
        </fieldset>
        <Field label={t('comment')} error={error} required>
          <Textarea rows={4} value={comment} onChange={(e) => setComment(e.target.value)} />
        </Field>
        <Field label={t('displayName')} hint={t('displayNameHint')}>
          <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
        </Field>
        <Checkbox id="allow-publish" label={t('allowPublish')} checked={allowPublish} onChange={(e) => setAllowPublish(e.target.checked)} />
      </div>
    </Modal>
  );
}

function AdminItemDialog({ item, onClose, onDone }: { item: OrderItem; onClose: () => void; onDone: () => void }) {
  const t = useTranslations('orders.items');
  const e = useTranslations('enums.orderItemStatus');
  const common = useTranslations('common');
  const { toastError } = useApiError();
  const [status, setStatus] = useState<OrderItemStatus>(item.status);
  const [revisions, setRevisions] = useState(String(item.revisions_allowed));

  const save = useMutation({
    mutationFn: () =>
      api.patch(`/admin/order-items/${item.id}`, { status, revisions_allowed: Math.max(0, Number(revisions) || 0) }),
    onSuccess: () => {
      onDone();
      onClose();
    },
    onError: toastError,
  });

  return (
    <Modal
      open
      onClose={onClose}
      title={t('adjust')}
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {common('cancel')}
          </Button>
          <Button loading={save.isPending} onClick={() => save.mutate()}>
            {common('save')}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label={t('status')}>
          <Select value={status} onChange={(ev) => setStatus(ev.target.value as OrderItemStatus)}>
            {(['not_started', 'in_progress', 'delivered', 'completed', 'cancelled'] as const).map((s) => (
              <option key={s} value={s}>
                {e(s)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('revisionsAllowed')}>
          <Input type="number" min={0} value={revisions} onChange={(ev) => setRevisions(ev.target.value)} />
        </Field>
      </div>
    </Modal>
  );
}
