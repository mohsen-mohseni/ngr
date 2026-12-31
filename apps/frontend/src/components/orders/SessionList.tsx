'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { mentorApi } from '@/lib/api/endpoints';
import { SESSION_STATUSES, type ID, type MentoringSession, type OrderItem, type SessionStatus } from '@/lib/api/types';
import { formatDateTime, formatNumber, localized } from '@/lib/format';
import { useAppLocale } from '@/lib/hooks';
import { useApiError } from '@/lib/useApiError';
import { emptyToNull } from '@/lib/validation';
import { Button, buttonClasses } from '../ui/Button';
import { EmptyState } from '../ui/display';
import { DateTimeInput } from '../ui/DateInput';
import { Field } from '../ui/Field';
import { Input, Select, Textarea } from '../ui/inputs';
import { Modal } from '../ui/Modal';
import { StatusBadge } from '../ui/StatusBadge';

/** List of sessions; mentors can create and edit (including private notes). */
export function SessionList({
  sessions,
  canManage,
  orderId,
  items,
  showStudent,
}: {
  sessions: MentoringSession[];
  canManage: boolean;
  orderId?: ID;
  items?: OrderItem[];
  showStudent?: boolean;
}) {
  const t = useTranslations('sessions');
  const locale = useAppLocale();
  const [editing, setEditing] = useState<MentoringSession | 'new' | null>(null);
  const sorted = [...sessions].sort((a, b) => (a.scheduled_at < b.scheduled_at ? 1 : -1));
  const [now] = useState(() => Date.now());

  return (
    <div className="space-y-4">
      {canManage && orderId && (
        <div className="flex justify-end">
          <Button size="sm" onClick={() => setEditing('new')}>
            {t('schedule')}
          </Button>
        </div>
      )}
      {sorted.length === 0 ? (
        <EmptyState title={t('empty')} />
      ) : (
        <ul className="space-y-3">
          {sorted.map((s) => {
            const upcoming = s.status === 'scheduled' && new Date(s.scheduled_at).getTime() > now - s.duration_minutes * 60_000;
            return (
              <li key={s.id} className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-navy-900">{s.title}</p>
                    <p className="text-sm text-slate-600">
                      {formatDateTime(s.scheduled_at, locale)} · {t('minutes', { count: formatNumber(s.duration_minutes, locale) })}
                    </p>
                    {showStudent && (
                      <p className="text-xs text-slate-500">
                        {t('with', { name: canManage ? s.student.full_name : s.mentor.full_name })}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge ns="sessionStatus" value={s.status} />
                    {upcoming && s.meeting_url && (
                      <a href={s.meeting_url} target="_blank" rel="noopener noreferrer" className={buttonClasses('gold', 'sm')}>
                        {t('join')}
                      </a>
                    )}
                    {canManage && (
                      <Button variant="outline" size="sm" onClick={() => setEditing(s)}>
                        {t('edit')}
                      </Button>
                    )}
                  </div>
                </div>
                {s.summary && (
                  <div className="mt-3 rounded-lg bg-slate-50 p-3 text-sm">
                    <p className="text-xs font-semibold text-slate-500">{t('summary')}</p>
                    <p className="mt-1 whitespace-pre-line text-slate-800" dir="auto">
                      {s.summary}
                    </p>
                  </div>
                )}
                {canManage && s.private_notes && (
                  <div className="mt-2 rounded-lg border border-dashed border-amber-300 bg-amber-50 p-3 text-sm">
                    <p className="text-xs font-semibold text-amber-800">{t('privateNotes')}</p>
                    <p className="mt-1 whitespace-pre-line text-slate-800" dir="auto">
                      {s.private_notes}
                    </p>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {editing && (
        <SessionDialog
          session={editing === 'new' ? null : editing}
          orderId={editing === 'new' ? orderId! : editing.order_id}
          items={items ?? []}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

type Values = {
  title: string;
  order_item_id: string;
  scheduled_at: string | null;
  duration_minutes: string;
  meeting_url: string;
  status: SessionStatus;
  summary: string;
  private_notes: string;
};

function SessionDialog({
  session,
  orderId,
  items,
  onClose,
}: {
  session: MentoringSession | null;
  orderId: ID;
  items: OrderItem[];
  onClose: () => void;
}) {
  const t = useTranslations('sessions');
  const e = useTranslations('enums.sessionStatus');
  const common = useTranslations('common');
  const locale = useAppLocale();
  const qc = useQueryClient();
  const { toastError } = useApiError();
  const { register, handleSubmit, control, formState } = useForm<Values>({
    defaultValues: {
      title: session?.title ?? '',
      order_item_id: session?.order_item_id ? String(session.order_item_id) : '',
      scheduled_at: session?.scheduled_at ?? null,
      duration_minutes: String(session?.duration_minutes ?? 60),
      meeting_url: session?.meeting_url ?? '',
      status: session?.status ?? 'scheduled',
      summary: session?.summary ?? '',
      private_notes: session?.private_notes ?? '',
    },
  });
  const err = formState.errors;

  const save = useMutation({
    mutationFn: async (v: Values) => {
      const common_ = {
        title: v.title.trim(),
        scheduled_at: v.scheduled_at!,
        duration_minutes: Number(v.duration_minutes),
        meeting_url: emptyToNull(v.meeting_url),
      };
      if (session) {
        return mentorApi.updateSession(session.id, {
          ...common_,
          status: v.status,
          summary: emptyToNull(v.summary),
          private_notes: emptyToNull(v.private_notes),
        });
      }
      return mentorApi.createSession({
        ...common_,
        order_id: orderId,
        order_item_id: v.order_item_id ? Number(v.order_item_id) : null,
      });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['sessions'] });
      void qc.invalidateQueries({ queryKey: ['mentor'] });
      onClose();
    },
    onError: toastError,
  });

  return (
    <Modal
      open
      onClose={onClose}
      title={session ? t('editTitle') : t('scheduleTitle')}
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {common('cancel')}
          </Button>
          <Button type="submit" form="session-form" loading={save.isPending}>
            {common('save')}
          </Button>
        </>
      }
    >
      <form id="session-form" noValidate className="grid gap-4 sm:grid-cols-2" onSubmit={handleSubmit((v) => save.mutate(v))}>
        <Field label={t('titleField')} error={err.title?.message} required className="sm:col-span-2">
          <Input {...register('title', { required: 'required' })} />
        </Field>
        {!session && items.length > 0 && (
          <Field label={t('relatedItem')} className="sm:col-span-2">
            <Select {...register('order_item_id')}>
              <option value="">{common('none')}</option>
              {items.map((i) => (
                <option key={i.id} value={i.id}>
                  {localized(i, 'title', locale)}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <Field label={t('when')} error={err.scheduled_at?.message} required className="sm:col-span-2">
          <Controller
            control={control}
            name="scheduled_at"
            rules={{ validate: (v) => Boolean(v) || 'required' }}
            render={({ field }) => <DateTimeInput value={field.value} onChange={field.onChange} />}
          />
        </Field>
        <Field label={t('duration')} error={err.duration_minutes?.message}>
          <Select {...register('duration_minutes')}>
            {[30, 45, 60, 90, 120].map((m) => (
              <option key={m} value={m}>
                {t('minutes', { count: formatNumber(m, locale) })}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('meetingUrl')} error={err.meeting_url?.message} hint={t('meetingUrlHint')}>
          <Input type="url" {...register('meeting_url', { validate: (v) => !v || /^https?:\/\/\S+$/i.test(v) || 'url' })} />
        </Field>
        {session && (
          <>
            <Field label={t('status')}>
              <Select {...register('status')}>
                {SESSION_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {e(s)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t('summary')} hint={t('summaryHint')} className="sm:col-span-2">
              <Textarea rows={4} {...register('summary')} />
            </Field>
            <Field label={t('privateNotes')} hint={t('privateNotesHint')} className="sm:col-span-2">
              <Textarea rows={3} {...register('private_notes')} />
            </Field>
          </>
        )}
      </form>
    </Modal>
  );
}
