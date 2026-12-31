'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { Controller, useForm } from 'react-hook-form';
import { useRouter } from '@/i18n/navigation';
import { applicationsApi } from '@/lib/api/endpoints';
import type { ApplicationCreateInput, DegreeLevel, ID } from '@/lib/api/types';
import { useAppLocale, useCountries } from '@/lib/hooks';
import { useApiError } from '@/lib/useApiError';
import { Button } from '../../ui/Button';
import { DateInput } from '../../ui/DateInput';
import { Field } from '../../ui/Field';
import { Checkbox, Input, Select, Textarea } from '../../ui/inputs';
import { Modal } from '../../ui/Modal';

type Values = {
  title: string;
  degree_level: DegreeLevel;
  university_name: string;
  country_code: string;
  deadline: string | null;
  priority: string;
  notes: string;
  with_default_checklist: boolean;
};

/**
 * Creates an application. When opened from a saved program/position, `link`
 * carries the directory ids and a suggested title; the API fills university/country.
 */
export function NewApplicationDialog({
  onClose,
  link,
}: {
  onClose: () => void;
  link?: { program_id?: ID; position_id?: ID; professor_id?: ID; title: string; degree_level: DegreeLevel };
}) {
  const t = useTranslations('applications');
  const e = useTranslations('enums.degreeLevel');
  const common = useTranslations('common');
  const locale = useAppLocale();
  const qc = useQueryClient();
  const router = useRouter();
  const countries = useCountries();
  const { toastError, applyFieldErrors } = useApiError();
  const linked = Boolean(link?.program_id || link?.position_id);

  const { register, handleSubmit, control, formState, setError } = useForm<Values>({
    defaultValues: {
      title: link?.title ?? '',
      degree_level: link?.degree_level ?? 'phd',
      university_name: '',
      country_code: '',
      deadline: null,
      priority: '2',
      notes: '',
      with_default_checklist: true,
    },
  });
  const err = formState.errors;

  const create = useMutation({
    mutationFn: (body: ApplicationCreateInput) => applicationsApi.create(body),
    onSuccess: (app) => {
      void qc.invalidateQueries({ queryKey: ['applications'] });
      router.push(`/dashboard/applications/${app.id}`);
    },
    onError: (error) => {
      if (!applyFieldErrors(error, setError)) toastError(error);
    },
  });

  return (
    <Modal
      open
      onClose={onClose}
      title={t('newTitle')}
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {common('cancel')}
          </Button>
          <Button type="submit" form="new-application" loading={create.isPending}>
            {t('create')}
          </Button>
        </>
      }
    >
      <form
        id="new-application"
        noValidate
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={handleSubmit((v) =>
          create.mutate({
            title: v.title.trim(),
            degree_level: v.degree_level,
            ...(linked
              ? { program_id: link?.program_id, position_id: link?.position_id, professor_id: link?.professor_id }
              : { university_name: v.university_name.trim(), country_code: v.country_code || undefined }),
            deadline: v.deadline ?? undefined,
            priority: Number(v.priority),
            notes: v.notes.trim() || undefined,
            with_default_checklist: v.with_default_checklist,
          }),
        )}
      >
        <Field label={t('fieldTitle')} error={err.title?.message} hint={t('fieldTitleHint')} required className="sm:col-span-2">
          <Input {...register('title', { required: 'required' })} />
        </Field>
        <Field label={t('degree')}>
          <Select {...register('degree_level')}>
            <option value="master">{e('master')}</option>
            <option value="phd">{e('phd')}</option>
            <option value="postdoc">{e('postdoc')}</option>
          </Select>
        </Field>
        <Field label={t('priority')}>
          <Select {...register('priority')}>
            <option value="1">{t('priority1')}</option>
            <option value="2">{t('priority2')}</option>
            <option value="3">{t('priority3')}</option>
          </Select>
        </Field>
        {!linked && (
          <>
            <Field label={t('university')} error={err.university_name?.message} required>
              <Input {...register('university_name', { required: linked ? false : 'required' })} />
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
          </>
        )}
        <Field label={t('deadline')}>
          <Controller
            control={control}
            name="deadline"
            render={({ field }) => <DateInput value={field.value} onChange={field.onChange} />}
          />
        </Field>
        <Field label={t('notes')} className="sm:col-span-2">
          <Textarea rows={3} {...register('notes')} />
        </Field>
        <Checkbox id="default-checklist" label={t('withDefaultChecklist')} {...register('with_default_checklist')} className="sm:col-span-2" />
      </form>
    </Modal>
  );
}
