'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { Controller, useForm } from 'react-hook-form';
import { AsyncSelect } from '@/components/admin/AsyncSelect';
import { mentorLoader } from '@/components/admin/shared';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardHeader, PageHeader } from '@/components/ui/display';
import { Field } from '@/components/ui/Field';
import { Input, Textarea } from '@/components/ui/inputs';
import { QueryState } from '@/components/ui/QueryState';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api/client';
import type { AdminSettings } from '@/lib/api/types';
import { useApiError } from '@/lib/useApiError';

const KEY = ['admin', 'settings'];

export default function AdminSettingsPage() {
  const t = useTranslations('admin.settings');
  const settings = useQuery({ queryKey: KEY, queryFn: () => api.get<AdminSettings>('/admin/settings') });
  return (
    <div className="max-w-4xl">
      <PageHeader title={t('title')} description={t('description')} />
      <QueryState query={settings}>{(data) => <SettingsForm initial={data} />}</QueryState>
    </div>
  );
}

type TextKey = Exclude<keyof AdminSettings, 'default_mentor_id' | 'order_expiry_hours' | 'auto_confirm_days'>;
type Values = Record<TextKey, string> & { default_mentor_id: number | null; order_expiry_hours: string; auto_confirm_days: string };

const URL_RE = /^https?:\/\/\S+$/i;

function SettingsForm({ initial }: { initial: AdminSettings }) {
  const t = useTranslations('admin.settings');
  const toast = useToast();
  const qc = useQueryClient();
  const { messageFor, applyFieldErrors } = useApiError();

  const toValues = (s: AdminSettings): Values => {
    const out = {} as Values;
    for (const [k, v] of Object.entries(s)) {
      (out as Record<string, unknown>)[k] = k === 'default_mentor_id' ? v : v === null || v === undefined ? '' : String(v);
    }
    return out;
  };
  const form = useForm<Values>({ defaultValues: toValues(initial) });
  const { register, handleSubmit, control, formState, setError } = form;
  const err = formState.errors;

  const save = useMutation({
    mutationFn: (v: Values) => {
      const body: Record<string, unknown> = {};
      for (const [k, raw] of Object.entries(v)) {
        if (k === 'default_mentor_id') body[k] = raw;
        else if (k === 'order_expiry_hours' || k === 'auto_confirm_days') body[k] = Number(raw);
        else body[k] = typeof raw === 'string' && raw.trim() !== '' ? raw.trim() : null;
      }
      return api.put<AdminSettings>('/admin/settings', body);
    },
    onSuccess: (data) => {
      qc.setQueryData(KEY, data);
      form.reset(toValues(data));
      toast.success(t('saved'));
    },
    onError: (e) => {
      if (!applyFieldErrors(e, setError)) toast.error(messageFor(e));
    },
  });

  const url = { validate: (v: string) => v === '' || URL_RE.test(v) || 'url' };
  const required = { validate: (v: string) => v.trim() !== '' || 'required' };
  const int = (min: number, max: number) => ({
    validate: (v: string) => (Number.isInteger(Number(v)) && Number(v) >= min && Number(v) <= max) || t('rangeError', { min, max }),
  });

  return (
    <form noValidate onSubmit={handleSubmit((v) => save.mutate(v))} className="space-y-6">
      <Card>
        <CardHeader title={t('brandTitle')} />
        <CardBody className="grid gap-4 sm:grid-cols-2">
          <Field label={t('brandFa')} required error={err.brand_name_fa?.message}>
            <Input dir="rtl" {...register('brand_name_fa', required)} />
          </Field>
          <Field label={t('brandEn')} required error={err.brand_name_en?.message}>
            <Input dir="ltr" {...register('brand_name_en', required)} />
          </Field>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title={t('contactTitle')} description={t('contactText')} />
        <CardBody className="grid gap-4 sm:grid-cols-2">
          <Field label={t('email')} error={err.contact_email?.message}>
            <Input type="email" dir="ltr" {...register('contact_email', { validate: (v) => v === '' || /^\S+@\S+\.\S+$/.test(v) || 'email' })} />
          </Field>
          <Field label={t('phone')} error={err.contact_phone?.message}>
            <Input dir="ltr" {...register('contact_phone')} />
          </Field>
          {(['telegram_url', 'whatsapp_url', 'instagram_url', 'linkedin_url'] as const).map((k) => (
            <Field key={k} label={t(k)} error={err[k]?.message}>
              <Input type="url" dir="ltr" placeholder="https://" {...register(k, url)} />
            </Field>
          ))}
          <Field label={t('addressFa')} error={err.address_fa?.message}>
            <Textarea rows={2} dir="rtl" {...register('address_fa')} />
          </Field>
          <Field label={t('addressEn')} error={err.address_en?.message}>
            <Textarea rows={2} dir="ltr" {...register('address_en')} />
          </Field>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title={t('paymentTitle')} description={t('paymentText')} />
        <CardBody className="grid gap-4 sm:grid-cols-2">
          {(
            [
              ['payment_instructions_irr_fa', 'rtl'],
              ['payment_instructions_irr_en', 'ltr'],
              ['payment_instructions_eur_fa', 'rtl'],
              ['payment_instructions_eur_en', 'ltr'],
            ] as const
          ).map(([k, dir]) => (
            <Field key={k} label={t(k)} error={err[k]?.message}>
              <Textarea rows={5} dir={dir} {...register(k)} />
            </Field>
          ))}
        </CardBody>
      </Card>

      <Card>
        <CardHeader title={t('opsTitle')} />
        <CardBody className="grid gap-4 sm:grid-cols-2">
          <Field label={t('defaultMentor')} hint={t('defaultMentorHint')} error={err.default_mentor_id?.message}>
            <Controller
              control={control}
              name="default_mentor_id"
              render={({ field }) => (
                <AsyncSelect
                  value={field.value}
                  onChange={field.onChange}
                  load={mentorLoader}
                  values={{}}
                  queryKey={['admin-options', 'mentors']}
                />
              )}
            />
          </Field>
          <Field label={t('termsVersion')} hint={t('termsVersionHint')} required error={err.terms_version?.message}>
            <Input dir="ltr" {...register('terms_version', required)} />
          </Field>
          <Field label={t('orderExpiry')} hint={t('orderExpiryHint')} error={err.order_expiry_hours?.message}>
            <Input type="number" dir="ltr" min={1} max={720} {...register('order_expiry_hours', int(1, 720))} />
          </Field>
          <Field label={t('autoConfirm')} hint={t('autoConfirmHint')} error={err.auto_confirm_days?.message}>
            <Input type="number" dir="ltr" min={1} max={60} {...register('auto_confirm_days', int(1, 60))} />
          </Field>
        </CardBody>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" size="lg" loading={save.isPending} disabled={!formState.isDirty}>
          {t('save')}
        </Button>
      </div>
    </form>
  );
}
