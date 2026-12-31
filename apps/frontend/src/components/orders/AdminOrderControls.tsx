'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { api } from '@/lib/api/client';
import type { Order, Paginated, User } from '@/lib/api/types';
import { useApiError } from '@/lib/useApiError';
import { Button } from '../ui/Button';
import { Card, CardBody, CardHeader } from '../ui/display';
import { Field } from '../ui/Field';
import { Select, Textarea } from '../ui/inputs';
import { useToast } from '../ui/Toast';

/** Admin-only: assign a mentor, cancel/refund, keep an internal note. */
export function AdminOrderControls({ order }: { order: Order }) {
  const t = useTranslations('orders.admin');
  const e = useTranslations('enums.orderStatus');
  const common = useTranslations('common');
  const qc = useQueryClient();
  const toast = useToast();
  const { toastError } = useApiError();
  const mentors = useQuery({
    queryKey: ['admin', 'mentors'],
    queryFn: () => api.get<Paginated<User>>('/admin/users', { role: 'mentor', page_size: 100 }),
  });
  const [mentorId, setMentorId] = useState(order.mentor ? String(order.mentor.id) : '');
  const [status, setStatus] = useState('');
  const [note, setNote] = useState(order.admin_note ?? '');

  const save = useMutation({
    mutationFn: () =>
      api.patch<Order>(`/admin/orders/${order.id}`, {
        mentor_id: mentorId ? Number(mentorId) : null,
        ...(status ? { status } : {}),
        admin_note: note.trim() || null,
      }),
    onSuccess: (data) => {
      qc.setQueryData(['admin', 'order', order.id], data);
      void qc.invalidateQueries({ queryKey: ['admin', 'orders'] });
      setStatus('');
      toast.success(common('saved'));
    },
    onError: toastError,
  });

  return (
    <Card>
      <CardHeader title={t('title')} />
      <CardBody className="space-y-4">
        <Field label={t('mentor')}>
          <Select value={mentorId} onChange={(ev) => setMentorId(ev.target.value)}>
            <option value="">{t('unassigned')}</option>
            {mentors.data?.items.map((m) => (
              <option key={m.id} value={m.id}>
                {m.full_name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('changeStatus')} hint={t('changeStatusHint')}>
          <Select value={status} onChange={(ev) => setStatus(ev.target.value)}>
            <option value="">{t('keepStatus', { status: e(order.status) })}</option>
            <option value="cancelled">{e('cancelled')}</option>
            <option value="refunded">{e('refunded')}</option>
          </Select>
        </Field>
        <Field label={t('note')}>
          <Textarea rows={3} value={note} onChange={(ev) => setNote(ev.target.value)} />
        </Field>
        <Button loading={save.isPending} onClick={() => save.mutate()}>
          {common('save')}
        </Button>
      </CardBody>
    </Card>
  );
}
