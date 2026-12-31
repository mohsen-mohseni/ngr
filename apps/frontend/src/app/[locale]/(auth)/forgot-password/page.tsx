'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { AuthCard } from '@/components/auth/AuthCard';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/display';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/inputs';
import { Link } from '@/i18n/navigation';
import { authApi } from '@/lib/api/endpoints';
import { useApiError } from '@/lib/useApiError';

const schema = z.object({ email: z.email('email') });
type Values = z.infer<typeof schema>;

export default function ForgotPasswordPage() {
  const t = useTranslations('auth');
  const { messageFor } = useApiError();
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm<Values>({ resolver: zodResolver(schema) });

  async function onSubmit(v: Values) {
    setError(null);
    try {
      await authApi.forgotPassword(v.email);
      setSent(true);
    } catch (e) {
      setError(messageFor(e));
    }
  }

  return (
    <AuthCard
      title={t('forgotTitle')}
      description={t('forgotDescription')}
      footer={
        <Link href="/login" className="font-semibold text-navy-700 hover:underline">
          {t('backToLogin')}
        </Link>
      }
    >
      {sent ? (
        <Alert tone="success">{t('forgotSent')}</Alert>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {error && <Alert tone="danger">{error}</Alert>}
          <Field label={t('email')} error={formState.errors.email?.message} required>
            <Input type="email" autoComplete="email" autoFocus {...register('email')} />
          </Field>
          <Button type="submit" className="w-full" size="lg" loading={formState.isSubmitting}>
            {t('forgotSubmit')}
          </Button>
        </form>
      )}
    </AuthCard>
  );
}
