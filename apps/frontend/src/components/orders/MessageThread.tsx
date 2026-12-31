'use client';

import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { documentDownloadUrl } from '@/lib/api/client';
import { documentsApi, ordersApi } from '@/lib/api/endpoints';
import type { ID, Message } from '@/lib/api/types';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/cn';
import { formatDateTime } from '@/lib/format';
import { useAppLocale } from '@/lib/hooks';
import { useApiError } from '@/lib/useApiError';
import { validateFile, ACCEPTED_TYPES } from '../dashboard/FileUpload';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/display';
import { Textarea } from '../ui/inputs';
import { QueryState } from '../ui/QueryState';

const PAGE = 30;

/** Per-order conversation with attachments. Polls every 20s while open. */
export function MessageThread({ orderId, readOnly }: { orderId: ID; readOnly?: boolean }) {
  const t = useTranslations('messages');
  const errors = useTranslations('errors');
  const locale = useAppLocale();
  const { user } = useAuth();
  const qc = useQueryClient();
  const { toastError } = useApiError();
  const [body, setBody] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);
  const bottomRef = useRef<HTMLDivElement>(null);

  // Pages are fetched newest-first: the first page is the latest messages; "load older" walks back.
  const query = useInfiniteQuery({
    queryKey: ['messages', orderId],
    queryFn: ({ pageParam }) => ordersApi.messages(orderId, { limit: PAGE, before_id: pageParam ?? undefined }),
    initialPageParam: null as ID | null,
    getNextPageParam: (last: Message[]) => (last.length < PAGE ? undefined : last[0]?.id),
    refetchInterval: 20_000,
  });

  const messages = (query.data?.pages ?? []).slice().reverse().flat();
  const lastId = messages[messages.length - 1]?.id;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'nearest' });
  }, [lastId]);

  const send = useMutation({
    mutationFn: async () => {
      const uploaded = await Promise.all(
        files.map((f) => documentsApi.upload({ file: f, title: f.name, kind: 'other', order_id: orderId })),
      );
      return ordersApi.sendMessage(orderId, body.trim(), uploaded.map((d) => d.id));
    },
    onSuccess: () => {
      setBody('');
      setFiles([]);
      setFileInputKey((k) => k + 1);
      void qc.invalidateQueries({ queryKey: ['messages', orderId] });
      void qc.invalidateQueries({ queryKey: ['documents', orderId] });
    },
    onError: toastError,
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!body.trim() && files.length === 0) return;
    send.mutate();
  }

  function onFiles(list: FileList | null) {
    const chosen = Array.from(list ?? []);
    const bad = chosen.map(validateFile).find(Boolean);
    setFileError(bad ? errors(bad) : null);
    setFiles(bad ? [] : chosen.slice(0, 5));
  }

  return (
    <div className="flex flex-col rounded-xl border border-slate-200 bg-white">
      <div className="max-h-[32rem] min-h-48 overflow-y-auto p-4" aria-live="polite">
        {query.hasNextPage && (
          <div className="mb-3 text-center">
            <Button variant="ghost" size="sm" loading={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
              {t('loadOlder')}
            </Button>
          </div>
        )}
        <QueryState query={query}>
          {() =>
            messages.length === 0 ? (
              <EmptyState title={t('empty')} description={readOnly ? undefined : t('emptyText')} />
            ) : (
              <ol className="space-y-3">
                {messages.map((m) => {
                  const mine = m.sender.id === user?.id;
                  return (
                    <li key={m.id} className={cn('flex', mine ? 'justify-end' : 'justify-start')}>
                      <div
                        className={cn(
                          'max-w-[85%] rounded-2xl px-4 py-2.5 text-sm',
                          mine ? 'rounded-ee-sm bg-navy-800 text-white' : 'rounded-es-sm bg-slate-100 text-slate-900',
                        )}
                      >
                        <p className={cn('mb-0.5 text-xs font-semibold', mine ? 'text-gold-300' : 'text-navy-700')}>
                          {mine ? t('you') : m.sender.full_name}
                          {!mine && m.sender.role_hint !== 'student' && <span className="font-normal"> · {t(`role.${m.sender.role_hint}`)}</span>}
                        </p>
                        {m.body && (
                          <p className="whitespace-pre-wrap break-words leading-relaxed" dir="auto">
                            {m.body}
                          </p>
                        )}
                        {m.attachments.length > 0 && (
                          <ul className="mt-2 space-y-1">
                            {m.attachments.map((a) => (
                              <li key={a.id}>
                                <a
                                  href={documentDownloadUrl(a.id)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className={cn('text-xs underline', mine ? 'text-gold-200' : 'text-navy-700')}
                                >
                                  📎 <bdi>{a.title}</bdi>
                                </a>
                              </li>
                            ))}
                          </ul>
                        )}
                        <p className={cn('mt-1 text-[11px]', mine ? 'text-slate-300' : 'text-slate-500')}>
                          {formatDateTime(m.created_at, locale)}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )
          }
        </QueryState>
        <div ref={bottomRef} />
      </div>
      {!readOnly && (
        <form onSubmit={onSubmit} className="space-y-2 border-t border-slate-100 p-3">
          <label htmlFor={`msg-${orderId}`} className="sr-only">
            {t('placeholder')}
          </label>
          <Textarea
            id={`msg-${orderId}`}
            rows={3}
            dir="auto"
            value={body}
            placeholder={t('placeholder')}
            onChange={(e) => setBody(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) onSubmit(e);
            }}
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-slate-500">
              <label className="cursor-pointer text-navy-700 hover:underline">
                {t('attach')}
                <input key={fileInputKey} type="file" multiple accept={ACCEPTED_TYPES} className="sr-only" onChange={(e) => onFiles(e.target.files)} />
              </label>
              {files.length > 0 && <span className="ms-2">{files.map((f) => f.name).join('، ')}</span>}
              {fileError && <span className="ms-2 text-red-600">{fileError}</span>}
            </div>
            <Button type="submit" size="sm" loading={send.isPending} disabled={!body.trim() && files.length === 0}>
              {t('send')}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
