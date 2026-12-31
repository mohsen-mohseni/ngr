'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { EmptyState, PageHeader } from '@/components/ui/display';
import { QueryState } from '@/components/ui/QueryState';
import { DataTable } from '@/components/ui/Table';
import { useRouter } from '@/i18n/navigation';
import { mentorApi } from '@/lib/api/endpoints';
import type { MentorStudentSummary } from '@/lib/api/types';
import { formatNumber } from '@/lib/format';
import { useAppLocale } from '@/lib/hooks';

export default function MentorStudentsPage() {
  const t = useTranslations('mentor.students');
  const locale = useAppLocale();
  const router = useRouter();
  const query = useQuery({ queryKey: ['mentor', 'students'], queryFn: mentorApi.students });

  return (
    <div>
      <PageHeader title={t('title')} description={t('description')} />
      <QueryState query={query}>
        {(students) => (
          <DataTable<MentorStudentSummary>
            rows={students}
            rowKey={(s) => s.id}
            onRowClick={(s) => router.push(`/mentor/students/${s.id}`)}
            empty={<EmptyState title={t('empty')} />}
            columns={[
              { key: 'name', header: t('name'), cell: (s) => <span className="font-medium text-navy-900">{s.full_name}</span> },
              { key: 'email', header: t('email'), cell: (s) => <span dir="ltr">{s.email}</span> },
              { key: 'orders', header: t('activeOrders'), cell: (s) => formatNumber(s.active_orders, locale) },
            ]}
          />
        )}
      </QueryState>
    </div>
  );
}
