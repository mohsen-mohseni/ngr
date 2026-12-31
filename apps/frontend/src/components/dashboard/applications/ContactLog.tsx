'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { applicationsApi } from '@/lib/api/endpoints';
import {
  CONTACT_STATUSES,
  type ApplicationDetail,
  type ContactStatus,
  type SupervisorContact,
  type SupervisorContactInput,
} from '@/lib/api/types';
import { formatDate, formatDateTime } from '@/lib/format';
import { useAppLocale } from '@/lib/hooks';
import { useApiError } from '@/lib/useApiError';
import { emptyToNull } from '@/lib/validation';
import { Button } from '../../ui/Button';
import { EmptyState } from '../../ui/display';
import { DateInput, DateTimeInput } from '../../ui/DateInput';
import { Field } from '../../ui/Field';
import { Input, Select, Textarea } from '../../ui/inputs';
import { Modal } from '../../ui/Modal';
import { StatusBadge } from '../../ui/StatusBadge';

export function ContactLog({ application }: { application: ApplicationDetail }) {
  const t = useTranslations('applications.contacts');
  const locale = useAppLocale();
  const [editing, setEditing] = useState<SupervisorContact | 'new' | null>(null);

  return (
    <div className="space-y-3">
      {application.contacts.length === 0 ? (
        <EmptyState title={t('empty')} description={t('emptyText')} />
      ) : (
        <ul className="space-y-2">
          {application.contacts.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => setEditing(c)}
                className="w-full rounded-lg border border-slate-200 p-3 text-start hover:border-gold-300"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium text-slate-900" dir="auto">
                    {c.professor?.full_name ?? c.contact_name ?? c.contact_email ?? t('unnamed')}
                  </span>
                  <StatusBadge ns="contactStatus" value={c.status} />
                </div>
                {c.subject && (
                  <p className="mt-1 truncate text-sm text-slate-600" dir="auto">
                    {c.subject}
                  </p>
                )}
                <p className="mt-1 text-xs text-slate-500">
                  {c.sent_at ? formatDateTime(c.sent_at, locale) : t('notSent')}
                  {c.follow_up_at && ` · ${t('followUpOn', { date: formatDate(c.follow_up_at, locale) })}`}
                </p>
              </button>
            </li>
          ))}
        </ul>
      )}
      <Button variant="secondary" size="sm" onClick={() => setEditing('new')}>
        {t('add')}
      </Button>
      {editing && (
        <ContactDialog
          applicationId={application.id}
          contact={editing === 'new' ? null : editing}
          defaultProfessorId={application.professor?.id ?? null}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

type Values = {
  contact_name: string;
  contact_email: string;
  channel: 'email' | 'other';
  subject: string;
  body: string;
  sent_at: string | null;
  status: ContactStatus;
  follow_up_at: string | null;
  reply_summary: string;
};

function ContactDialog({
  applicationId,
  contact,
  defaultProfessorId,
  onClose,
}: {
  applicationId: number;
  contact: SupervisorContact | null;
  defaultProfessorId: number | null;
  onClose: () => void;
}) {
  const t = useTranslations('applications.contacts');
  const e = useTranslations('enums.contactStatus');
  const common = useTranslations('common');
  const qc = useQueryClient();
  const { toastError } = useApiError();
  const { register, handleSubmit, control } = useForm<Values>({
    defaultValues: {
      contact_name: contact?.contact_name ?? contact?.professor?.full_name ?? '',
      contact_email: contact?.contact_email ?? '',
      channel: contact?.channel ?? 'email',
      subject: contact?.subject ?? '',
      body: contact?.body ?? '',
      sent_at: contact?.sent_at ?? null,
      status: contact?.status ?? 'draft',
      follow_up_at: contact?.follow_up_at ?? null,
      reply_summary: contact?.reply_summary ?? '',
    },
  });

  const refresh = () => qc.invalidateQueries({ queryKey: ['application', applicationId] });
  const save = useMutation({
    mutationFn: (body: SupervisorContactInput) =>
      contact ? applicationsApi.updateContact(applicationId, contact.id, body) : applicationsApi.addContact(applicationId, body),
    onSuccess: () => {
      void refresh();
      onClose();
    },
    onError: toastError,
  });
  const remove = useMutation({
    mutationFn: () => applicationsApi.deleteContact(applicationId, contact!.id),
    onSuccess: () => {
      void refresh();
      onClose();
    },
    onError: toastError,
  });

  return (
    <Modal
      open
      onClose={onClose}
      title={contact ? t('editTitle') : t('addTitle')}
      size="lg"
      footer={
        <>
          {contact && (
            <Button variant="ghost" className="me-auto text-red-700" loading={remove.isPending} onClick={() => remove.mutate()}>
              {common('delete')}
            </Button>
          )}
          <Button variant="outline" onClick={onClose}>
            {common('cancel')}
          </Button>
          <Button type="submit" form="contact-form" loading={save.isPending}>
            {common('save')}
          </Button>
        </>
      }
    >
      <form
        id="contact-form"
        noValidate
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={handleSubmit((v) =>
          save.mutate({
            professor_id: contact?.professor?.id ?? defaultProfessorId,
            contact_name: emptyToNull(v.contact_name),
            contact_email: emptyToNull(v.contact_email),
            channel: v.channel,
            subject: emptyToNull(v.subject),
            body: emptyToNull(v.body),
            sent_at: v.sent_at,
            status: v.status,
            follow_up_at: v.follow_up_at,
            reply_summary: emptyToNull(v.reply_summary),
          }),
        )}
      >
        <Field label={t('name')}>
          <Input {...register('contact_name')} />
        </Field>
        <Field label={t('email')}>
          <Input type="email" {...register('contact_email')} />
        </Field>
        <Field label={t('channel')}>
          <Select {...register('channel')}>
            <option value="email">{t('channelEmail')}</option>
            <option value="other">{t('channelOther')}</option>
          </Select>
        </Field>
        <Field label={t('status')}>
          <Select {...register('status')}>
            {CONTACT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {e(s)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('subject')} className="sm:col-span-2">
          <Input dir="auto" {...register('subject')} />
        </Field>
        <Field label={t('body')} hint={t('bodyHint')} className="sm:col-span-2">
          <Textarea dir="auto" rows={6} {...register('body')} />
        </Field>
        <Field label={t('sentAt')}>
          <Controller control={control} name="sent_at" render={({ field }) => <DateTimeInput value={field.value} onChange={field.onChange} />} />
        </Field>
        <Field label={t('followUpAt')}>
          <Controller control={control} name="follow_up_at" render={({ field }) => <DateInput value={field.value} onChange={field.onChange} />} />
        </Field>
        <Field label={t('replySummary')} className="sm:col-span-2">
          <Textarea rows={3} {...register('reply_summary')} />
        </Field>
      </form>
    </Modal>
  );
}
