'use client';

import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { Button } from './Button';
import { Modal } from './Modal';
import { Textarea } from './inputs';
import { Field } from './Field';

/**
 * Confirmation modal. When `withNote` is set, a textarea is shown and its value
 * is passed to onConfirm (used for admin notes / rejection reasons).
 */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel,
  tone = 'primary',
  withNote,
  noteRequired,
  loading,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: (note: string) => void;
  title: ReactNode;
  description?: ReactNode;
  confirmLabel?: string;
  tone?: 'primary' | 'danger';
  withNote?: string;
  noteRequired?: boolean;
  loading?: boolean;
}) {
  const t = useTranslations('common');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string>();

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button
            variant={tone}
            loading={loading}
            onClick={() => {
              if (withNote && noteRequired && !note.trim()) {
                setError('required');
                return;
              }
              onConfirm(note.trim());
            }}
          >
            {confirmLabel ?? t('confirm')}
          </Button>
        </>
      }
    >
      {description && <div className="text-sm leading-relaxed text-slate-600">{description}</div>}
      {withNote && (
        <Field label={withNote} error={error} required={noteRequired} className="mt-4">
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} />
        </Field>
      )}
    </Modal>
  );
}
