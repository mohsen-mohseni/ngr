'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { AuthCard } from '@/components/auth/AuthCard';
import { Button, buttonClasses } from '@/components/ui/Button';
import { Alert } from '@/components/ui/display';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/inputs';
import { Link } from '@/i18n/navigation';
import { authApi } from '@/lib/api/endpoints';
import { useApiError } from '@/lib/useApiError';
import { passwordSchema } from '@/lib/validation';

const schema = z
  .object({ password: passwordSchema, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'passwordMismatch' });
type Values = z.infer<typeof schema>;

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetForm />
    </Suspense>
  );
}

function ResetForm() {
  const t = useTranslations('auth');
  const token = useSearchParams().get('token');
  const { messageFor } = useApiError();
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm<Values>({ resolver: zodResolver(schema) });

  async function onSubmit(v: Values) {
    if (!token) return;
    setError(null);
    try {
      await authApi.resetPassword(token, v.password);
      setDone(true);
    } catch (e) {
      setError(messageFor(e));
    }
  }

  return (
    <AuthCard title={t('resetTitle')} description={t('resetDescription')}>
      {!token ? (
        <Alert tone="danger">{t('tokenMissing')}</Alert>
      ) : done ? (
        <div className="space-y-4">
          <Alert tone="success">{t('resetDone')}</Alert>
          <Link href="/login" className={buttonClasses('primary', 'lg', 'w-full')}>
            {t('loginLink')}
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {error && <Alert tone="danger">{error}</Alert>}
          <Field label={t('newPassword')} error={formState.errors.password?.message} hint={t('passwordHint')} required>
            <Input type="password" autoComplete="new-password" autoFocus {...register('password')} />
          </Field>
          <Field label={t('confirmPassword')} error={formState.errors.confirm?.message} required>
            <Input type="password" autoComplete="new-password" {...register('confirm')} />
          </Field>
          <Button type="submit" className="w-full" size="lg" loading={formState.isSubmitting}>
            {t('resetSubmit')}
          </Button>
        </form>
      )}
    </AuthCard>
  );
}
