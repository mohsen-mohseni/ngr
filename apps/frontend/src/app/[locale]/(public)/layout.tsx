import { getTranslations, setRequestLocale } from 'next-intl/server';
import type { ReactNode } from 'react';
import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';
import type { Locale } from '@/lib/api/types';
import { brandName, getSiteSettings } from '@/lib/site';
import { SITE_URL } from '@/lib/seo';

export default async function PublicLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  setRequestLocale(locale);
  const [settings, t] = await Promise.all([getSiteSettings(), getTranslations({ locale, namespace: 'meta' })]);
  const brand = brandName(settings, locale, t('brand'));

  const organization = {
    '@context': 'https://schema.org',
    '@type': 'EducationalOrganization',
    name: brand,
    url: `${SITE_URL}/${locale}`,
    email: settings?.contact_email ?? undefined,
    sameAs: [settings?.telegram_url, settings?.instagram_url, settings?.linkedin_url].filter(Boolean),
  };

  return (
    <>
      <Header brand={brand} />
      <main id="main">{children}</main>
      <Footer settings={settings} locale={locale} />
      <script
        type="application/ld+json"
        // JSON-LD must be inlined; content is JSON-serialized data, `<` escaped.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organization).replace(/</g, '\\u003c') }}
      />
    </>
  );
}
