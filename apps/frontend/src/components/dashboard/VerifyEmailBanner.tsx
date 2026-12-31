'use client';

import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { authApi } from '@/lib/api/endpoints';
import { useAuth } from '@/lib/auth';
import { useApiError } from '@/lib/useApiError';
import { Button } from '../ui/Button';
import { Alert } from '../ui/display';
import { useToast } from '../ui/Toast';

/** Unverified users can browse and edit their profile but cannot buy, request or pay. */
export function VerifyEmailBanner() {
  const t = useTranslations('dashboard.verify');
  const { user } = useAuth();
  const toast = useToast();
  const { toastError } = useApiError();
  const resend = useMutation({
    mutationFn: authApi.resendVerification,
    onSuccess: () => toast.success(t('sent')),
    onError: toastError,
  });

  if (!user || user.email_verified) return null;
  return (
    <Alert
      tone="warning"
      title={t('title')}
      className="mb-6"
      action={
        <Button variant="outline" size="sm" loading={resend.isPending} onClick={() => resend.mutate()}>
          {t('resend')}
        </Button>
      }
    >
      {t('text', { email: user.email })}
    </Alert>
  );
}
