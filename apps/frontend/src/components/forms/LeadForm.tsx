'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { publicApi } from '@/lib/api/endpoints';
import type { LeadKind, Locale } from '@/lib/api/types';
import { useAuth } from '@/lib/auth';
import { useApiError } from '@/lib/useApiError';
import { Button } from '../ui/Button';
import { Alert } from '../ui/display';
import { Field } from '../ui/Field';
import { Input, Select, Textarea } from '../ui/inputs';

const schema = z.object({
  name: z.string().trim().min(2, 'required'),
  email: z.email('email'),
  phone: z.string().trim().max(32, 'tooLong').optional(),
  subject: z.string().trim().max(200, 'tooLong').optional(),
  message: z.string().trim().min(10, 'minLength10').max(5000, 'tooLong'),
  target_degree: z.enum(['', 'master', 'phd']).optional(),
  field_of_study: z.string().trim().max(200, 'tooLong').optional(),
  preferred_contact: z.string().trim().max(50, 'tooLong').optional(),
  /** Honeypot — see the hidden input below. */
  website: z.string().optional(),
});
type Values = z.infer<typeof schema>;

export function LeadForm({ kind }: { kind: LeadKind }) {
  const t = useTranslations('leads');
  const locale = useLocale() as Locale;
  const { user } = useAuth();
  const { messageFor, applyFieldErrors } = useApiError();
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    values: { name: user?.full_name ?? '', email: user?.email ?? '', phone: user?.phone ?? '', message: '' },
    resetOptions: { keepDirtyValues: true },
  });
  const { register, handleSubmit, formState } = form;
  const err = formState.errors;

  async function onSubmit(values: Values) {
    setError(null);
    try {
      await publicApi.createLead({
        kind,
        locale,
        name: values.name,
        email: values.email,
        message: values.message,
        phone: values.phone || undefined,
        subject: values.subject || undefined,
        target_degree: values.target_degree || undefined,
        field_of_study: values.field_of_study || undefined,
        preferred_contact: values.preferred_contact || undefined,
        website: values.website || undefined,
      });
      setDone(true);
    } catch (e) {
      if (!applyFieldErrors(e, form.setError)) setError(messageFor(e));
    }
  }

  if (done) {
    return (
      <Alert tone="success" title={t('successTitle')}>
        {kind === 'free_consultation' ? t('successConsultation') : t('successContact')}
      </Alert>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {/* Honeypot: invisible to people and assistive tech; bots that fill every field get silently dropped. */}
      <div aria-hidden="true" className="absolute -start-[9999px] size-px overflow-hidden">
        <label>
          Website
          <input type="text" tabIndex={-1} autoComplete="off" {...register('website')} />
        </label>
      </div>
      {error && <Alert tone="danger">{error}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('name')} error={err.name?.message} required>
          <Input autoComplete="name" {...register('name')} />
        </Field>
        <Field label={t('email')} error={err.email?.message} required>
          <Input type="email" autoComplete="email" {...register('email')} />
        </Field>
        <Field label={t('phone')} error={err.phone?.message} hint={t('phoneHint')}>
          <Input type="tel" autoComplete="tel" {...register('phone')} />
        </Field>
        {kind === 'contact' ? (
          <Field label={t('subject')} error={err.subject?.message}>
            <Input {...register('subject')} />
          </Field>
        ) : (
          <Field label={t('targetDegree')} error={err.target_degree?.message}>
            <Select {...register('target_degree')}>
              <option value="">{t('choose')}</option>
              <option value="master">{t('degreeMaster')}</option>
              <option value="phd">{t('degreePhd')}</option>
            </Select>
          </Field>
        )}
      </div>
      {kind === 'free_consultation' && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('fieldOfStudy')} error={err.field_of_study?.message}>
            <Input {...register('field_of_study')} />
          </Field>
          <Field label={t('preferredContact')} error={err.preferred_contact?.message} hint={t('preferredContactHint')}>
            <Input {...register('preferred_contact')} />
          </Field>
        </div>
      )}
      <Field
        label={kind === 'free_consultation' ? t('messageConsultation') : t('message')}
        error={err.message?.message}
        required
      >
        <Textarea rows={6} {...register('message')} />
      </Field>
      <p className="text-xs text-slate-500">{t('privacyNote')}</p>
      <Button type="submit" loading={formState.isSubmitting} size="lg">
        {kind === 'free_consultation' ? t('submitConsultation') : t('submit')}
      </Button>
    </form>
  );
}
