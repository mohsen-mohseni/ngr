'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { UNREAD_COUNT_KEY } from '@/components/layout/NotificationBell';
import { Button } from '@/components/ui/Button';
import { EmptyState, PageHeader } from '@/components/ui/display';
import { Checkbox } from '@/components/ui/inputs';
import { Pagination } from '@/components/ui/Pagination';
import { QueryState } from '@/components/ui/QueryState';
import { useRouter } from '@/i18n/navigation';
import { notificationsApi } from '@/lib/api/endpoints';
import type { Notification } from '@/lib/api/types';
import { cn } from '@/lib/cn';
import { formatDateTime } from '@/lib/format';
import { useAppLocale } from '@/lib/hooks';
import { useApiError } from '@/lib/useApiError';

/** Strips a locale prefix from API-provided links so the locale-aware router can add the current one. */
function internalPath(link: string): string | null {
  if (/^https?:\/\//i.test(link)) return null;
  return link.replace(/^\/(fa|en)(?=\/|$)/, '') || '/';
}

export default function NotificationsPage() {
  const t = useTranslations('notifications');
  const locale = useAppLocale();
  const router = useRouter();
  const qc = useQueryClient();
  const { toastError } = useApiError();
  const [page, setPage] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const query = useQuery({
    queryKey: ['notifications', page, unreadOnly],
    queryFn: () => notificationsApi.list(page, unreadOnly),
  });
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['notifications'] });
    void qc.invalidateQueries({ queryKey: UNREAD_COUNT_KEY });
  };
  const markAll = useMutation({ mutationFn: notificationsApi.markAllRead, onSuccess: refresh, onError: toastError });

  async function open(n: Notification) {
    if (!n.is_read) {
      try {
        await notificationsApi.markRead(n.id);
        refresh();
      } catch (e) {
        toastError(e);
      }
    }
    if (n.link) {
      const path = internalPath(n.link);
      if (path) router.push(path);
      else window.open(n.link, '_blank', 'noopener,noreferrer');
    }
  }

  return (
    <div className="max-w-3xl">
      <PageHeader
        title={t('title')}
        actions={
          <Button variant="outline" size="sm" loading={markAll.isPending} onClick={() => markAll.mutate()}>
            {t('markAll')}
          </Button>
        }
      />
      <Checkbox
        id="unread-only"
        label={t('unreadOnly')}
        checked={unreadOnly}
        onChange={(e) => {
          setUnreadOnly(e.target.checked);
          setPage(1);
        }}
        className="mb-4"
      />
      <QueryState query={query}>
        {(data) =>
          data.items.length === 0 ? (
            <EmptyState title={t('empty')} />
          ) : (
            <>
              <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
                {data.items.map((n) => (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => void open(n)}
                      className={cn('block w-full px-4 py-3 text-start hover:bg-slate-50', !n.is_read && 'bg-gold-50/60')}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <p className={cn('text-sm', n.is_read ? 'text-slate-700' : 'font-semibold text-navy-900')}>{n.title}</p>
                        {!n.is_read && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-gold-500" aria-label={t('unread')} />}
                      </div>
                      <p className="mt-0.5 text-sm text-slate-600">{n.body}</p>
                      <p className="mt-1 text-xs text-slate-400">{formatDateTime(n.created_at, locale)}</p>
                    </button>
                  </li>
                ))}
              </ul>
              <Pagination page={data.page} pageSize={data.page_size} total={data.total} onChange={setPage} />
            </>
          )
        }
      </QueryState>
    </div>
  );
}
