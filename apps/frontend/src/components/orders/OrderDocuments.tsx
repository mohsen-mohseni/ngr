'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { documentsApi } from '@/lib/api/endpoints';
import type { ID } from '@/lib/api/types';
import { useApiError } from '@/lib/useApiError';
import { DocumentList } from '../dashboard/DocumentList';
import { DocumentUploader } from '../dashboard/FileUpload';
import { QueryState } from '../ui/QueryState';

export function OrderDocuments({ orderId, canUpload }: { orderId: ID; canUpload: boolean }) {
  const qc = useQueryClient();
  const { toastError } = useApiError();
  const query = useQuery({ queryKey: ['documents', orderId], queryFn: () => documentsApi.list(orderId) });
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['documents', orderId] });
    void qc.invalidateQueries({ queryKey: ['documents'], exact: true });
  };
  const remove = useMutation({ mutationFn: (id: ID) => documentsApi.remove(id), onSuccess: refresh, onError: toastError });

  return (
    <div className="space-y-4">
      {canUpload && (
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <DocumentUploader orderId={orderId} onUploaded={refresh} />
        </div>
      )}
      <QueryState query={query}>
        {(docs) => <DocumentList documents={docs} onDelete={(d) => remove.mutate(d.id)} deleting={remove.isPending} />}
      </QueryState>
    </div>
  );
}
