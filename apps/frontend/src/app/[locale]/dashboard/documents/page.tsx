'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { DocumentList } from '@/components/dashboard/DocumentList';
import { DocumentUploader } from '@/components/dashboard/FileUpload';
import { Card, CardBody, PageHeader } from '@/components/ui/display';
import { QueryState } from '@/components/ui/QueryState';
import { documentsApi } from '@/lib/api/endpoints';
import { useApiError } from '@/lib/useApiError';

export default function DocumentsPage() {
  const t = useTranslations('documents');
  const qc = useQueryClient();
  const { toastError } = useApiError();
  const query = useQuery({ queryKey: ['documents'], queryFn: () => documentsApi.list() });
  const refresh = () => qc.invalidateQueries({ queryKey: ['documents'] });
  const remove = useMutation({ mutationFn: (id: number) => documentsApi.remove(id), onSuccess: refresh, onError: toastError });

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader title={t('pageTitle')} description={t('pageDescription')} />
      <Card>
        <CardBody>
          <DocumentUploader onUploaded={() => void refresh()} />
        </CardBody>
      </Card>
      <QueryState query={query}>
        {(docs) => <DocumentList documents={docs} onDelete={(d) => remove.mutate(d.id)} deleting={remove.isPending} />}
      </QueryState>
    </div>
  );
}
