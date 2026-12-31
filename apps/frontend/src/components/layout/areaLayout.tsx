import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import type { ReactNode } from 'react';
import type { Locale } from '@/lib/api/types';
import { brandName, getSiteSettings } from '@/lib/site';
import { AppShell, type Area } from './AppShell';

export const privateMetadata: Metadata = { robots: { index: false, follow: false } };

/** Server wrapper shared by the dashboard, mentor and admin layouts. */
export async function AreaLayout({
  area,
  children,
  params,
}: {
  area: Area;
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const [settings, t] = await Promise.all([getSiteSettings(), getTranslations({ locale, namespace: 'meta' })]);
  return (
    <AppShell area={area} brand={brandName(settings, locale, t('brand'))}>
      {children}
    </AppShell>
  );
}
