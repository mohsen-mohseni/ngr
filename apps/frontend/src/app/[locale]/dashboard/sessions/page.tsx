'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { SessionList } from '@/components/orders/SessionList';
import { PageHeader } from '@/components/ui/display';
import { QueryState } from '@/components/ui/QueryState';
import { sessionsApi } from '@/lib/api/endpoints';

export default function StudentSessionsPage() {
  const t = useTranslations('sessions');
  const query = useQuery({ queryKey: ['sessions', 'all'], queryFn: () => sessionsApi.list() });
  return (
    <div className="max-w-4xl">
      <PageHeader title={t('title')} description={t('description')} />
      <QueryState query={query}>{(sessions) => <SessionList sessions={sessions} canManage={false} showStudent />}</QueryState>
    </div>
  );
}
