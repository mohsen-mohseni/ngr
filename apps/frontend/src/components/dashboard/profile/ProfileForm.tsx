'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { Controller, useForm } from 'react-hook-form';
import { documentDownloadUrl } from '@/lib/api/client';
import { documentsApi, profileApi } from '@/lib/api/endpoints';
import { DEGREE_LEVELS, type StudentProfile, type StudentProfileInput } from '@/lib/api/types';
import { useAppLocale, useCountries } from '@/lib/hooks';
import { useApiError } from '@/lib/useApiError';
import { emptyToNull } from '@/lib/validation';
import { Button } from '../../ui/Button';
import { Card, CardBody, CardHeader } from '../../ui/display';
import { DateInput } from '../../ui/DateInput';
import { Field } from '../../ui/Field';
import { Input, Select, Textarea } from '../../ui/inputs';
import { MultiSelect } from '../../ui/MultiSelect';
import { useToast } from '../../ui/Toast';
import { DocumentUploader } from '../FileUpload';

type Values = {
  country_of_residence: string;
  city: string;
  date_of_birth: string | null;
  target_degree: string;
  target_countries: string[];
  target_intake: string;
  research_interests: string;
  career_goals: string;
  linkedin_url: string;
  website_url: string;
};

function toValues(p: StudentProfile): Values {
  return {
    country_of_residence: p.country_of_residence ?? '',
    city: p.city ?? '',
    date_of_birth: p.date_of_birth,
    target_degree: p.target_degree ?? '',
    target_countries: p.target_countries,
    target_intake: p.target_intake ?? '',
    research_interests: p.research_interests ?? '',
    career_goals: p.career_goals ?? '',
    linkedin_url: p.linkedin_url ?? '',
    website_url: p.website_url ?? '',
  };
}

const URL_RE = /^https?:\/\/\S+$/i;

export function ProfileForm({ profile }: { profile: StudentProfile }) {
  const t = useTranslations('profile');
  const e = useTranslations('enums.degreeLevel');
  const locale = useAppLocale();
  const qc = useQueryClient();
  const toast = useToast();
  const { toastError, applyFieldErrors } = useApiError();
  const countries = useCountries();
  const cvDocs = useQuery({ queryKey: ['documents'], queryFn: () => documentsApi.list() });
  const cv = cvDocs.data?.find((d) => d.id === profile.cv_document_id) ?? null;

  const form = useForm<Values>({ defaultValues: toValues(profile) });
  const { register, handleSubmit, control, formState, setError } = form;
  const err = formState.errors;

  const save = useMutation({
    mutationFn: (body: StudentProfileInput) => profileApi.update(body),
    onSuccess: (data) => {
      qc.setQueryData(['profile'], data);
      form.reset(toValues(data));
      toast.success(t('saved'));
    },
    onError: (error) => {
      if (!applyFieldErrors(error, setError)) toastError(error);
    },
  });

  function buildBody(v: Values, cvId = profile.cv_document_id): StudentProfileInput {
    return {
      country_of_residence: emptyToNull(v.country_of_residence),
      city: emptyToNull(v.city),
      date_of_birth: v.date_of_birth,
      target_degree: (emptyToNull(v.target_degree) as StudentProfile['target_degree']) ?? null,
      target_countries: v.target_countries,
      target_intake: emptyToNull(v.target_intake),
      research_interests: emptyToNull(v.research_interests),
      career_goals: emptyToNull(v.career_goals),
      linkedin_url: emptyToNull(v.linkedin_url),
      website_url: emptyToNull(v.website_url),
      cv_document_id: cvId,
    };
  }

  const countryOptions =
    countries.data
      ?.map((c) => ({ value: c.code, label: locale === 'fa' ? c.name_fa : c.name_en }))
      .sort((a, b) => a.label.localeCompare(b.label, locale)) ?? [];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title={t('cvTitle')} description={t('cvDescription')} />
        <CardBody className="space-y-4">
          {cv ? (
            <p className="text-sm">
              {t('currentCv')}:{' '}
              <a href={documentDownloadUrl(cv.id)} target="_blank" rel="noopener noreferrer" className="font-medium text-navy-700 hover:underline">
                <bdi>{cv.title}</bdi>
              </a>
            </p>
          ) : (
            <p className="text-sm text-amber-700">{t('noCv')}</p>
          )}
          <DocumentUploader
            kinds={['cv']}
            defaultKind="cv"
            onUploaded={(doc) => {
              void qc.invalidateQueries({ queryKey: ['documents'] });
              save.mutate(buildBody(form.getValues(), doc.id));
            }}
          />
        </CardBody>
      </Card>

      <Card>
        <CardHeader title={t('goalsTitle')} />
        <CardBody>
          <form onSubmit={handleSubmit((v) => save.mutate(buildBody(v)))} className="space-y-4" noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t('countryOfResidence')} error={err.country_of_residence?.message} required>
                <Select {...register('country_of_residence', { required: 'required' })}>
                  <option value="">{t('choose')}</option>
                  {countryOptions.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={t('city')}>
                <Input {...register('city')} />
              </Field>
              <Field label={t('dateOfBirth')}>
                <Controller
                  control={control}
                  name="date_of_birth"
                  render={({ field }) => <DateInput value={field.value} onChange={field.onChange} />}
                />
              </Field>
              <Field label={t('targetDegree')} error={err.target_degree?.message} required>
                <Select {...register('target_degree', { required: 'required' })}>
                  <option value="">{t('choose')}</option>
                  {DEGREE_LEVELS.filter((d) => d === 'master' || d === 'phd').map((d) => (
                    <option key={d} value={d}>
                      {e(d)}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={t('targetIntake')} hint={t('targetIntakeHint')}>
                <Input {...register('target_intake')} />
              </Field>
            </div>
            <Field label={t('targetCountries')} error={err.target_countries?.message} required>
              <Controller
                control={control}
                name="target_countries"
                rules={{ validate: (v) => v.length > 0 || 'required' }}
                render={({ field }) => (
                  <MultiSelect options={countryOptions} value={field.value} onChange={field.onChange} />
                )}
              />
            </Field>
            <Field label={t('researchInterests')} error={err.research_interests?.message} hint={t('researchInterestsHint')} required>
              <Textarea rows={4} {...register('research_interests', { required: 'required' })} />
            </Field>
            <Field label={t('careerGoals')}>
              <Textarea rows={3} {...register('career_goals')} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="LinkedIn" error={err.linkedin_url?.message}>
                <Input type="url" {...register('linkedin_url', { validate: (v) => !v || URL_RE.test(v) || 'url' })} />
              </Field>
              <Field label={t('website')} error={err.website_url?.message}>
                <Input type="url" {...register('website_url', { validate: (v) => !v || URL_RE.test(v) || 'url' })} />
              </Field>
            </div>
            <div className="flex justify-end">
              <Button type="submit" loading={save.isPending} disabled={!formState.isDirty}>
                {t('save')}
              </Button>
            </div>
          </form>
        </CardBody>
      </Card>
    </div>
  );
}
