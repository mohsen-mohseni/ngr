'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { profileApi } from '@/lib/api/endpoints';
import { DEGREE_LEVELS, type Education, type EducationInput } from '@/lib/api/types';
import { formatNumber } from '@/lib/format';
import { useAppLocale, useCountries } from '@/lib/hooks';
import { useApiError } from '@/lib/useApiError';
import { emptyToNull, toIntOrNull } from '@/lib/validation';
import { Button } from '../../ui/Button';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { EmptyState } from '../../ui/display';
import { Field } from '../../ui/Field';
import { Checkbox, Input, Select } from '../../ui/inputs';
import { Modal } from '../../ui/Modal';
import { QueryState } from '../../ui/QueryState';

const KEY = ['educations'];

export function EducationSection() {
  const t = useTranslations('profile.education');
  const e = useTranslations('enums.degreeLevel');
  const locale = useAppLocale();
  const qc = useQueryClient();
  const { toastError } = useApiError();
  const query = useQuery({ queryKey: KEY, queryFn: profileApi.educations });
  const [editing, setEditing] = useState<Education | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Education | null>(null);

  const remove = useMutation({
    mutationFn: (id: number) => profileApi.deleteEducation(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: KEY });
      void qc.invalidateQueries({ queryKey: ['profile'] });
    },
    onError: toastError,
  });

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setEditing('new')}>{t('add')}</Button>
      </div>
      <QueryState query={query}>
        {(items) =>
          items.length === 0 ? (
            <EmptyState title={t('empty')} description={t('emptyText')} />
          ) : (
            <ul className="space-y-3">
              {items.map((ed) => (
                <li key={ed.id} className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
                  <div>
                    <p className="font-semibold text-navy-900">
                      {e(ed.degree_level)} · <bdi>{ed.field_of_study}</bdi>
                    </p>
                    <p className="text-sm text-slate-600">
                      <bdi>{ed.institution}</bdi>
                      {(ed.start_year || ed.end_year) && (
                        <>
                          {' · '}
                          {ed.start_year ? formatNumber(ed.start_year, locale).replace(/٬|,/g, '') : '…'}–
                          {ed.is_current ? t('present') : ed.end_year ? formatNumber(ed.end_year, locale).replace(/٬|,/g, '') : '…'}
                        </>
                      )}
                    </p>
                    {ed.gpa && (
                      <p className="text-sm text-slate-500">
                        {t('gpa')}: <bdi>{ed.gpa}{ed.gpa_scale ? ` / ${ed.gpa_scale}` : ''}</bdi>
                      </p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => setEditing(ed)}>
                      {t('edit')}
                    </Button>
                    <Button variant="ghost" size="sm" className="text-red-700" onClick={() => setDeleting(ed)}>
                      {t('delete')}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )
        }
      </QueryState>
      {editing && <EducationDialog education={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      <ConfirmDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title={t('deleteTitle')}
        tone="danger"
        onConfirm={() => {
          if (deleting) remove.mutate(deleting.id);
          setDeleting(null);
        }}
      />
    </div>
  );
}

type Values = {
  degree_level: string;
  institution: string;
  country_code: string;
  field_of_study: string;
  gpa: string;
  gpa_scale: string;
  start_year: string;
  end_year: string;
  is_current: boolean;
  thesis_title: string;
};

function EducationDialog({ education, onClose }: { education: Education | null; onClose: () => void }) {
  const t = useTranslations('profile.education');
  const e = useTranslations('enums.degreeLevel');
  const common = useTranslations('common');
  const locale = useAppLocale();
  const qc = useQueryClient();
  const countries = useCountries();
  const { toastError, applyFieldErrors } = useApiError();
  const { register, handleSubmit, formState, setError } = useForm<Values>({
    defaultValues: {
      degree_level: education?.degree_level ?? 'bachelor',
      institution: education?.institution ?? '',
      country_code: education?.country_code ?? '',
      field_of_study: education?.field_of_study ?? '',
      gpa: education?.gpa ?? '',
      gpa_scale: education?.gpa_scale ?? '20',
      start_year: education?.start_year?.toString() ?? '',
      end_year: education?.end_year?.toString() ?? '',
      is_current: education?.is_current ?? false,
      thesis_title: education?.thesis_title ?? '',
    },
  });
  const err = formState.errors;

  const save = useMutation({
    mutationFn: (body: EducationInput) =>
      education ? profileApi.updateEducation(education.id, body) : profileApi.createEducation(body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: KEY });
      void qc.invalidateQueries({ queryKey: ['profile'] });
      onClose();
    },
    onError: (error) => {
      if (!applyFieldErrors(error, setError)) toastError(error);
    },
  });

  const yearRule = { validate: (v: string) => !v || (/^\d{4}$/.test(v) && Number(v) > 1950 && Number(v) < 2100) || 'year' };

  return (
    <Modal
      open
      onClose={onClose}
      title={education ? t('editTitle') : t('addTitle')}
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {common('cancel')}
          </Button>
          <Button type="submit" form="education-form" loading={save.isPending}>
            {common('save')}
          </Button>
        </>
      }
    >
      <form
        id="education-form"
        noValidate
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={handleSubmit((v) =>
          save.mutate({
            degree_level: v.degree_level as EducationInput['degree_level'],
            institution: v.institution.trim(),
            country_code: emptyToNull(v.country_code),
            field_of_study: v.field_of_study.trim(),
            gpa: emptyToNull(v.gpa),
            gpa_scale: emptyToNull(v.gpa_scale),
            start_year: toIntOrNull(v.start_year),
            end_year: v.is_current ? null : toIntOrNull(v.end_year),
            is_current: v.is_current,
            thesis_title: emptyToNull(v.thesis_title),
          }),
        )}
      >
        <Field label={t('degree')} required>
          <Select {...register('degree_level')}>
            {DEGREE_LEVELS.map((d) => (
              <option key={d} value={d}>
                {e(d)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('fieldOfStudy')} error={err.field_of_study?.message} required>
          <Input {...register('field_of_study', { required: 'required' })} />
        </Field>
        <Field label={t('institution')} error={err.institution?.message} required>
          <Input {...register('institution', { required: 'required' })} />
        </Field>
        <Field label={t('country')}>
          <Select {...register('country_code')}>
            <option value="">{common('choose')}</option>
            {countries.data?.map((c) => (
              <option key={c.code} value={c.code}>
                {locale === 'fa' ? c.name_fa : c.name_en}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('gpa')} error={err.gpa?.message}>
          <Input inputMode="decimal" dir="ltr" {...register('gpa')} />
        </Field>
        <Field label={t('gpaScale')} hint={t('gpaScaleHint')}>
          <Input inputMode="decimal" dir="ltr" {...register('gpa_scale')} />
        </Field>
        <Field label={t('startYear')} error={err.start_year?.message} hint={t('yearHint')}>
          <Input inputMode="numeric" dir="ltr" {...register('start_year', yearRule)} />
        </Field>
        <Field label={t('endYear')} error={err.end_year?.message}>
          <Input inputMode="numeric" dir="ltr" {...register('end_year', yearRule)} />
        </Field>
        <Checkbox id="edu-current" label={t('isCurrent')} {...register('is_current')} className="sm:col-span-2" />
        <Field label={t('thesisTitle')} className="sm:col-span-2">
          <Input {...register('thesis_title')} />
        </Field>
      </form>
    </Modal>
  );
}
