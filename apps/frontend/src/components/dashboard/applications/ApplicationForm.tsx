'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { Controller, useForm } from 'react-hook-form';
import { applicationsApi } from '@/lib/api/endpoints';
import {
  APPLICATION_STATUSES,
  FUNDING_STATUSES,
  type ApplicationDetail,
  type ApplicationStatus,
  type ApplicationUpdateInput,
  type DegreeLevel,
  type FundingStatus,
} from '@/lib/api/types';
import { useApiError } from '@/lib/useApiError';
import { emptyToNull } from '@/lib/validation';
import { Button } from '../../ui/Button';
import { DateInput, DateTimeInput } from '../../ui/DateInput';
import { Field } from '../../ui/Field';
import { Input, Select, Textarea } from '../../ui/inputs';
import { useToast } from '../../ui/Toast';

type Values = {
  title: string;
  degree_level: DegreeLevel;
  status: ApplicationStatus;
  university_name: string;
  deadline: string | null;
  submitted_at: string | null;
  interview_at: string | null;
  decision_at: string | null;
  funding_status: string;
  funding_note: string;
  portal_url: string;
  notes: string;
  priority: string;
};

export function ApplicationForm({ application: a }: { application: ApplicationDetail }) {
  const t = useTranslations('applications');
  const e = useTranslations('enums');
  const common = useTranslations('common');
  const qc = useQueryClient();
  const toast = useToast();
  const { toastError, applyFieldErrors } = useApiError();

  const toValues = (x: ApplicationDetail): Values => ({
    title: x.title,
    degree_level: x.degree_level,
    status: x.status,
    university_name: x.university_name ?? '',
    deadline: x.deadline,
    submitted_at: x.submitted_at,
    interview_at: x.interview_at,
    decision_at: x.decision_at,
    funding_status: x.funding_status ?? '',
    funding_note: x.funding_note ?? '',
    portal_url: x.portal_url ?? '',
    notes: x.notes ?? '',
    priority: String(x.priority),
  });

  const { register, handleSubmit, control, formState, reset, setError } = useForm<Values>({ defaultValues: toValues(a) });

  const save = useMutation({
    mutationFn: (body: ApplicationUpdateInput) => applicationsApi.update(a.id, body),
    onSuccess: (data) => {
      qc.setQueryData(['application', a.id], data);
      void qc.invalidateQueries({ queryKey: ['applications'] });
      reset(toValues(data));
      toast.success(common('saved'));
    },
    onError: (error) => {
      if (!applyFieldErrors(error, setError)) toastError(error);
    },
  });

  const dateField = (name: 'deadline' | 'submitted_at' | 'decision_at', label: string) => (
    <Field label={label}>
      <Controller control={control} name={name} render={({ field }) => <DateInput value={field.value} onChange={field.onChange} />} />
    </Field>
  );

  return (
    <form
      noValidate
      className="grid gap-4 sm:grid-cols-2"
      onSubmit={handleSubmit((v) =>
        save.mutate({
          title: v.title.trim(),
          degree_level: v.degree_level,
          status: v.status,
          university_name: v.university_name.trim(),
          country_code: a.country_code,
          deadline: v.deadline,
          submitted_at: v.submitted_at,
          interview_at: v.interview_at,
          decision_at: v.decision_at,
          funding_status: (emptyToNull(v.funding_status) as FundingStatus | null) ?? null,
          funding_note: emptyToNull(v.funding_note),
          portal_url: emptyToNull(v.portal_url),
          notes: emptyToNull(v.notes),
          priority: Number(v.priority),
        }),
      )}
    >
      <Field label={t('fieldTitle')} error={formState.errors.title?.message} required className="sm:col-span-2">
        <Input {...register('title', { required: 'required' })} />
      </Field>
      <Field label={t('status')}>
        <Select {...register('status')}>
          {APPLICATION_STATUSES.map((s) => (
            <option key={s} value={s}>
              {e(`applicationStatus.${s}`)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={t('priority')}>
        <Select {...register('priority')}>
          <option value="1">{t('priority1')}</option>
          <option value="2">{t('priority2')}</option>
          <option value="3">{t('priority3')}</option>
        </Select>
      </Field>
      <Field label={t('university')} error={formState.errors.university_name?.message} required>
        <Input {...register('university_name', { required: 'required' })} />
      </Field>
      <Field label={t('degree')}>
        <Select {...register('degree_level')}>
          <option value="master">{e('degreeLevel.master')}</option>
          <option value="phd">{e('degreeLevel.phd')}</option>
          <option value="postdoc">{e('degreeLevel.postdoc')}</option>
        </Select>
      </Field>
      {dateField('deadline', t('deadline'))}
      {dateField('submitted_at', t('submittedAt'))}
      <Field label={t('interviewAt')}>
        <Controller
          control={control}
          name="interview_at"
          render={({ field }) => <DateTimeInput value={field.value} onChange={field.onChange} />}
        />
      </Field>
      {dateField('decision_at', t('decisionAt'))}
      <Field label={t('fundingStatus')}>
        <Select {...register('funding_status')}>
          <option value="">{common('choose')}</option>
          {FUNDING_STATUSES.map((s) => (
            <option key={s} value={s}>
              {e(`fundingStatus.${s}`)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={t('fundingNote')}>
        <Input {...register('funding_note')} />
      </Field>
      <Field label={t('portalUrl')} error={formState.errors.portal_url?.message} className="sm:col-span-2">
        <Input type="url" {...register('portal_url', { validate: (v) => !v || /^https?:\/\/\S+$/i.test(v) || 'url' })} />
      </Field>
      <Field label={t('notes')} className="sm:col-span-2">
        <Textarea rows={4} {...register('notes')} />
      </Field>
      <div className="flex justify-end sm:col-span-2">
        <Button type="submit" loading={save.isPending} disabled={!formState.isDirty}>
          {common('save')}
        </Button>
      </div>
    </form>
  );
}
