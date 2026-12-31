'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { documentsApi } from '@/lib/api/endpoints';
import { DOCUMENT_KINDS, type DocumentFile, type DocumentKind, type ID } from '@/lib/api/types';
import { useApiError } from '@/lib/useApiError';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { Input, Select } from '../ui/inputs';

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const ACCEPTED_TYPES = '.pdf,.doc,.docx,.txt,.jpg,.jpeg,.png';

/** Client-side guard matching the backend limits (10 MB; pdf/doc/docx/txt/jpg/png). */
export function validateFile(file: File): 'file_too_large' | 'file_type_not_allowed' | null {
  if (file.size > MAX_UPLOAD_BYTES) return 'file_too_large';
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (!['pdf', 'doc', 'docx', 'txt', 'jpg', 'jpeg', 'png'].includes(ext)) return 'file_type_not_allowed';
  return null;
}

/** Inline uploader: title + kind + file. Calls onUploaded with the created document. */
export function DocumentUploader({
  orderId,
  orderItemId,
  defaultKind = 'other',
  kinds = DOCUMENT_KINDS.filter((k) => k !== 'receipt'),
  onUploaded,
  compact,
}: {
  orderId?: ID;
  orderItemId?: ID;
  defaultKind?: DocumentKind;
  kinds?: readonly DocumentKind[];
  onUploaded: (doc: DocumentFile) => void;
  compact?: boolean;
}) {
  const t = useTranslations('documents');
  const e = useTranslations('enums.documentKind');
  const errors = useTranslations('errors');
  const { messageFor } = useApiError();
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<DocumentKind>(defaultKind);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [inputKey, setInputKey] = useState(0);

  async function upload() {
    if (!file) {
      setError(t('chooseFile'));
      return;
    }
    const invalid = validateFile(file);
    if (invalid) {
      setError(errors(invalid));
      return;
    }
    setBusy(true);
    setError(undefined);
    try {
      const doc = await documentsApi.upload({
        file,
        title: title.trim() || file.name,
        kind,
        order_id: orderId,
        order_item_id: orderItemId,
      });
      onUploaded(doc);
      setFile(null);
      setTitle('');
      setInputKey((k) => k + 1);
    } catch (err) {
      setError(messageFor(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={compact ? 'space-y-3' : 'grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end'}>
      <Field label={t('file')} error={error} hint={t('fileHint')}>
        <Input
          key={inputKey}
          type="file"
          accept={ACCEPTED_TYPES}
          className="py-1.5"
          onChange={(ev) => {
            setFile(ev.target.files?.[0] ?? null);
            setError(undefined);
          }}
        />
      </Field>
      {kinds.length > 1 ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t('title')}>
            <Input value={title} onChange={(ev) => setTitle(ev.target.value)} placeholder={file?.name} />
          </Field>
          <Field label={t('kind')}>
            <Select value={kind} onChange={(ev) => setKind(ev.target.value as DocumentKind)}>
              {kinds.map((k) => (
                <option key={k} value={k}>
                  {e(k)}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      ) : (
        <Field label={t('title')}>
          <Input value={title} onChange={(ev) => setTitle(ev.target.value)} placeholder={file?.name} />
        </Field>
      )}
      <Button onClick={upload} loading={busy} variant="secondary">
        {t('upload')}
      </Button>
    </div>
  );
}
