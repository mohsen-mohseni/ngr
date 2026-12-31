'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { useApiError } from '@/lib/useApiError';
import { Button } from './Button';
import { Alert, Skeleton } from './display';

/** Minimal shape shared by useQuery and useInfiniteQuery results. */
export interface QueryLike<T> {
  isPending: boolean;
  isError: boolean;
  error: unknown;
  data: T | undefined;
  refetch: () => unknown;
}

/** Renders loading skeleton / error with retry / content for a TanStack query. */
export function QueryState<T>({
  query,
  children,
  skeleton,
}: {
  query: QueryLike<T>;
  children: (data: T) => ReactNode;
  skeleton?: ReactNode;
}) {
  const t = useTranslations('common');
  const { messageFor } = useApiError();
  if (query.isPending) {
    return (
      <div aria-busy="true" aria-live="polite">
        {skeleton ?? (
          <div className="space-y-3">
            <Skeleton className="h-6 w-1/3" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        )}
        <span className="sr-only">{t('loading')}</span>
      </div>
    );
  }
  if (query.isError) {
    return (
      <Alert
        tone="danger"
        title={t('loadFailed')}
        action={
          <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
            {t('retry')}
          </Button>
        }
      >
        {messageFor(query.error)}
      </Alert>
    );
  }
  return <>{children(query.data as T)}</>;
}
