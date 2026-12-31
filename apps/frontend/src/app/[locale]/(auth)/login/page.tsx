'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { AuthCard } from '@/components/auth/AuthCard';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/display';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/inputs';
import { Link, useRouter } from '@/i18n/navigation';
import { refreshSession } from '@/lib/api/client';
import { authApi } from '@/lib/api/endpoints';
import { useAuth } from '@/lib/auth';
import { homeFor, localNext } from '@/lib/redirect';
import { useApiError } from '@/lib/useApiError';

const schema = z.object({
  email: z.email('email'),
  password: z.string().min(1, 'required'),
});
type Values = z.infer<typeof schema>;

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const t = useTranslations('auth');
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = localNext(searchParams.get('next'));
  const { setUser, refetch } = useAuth();
  const { messageFor } = useApiError();
  const [error, setError] = useState<string | null>(null);
  const triedSilent = useRef(false);

  const { register, handleSubmit, formState } = useForm<Values>({ resolver: zodResolver(schema) });

  // If the access cookie expired but the refresh cookie is still valid, resume the session silently.
  useEffect(() => {
    if (triedSilent.current) return;
    triedSilent.current = true;
    void refreshSession().then(async (ok) => {
      if (!ok) return;
      const user = await refetch();
      if (user) router.replace(next ?? homeFor(user));
    });
  }, [next, refetch, router]);

  async function onSubmit(values: Values) {
    setError(null);
    try {
      const res = await authApi.login(values.email, values.password);
      setUser(res.user);
      router.replace(next ?? homeFor(res.user));
    } catch (e) {
      setError(messageFor(e));
    }
  }

  return (
    <AuthCard
      title={t('loginTitle')}
      description={t('loginDescription')}
      footer={
        <>
          {t('noAccount')}{' '}
          <Link href={{ pathname: '/register', query: next ? { next } : {} }} className="font-semibold text-navy-700 hover:underline">
            {t('registerLink')}
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {error && <Alert tone="danger">{error}</Alert>}
        <Field label={t('email')} error={formState.errors.email?.message} required>
          <Input type="email" autoComplete="email" autoFocus {...register('email')} />
        </Field>
        <Field label={t('password')} error={formState.errors.password?.message} required>
          <Input type="password" autoComplete="current-password" {...register('password')} />
        </Field>
        <div className="flex justify-end">
          <Link href="/forgot-password" className="text-sm text-navy-700 hover:underline">
            {t('forgotLink')}
          </Link>
        </div>
        <Button type="submit" className="w-full" size="lg" loading={formState.isSubmitting}>
          {t('loginSubmit')}
        </Button>
      </form>
    </AuthCard>
  );
}
