'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { ApplicationForm } from '@/components/dashboard/applications/ApplicationForm';
import { Checklist } from '@/components/dashboard/applications/Checklist';
import { ContactLog } from '@/components/dashboard/applications/ContactLog';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Card, CardBody, CardHeader, PageHeader } from '@/components/ui/display';
import { QueryState } from '@/components/ui/QueryState';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Link, useRouter } from '@/i18n/navigation';
import { applicationsApi } from '@/lib/api/endpoints';
import { useIdParam } from '@/lib/hooks';
import { useApiError } from '@/lib/useApiError';

export default function ApplicationDetailPage() {
  const t = useTranslations('applications');
  const id = useIdParam();
  const router = useRouter();
  const qc = useQueryClient();
  const { toastError } = useApiError();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const query = useQuery({ queryKey: ['application', id], queryFn: () => applicationsApi.get(id), enabled: Number.isFinite(id) });

  const remove = useMutation({
    mutationFn: () => applicationsApi.remove(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['applications'] });
      router.replace('/dashboard/applications');
    },
    onError: toastError,
  });

  return (
    <QueryState query={query}>
      {(app) => (
        <div className="space-y-6">
          <div>
            <Link href="/dashboard/applications" className="text-sm text-slate-500 hover:text-navy-800">
              ← {t('title')}
            </Link>
          </div>
          <PageHeader
            title={app.title}
            description={
              <>
                <bdi>{app.university_name}</bdi>
                {app.program && (
                  <>
                    {' · '}
                    <Link href={`/programs/${app.program.slug}`} className="text-navy-700 hover:underline">
                      {app.program.name}
                    </Link>
                  </>
                )}
                {app.position && (
                  <>
                    {' · '}
                    <Link href={`/positions/${app.position.slug}`} className="text-navy-700 hover:underline">
                      {app.position.title}
                    </Link>
                  </>
                )}
              </>
            }
            actions={
              <>
                <StatusBadge ns="applicationStatus" value={app.status} />
                <Button variant="ghost" size="sm" className="text-red-700" onClick={() => setConfirmDelete(true)}>
                  {t('delete')}
                </Button>
              </>
            }
          />
          <div className="grid gap-6 xl:grid-cols-[1.2fr_1fr]">
            <Card>
              <CardHeader title={t('detailsTitle')} />
              <CardBody>
                <ApplicationForm application={app} />
              </CardBody>
            </Card>
            <div className="space-y-6">
              <Card>
                <CardHeader title={t('checklistTitle')} description={t('checklistDescription')} />
                <CardBody>
                  <Checklist application={app} />
                </CardBody>
              </Card>
              <Card>
                <CardHeader title={t('contactsTitle')} description={t('contactsDescription')} />
                <CardBody>
                  <ContactLog application={app} />
                </CardBody>
              </Card>
            </div>
          </div>
          <ConfirmDialog
            open={confirmDelete}
            onClose={() => setConfirmDelete(false)}
            title={t('deleteTitle')}
            description={t('deleteConfirm')}
            tone="danger"
            confirmLabel={t('delete')}
            loading={remove.isPending}
            onConfirm={() => remove.mutate()}
          />
        </div>
      )}
    </QueryState>
  );
}
