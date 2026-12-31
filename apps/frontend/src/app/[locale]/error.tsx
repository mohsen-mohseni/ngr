'use client';

import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { Button } from '@/components/ui/Button';

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations('errors');
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main className="container-page flex min-h-[60vh] flex-col items-center justify-center gap-4 py-20 text-center">
      <h1 className="text-2xl font-bold text-navy-900">{t('pageTitle')}</h1>
      <p className="max-w-md text-slate-600">{t('pageDescription')}</p>
      <Button onClick={reset}>{t('retry')}</Button>
    </main>
  );
}
