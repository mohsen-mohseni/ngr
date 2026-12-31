'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { api } from '@/lib/api/client';
import type { AdminUniversity, Department } from '@/lib/api/types';
import { useApiError } from '@/lib/useApiError';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Input } from '../ui/inputs';
import { Modal } from '../ui/Modal';
import { QueryState } from '../ui/QueryState';

/** Manage a university's departments (create on the university, update/delete on /admin/departments/{id}). */
export function DepartmentsDialog({ universityId, title, onClose }: { universityId: number; title: string; onClose: () => void }) {
  const t = useTranslations('admin.universities');
  const qc = useQueryClient();
  const { toastError } = useApiError();
  const key = ['admin', '/admin/universities', 'detail', universityId];
  const detail = useQuery({ queryKey: key, queryFn: () => api.get<AdminUniversity>(`/admin/universities/${universityId}`) });
  const [deleting, setDeleting] = useState<Department | null>(null);
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: key });
    void qc.invalidateQueries({ queryKey: ['admin-options', 'department_id'] });
  };

  const create = useMutation({
    mutationFn: (body: { name: string; website_url: string | null }) =>
      api.post<Department>(`/admin/universities/${universityId}/departments`, body),
    onSuccess: refresh,
    onError: toastError,
  });
  const update = useMutation({
    mutationFn: ({ id, ...body }: Department) => api.put<Department>(`/admin/departments/${id}`, body),
    onSuccess: refresh,
    onError: toastError,
  });
  const remove = useMutation({
    mutationFn: (id: number) => api.delete(`/admin/departments/${id}`),
    onSuccess: refresh,
    onError: toastError,
  });

  return (
    <Modal open onClose={onClose} title={t('departmentsTitle', { name: title })} size="lg">
      <QueryState query={detail}>
        {(u) => (
          <div className="space-y-3">
            {(u.departments ?? []).length === 0 && <p className="text-sm text-slate-500">{t('noDepartments')}</p>}
            {(u.departments ?? []).map((d) => (
              <DepartmentRow
                key={`${d.id}-${d.name}-${d.website_url ?? ''}`}
                initial={d}
                saving={update.isPending}
                onSave={(v) => update.mutate(v)}
                onDelete={() => setDeleting(d)}
              />
            ))}
            <div className="border-t border-slate-100 pt-3">
              <p className="mb-2 text-sm font-medium text-slate-700">{t('addDepartment')}</p>
              <DepartmentRow
                key={`new-${u.departments?.length ?? 0}`}
                initial={{ id: 0, name: '', website_url: null }}
                saving={create.isPending}
                onSave={(v) => create.mutate({ name: v.name, website_url: v.website_url })}
              />
            </div>
          </div>
        )}
      </QueryState>
      <ConfirmDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title={t('deleteDepartment')}
        description={deleting?.name}
        tone="danger"
        onConfirm={() => {
          if (deleting) remove.mutate(deleting.id);
          setDeleting(null);
        }}
      />
    </Modal>
  );
}

function DepartmentRow({
  initial,
  saving,
  onSave,
  onDelete,
}: {
  initial: Department;
  saving: boolean;
  onSave: (d: Department) => void;
  onDelete?: () => void;
}) {
  const t = useTranslations('admin.universities');
  const common = useTranslations('common');
  const [name, setName] = useState(initial.name);
  const [url, setUrl] = useState(initial.website_url ?? '');
  const dirty = name !== initial.name || url !== (initial.website_url ?? '');
  const valid = name.trim().length >= 2 && (url === '' || /^https?:\/\/\S+$/i.test(url));

  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) onSave({ id: initial.id, name: name.trim(), website_url: url.trim() || null });
      }}
    >
      <Input aria-label={t('departmentName')} placeholder={t('departmentName')} className="min-w-48 flex-1" value={name} onChange={(e) => setName(e.target.value)} />
      <Input aria-label={t('departmentUrl')} placeholder="https://" dir="ltr" type="url" className="min-w-48 flex-1" value={url} onChange={(e) => setUrl(e.target.value)} />
      <Button type="submit" size="sm" disabled={!dirty || !valid} loading={saving}>
        {initial.id ? common('save') : t('add')}
      </Button>
      {onDelete && (
        <Button size="sm" variant="ghost" className="text-red-700" onClick={onDelete}>
          {common('delete')}
        </Button>
      )}
    </form>
  );
}
