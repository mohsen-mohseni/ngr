'use client';

import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { AuthCard } from '@/components/auth/AuthCard';
import { buttonClasses } from '@/components/ui/Button';
import { Alert } from '@/components/ui/display';
import { Spinner } from '@/components/ui/Spinner';
import { Link } from '@/i18n/navigation';
import { authApi } from '@/lib/api/endpoints';
import { useAuth } from '@/lib/auth';
import { useApiError } from '@/lib/useApiError';

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={null}>
      <Verify />
    </Suspense>
  );
}

function Verify() {
  const t = useTranslations('auth');
  const token = useSearchParams().get('token');
  const { user, refetch } = useAuth();
  const { messageFor } = useApiError();
  const [state, setState] = useState<'pending' | 'done' | 'error'>(token ? 'pending' : 'error');
  const [message, setMessage] = useState<string>(token ? '' : t('tokenMissing'));
  const started = useRef(false);

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;
    authApi
      .verifyEmail(token)
      .then(() => {
        // Refresh the cached session (if any) so the "unverified" banner disappears.
        void refetch();
        setState('done');
      })
      .catch((e: unknown) => {
        setMessage(messageFor(e));
        setState('error');
      });
  }, [token, refetch, messageFor]);

  return (
    <AuthCard title={t('verifyTitle')}>
      {state === 'pending' && (
        <p className="flex items-center gap-2 text-slate-600">
          <Spinner /> {t('verifying')}
        </p>
      )}
      {state === 'done' && (
        <div className="space-y-4">
          <Alert tone="success">{t('verified')}</Alert>
          <Link href={user ? '/dashboard' : '/login'} className={buttonClasses('primary', 'lg', 'w-full')}>
            {user ? t('goToDashboard') : t('loginLink')}
          </Link>
        </div>
      )}
      {state === 'error' && <Alert tone="danger">{message}</Alert>}
    </AuthCard>
  );
}
