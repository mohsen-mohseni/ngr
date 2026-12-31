'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useLocale, useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { AuthCard } from '@/components/auth/AuthCard';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/display';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/inputs';
import { Link, useRouter } from '@/i18n/navigation';
import { authApi } from '@/lib/api/endpoints';
import type { Locale } from '@/lib/api/types';
import { useAuth } from '@/lib/auth';
import { localNext } from '@/lib/redirect';
import { useApiError } from '@/lib/useApiError';
import { passwordSchema } from '@/lib/validation';

const schema = z
  .object({
    full_name: z.string().trim().min(2, 'required').max(120, 'tooLong'),
    email: z.email('email'),
    phone: z.string().trim().max(32, 'tooLong').optional(),
    password: passwordSchema,
    confirm: z.string(),
    accept_terms: z.boolean().refine((v) => v, 'acceptTerms'),
  })
  .refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'passwordMismatch' });
type Values = z.infer<typeof schema>;

export default function RegisterPage() {
  return (
    <Suspense fallback={null}>
      <RegisterForm />
    </Suspense>
  );
}

function RegisterForm() {
  const t = useTranslations('auth');
  const locale = useLocale() as Locale;
  const router = useRouter();
  const next = localNext(useSearchParams().get('next'));
  const { setUser } = useAuth();
  const { messageFor, applyFieldErrors } = useApiError();
  const [error, setError] = useState<string | null>(null);
  const [registered, setRegistered] = useState(false);

  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { accept_terms: false } });
  const { register, handleSubmit, formState } = form;
  const err = formState.errors;

  async function onSubmit(v: Values) {
    setError(null);
    try {
      await authApi.register({
        full_name: v.full_name,
        email: v.email,
        phone: v.phone || undefined,
        password: v.password,
        locale,
        accept_terms: true,
      });
      // Sign in straight away so the student can complete their profile while verification is pending.
      const res = await authApi.login(v.email, v.password);
      setUser(res.user);
      setRegistered(true);
      router.replace(next ?? '/dashboard/profile');
    } catch (e) {
      if (!applyFieldErrors(e, form.setError)) setError(messageFor(e));
    }
  }

  if (registered) {
    return (
      <AuthCard title={t('registeredTitle')}>
        <Alert tone="success">{t('registeredText')}</Alert>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title={t('registerTitle')}
      description={t('registerDescription')}
      footer={
        <>
          {t('haveAccount')}{' '}
          <Link href="/login" className="font-semibold text-navy-700 hover:underline">
            {t('loginLink')}
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {error && <Alert tone="danger">{error}</Alert>}
        <Field label={t('fullName')} error={err.full_name?.message} required>
          <Input autoComplete="name" {...register('full_name')} />
        </Field>
        <Field label={t('email')} error={err.email?.message} required>
          <Input type="email" autoComplete="email" {...register('email')} />
        </Field>
        <Field label={t('phone')} error={err.phone?.message} hint={t('phoneHint')}>
          <Input type="tel" autoComplete="tel" {...register('phone')} />
        </Field>
        <Field label={t('password')} error={err.password?.message} hint={t('passwordHint')} required>
          <Input type="password" autoComplete="new-password" {...register('password')} />
        </Field>
        <Field label={t('confirmPassword')} error={err.confirm?.message} required>
          <Input type="password" autoComplete="new-password" {...register('confirm')} />
        </Field>
        <div>
          <label className="flex items-start gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              className="mt-1 size-4 rounded border-slate-300"
              aria-invalid={err.accept_terms ? true : undefined}
              aria-describedby={err.accept_terms ? 'accept-terms-error' : undefined}
              {...register('accept_terms')}
            />
            <span>
              {t.rich('acceptTerms', {
                terms: (chunks) => (
                  <Link href="/legal/terms" target="_blank" className="font-medium text-navy-700 underline">
                    {chunks}
                  </Link>
                ),
                privacy: (chunks) => (
                  <Link href="/legal/privacy" target="_blank" className="font-medium text-navy-700 underline">
                    {chunks}
                  </Link>
                ),
              })}
            </span>
          </label>
          {err.accept_terms && (
            <p id="accept-terms-error" role="alert" className="mt-1 text-xs text-red-600">
              {t('acceptTermsRequired')}
            </p>
          )}
        </div>
        <Button type="submit" className="w-full" size="lg" loading={formState.isSubmitting}>
          {t('registerSubmit')}
        </Button>
      </form>
    </AuthCard>
  );
}
