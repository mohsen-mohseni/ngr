'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { SessionList } from '@/components/orders/SessionList';
import { PageHeader } from '@/components/ui/display';
import { Checkbox } from '@/components/ui/inputs';
import { QueryState } from '@/components/ui/QueryState';
import { sessionsApi } from '@/lib/api/endpoints';

export default function MentorSessionsPage() {
  const t = useTranslations('sessions');
  const [upcoming, setUpcoming] = useState(true);
  const query = useQuery({
    queryKey: ['sessions', upcoming ? 'upcoming' : 'all'],
    queryFn: () => sessionsApi.list(upcoming || undefined),
  });
  return (
    <div className="max-w-4xl">
      <PageHeader title={t('title')} description={t('mentorDescription')} />
      <Checkbox id="upcoming-only" label={t('upcomingOnly')} checked={upcoming} onChange={(e) => setUpcoming(e.target.checked)} className="mb-4" />
      <QueryState query={query}>{(sessions) => <SessionList sessions={sessions} canManage showStudent />}</QueryState>
    </div>
  );
}
