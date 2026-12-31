'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { documentDownloadUrl } from '@/lib/api/client';
import type { DocumentFile } from '@/lib/api/types';
import { useAuth } from '@/lib/auth';
import { formatDateTime, formatFileSize } from '@/lib/format';
import { useAppLocale } from '@/lib/hooks';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Badge, EmptyState } from '../ui/display';

export function DocumentList({
  documents,
  onDelete,
  deleting,
}: {
  documents: DocumentFile[];
  onDelete?: (doc: DocumentFile) => void;
  deleting?: boolean;
}) {
  const t = useTranslations('documents');
  const e = useTranslations('enums.documentKind');
  const locale = useAppLocale();
  const { user, hasRole } = useAuth();
  const [confirm, setConfirm] = useState<DocumentFile | null>(null);

  if (documents.length === 0) return <EmptyState title={t('empty')} />;

  return (
    <>
      <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
        {documents.map((d) => {
          const canDelete = onDelete && (d.uploaded_by.id === user?.id || hasRole('admin'));
          return (
            <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <a
                  href={documentDownloadUrl(d.id)}
                  className="font-medium text-navy-800 hover:underline"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <bdi>{d.title}</bdi>
                </a>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                  <Badge>{e(d.kind)}</Badge>
                  <span>{formatFileSize(d.size_bytes, locale)}</span>
                  <span>·</span>
                  <span>{t('uploadedBy', { name: d.uploaded_by.full_name })}</span>
                  <span>·</span>
                  <span>{formatDateTime(d.created_at, locale)}</span>
                </p>
              </div>
              {canDelete && (
                <Button variant="ghost" size="sm" className="text-red-700" onClick={() => setConfirm(d)}>
                  {t('delete')}
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      <ConfirmDialog
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        title={t('deleteTitle')}
        description={confirm ? t('deleteConfirm', { title: confirm.title }) : undefined}
        tone="danger"
        confirmLabel={t('delete')}
        loading={deleting}
        onConfirm={() => {
          if (confirm && onDelete) onDelete(confirm);
          setConfirm(null);
        }}
      />
    </>
  );
}
