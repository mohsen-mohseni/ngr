import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Suspense, type ReactNode } from 'react';
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/lib/api/types';
import { brandName, getSiteSettings } from '@/lib/site';

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AuthLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const [settings, t] = await Promise.all([getSiteSettings(), getTranslations({ locale, namespace: 'meta' })]);

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-navy-50 to-slate-50">
      <header className="container-page flex h-16 items-center justify-between">
        <Link href="/" className="text-lg font-bold text-navy-900">
          {brandName(settings, locale, t('brand'))}
        </Link>
        <Suspense fallback={null}>
          <LanguageSwitcher />
        </Suspense>
      </header>
      <main id="main" className="flex flex-1 items-start justify-center px-4 py-10 sm:items-center">
        <div className="w-full max-w-md">{children}</div>
      </main>
    </div>
  );
}
