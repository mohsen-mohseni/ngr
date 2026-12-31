'use client';

import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { AdminResource } from '@/components/admin/AdminResource';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Badge } from '@/components/ui/display';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api/client';
import type { DeletionRequest } from '@/lib/api/types';
import { formatDateTime } from '@/lib/format';
import { useAppLocale } from '@/lib/hooks';
import { useApiError } from '@/lib/useApiError';

type Row = DeletionRequest & Record<string, unknown>;

export default function AdminDeletionRequestsPage() {
  const t = useTranslations('admin.deletionRequests');
  const locale = useAppLocale();
  const toast = useToast();
  const { toastError } = useApiError();
  const [target, setTarget] = useState<{ row: Row; done: () => void } | null>(null);

  const anonymize = useMutation({
    mutationFn: (userId: number) => api.post(`/admin/users/${userId}/anonymize`),
    onSuccess: () => {
      toast.success(t('anonymized'));
      target?.done();
      setTarget(null);
    },
    onError: toastError,
  });

  const reject = useMutation({
    mutationFn: ({ id }: { id: number; done: () => void }) =>
      api.post(`/admin/deletion-requests/${id}/reject`, { reason: null }),
    onSuccess: (_data, vars) => {
      toast.success(t('rejected'));
      vars.done();
    },
    onError: toastError,
  });

  return (
    <>
      <AdminResource<Row>
        endpoint="/admin/deletion-requests"
        listMode="array"
        title={t('title')}
        description={t('description')}
        filters={[
          {
            name: 'status',
            label: t('status'),
            options: ['pending', 'completed', 'rejected'].map((s) => ({ value: s, label: t(`statuses.${s}`) })),
          },
        ]}
        columns={[
          {
            key: 'user',
            header: t('user'),
            cell: (r) => (
              <div>
                <bdi>{r.user_full_name}</bdi>
                <div className="text-xs text-slate-500" dir="ltr">
                  {r.user_email}
                </div>
              </div>
            ),
          },
          { key: 'reason', header: t('reason'), className: 'min-w-60', cell: (r) => <span dir="auto">{r.reason ?? '—'}</span> },
          {
            key: 'status',
            header: t('status'),
            cell: (r) => (
              <Badge tone={r.status === 'pending' ? 'warning' : r.status === 'completed' ? 'success' : 'neutral'}>
                {t.has(`statuses.${r.status}`) ? t(`statuses.${r.status}`) : r.status}
              </Badge>
            ),
          },
          { key: 'created', header: t('requestedAt'), cell: (r) => formatDateTime(r.created_at, locale) },
          { key: 'completed', header: t('completedAt'), cell: (r) => formatDateTime(r.completed_at, locale) || '—' },
        ]}
        rowActions={(r, refresh) =>
          r.status === 'pending' ? (
            <div className="flex gap-2">
              <Button size="sm" variant="danger" onClick={() => setTarget({ row: r, done: refresh })}>
                {t('anonymize')}
              </Button>
              <Button
                size="sm"
                variant="secondary"
                loading={reject.isPending}
                onClick={() => reject.mutate({ id: r.id, done: refresh })}
              >
                {t('reject')}
              </Button>
            </div>
          ) : null
        }
      />
      <ConfirmDialog
        open={target !== null}
        onClose={() => setTarget(null)}
        title={t('confirmTitle')}
        description={target ? t('confirmText', { name: target.row.user_full_name, email: target.row.user_email }) : undefined}
        tone="danger"
        confirmLabel={t('anonymize')}
        loading={anonymize.isPending}
        onConfirm={() => target && anonymize.mutate(target.row.user_id)}
      />
    </>
  );
}
