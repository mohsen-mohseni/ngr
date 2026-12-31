import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Markdown } from '@/components/content/Markdown';
import { serverFetchOrNotFound } from '@/lib/api/server';
import type { CmsPage, Locale } from '@/lib/api/types';
import { formatDate, localized } from '@/lib/format';
import { pageMetadata } from '@/lib/seo';

const LEGAL_SLUGS = ['terms', 'privacy', 'refund-policy'] as const;
type Params = { params: Promise<{ locale: string; slug: string }> };

async function load(slug: string, locale: Locale) {
  if (!(LEGAL_SLUGS as readonly string[]).includes(slug)) notFound();
  return serverFetchOrNotFound<CmsPage>(`/pages/${slug}`, { locale, revalidate: 3600 });
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { locale: raw, slug } = await params;
  const locale = raw as Locale;
  const page = await load(slug, locale);
  return pageMetadata({
    locale,
    path: `/legal/${slug}`,
    title: localized(page, 'title', locale),
    description: localized(page, 'seo_description', locale) || undefined,
  });
}

export default async function LegalPage({ params }: Params) {
  const { locale: raw, slug } = await params;
  const locale = raw as Locale;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'legal' });
  const page = await load(slug, locale);

  return (
    <article className="container-page max-w-3xl py-12">
      <h1 className="text-3xl font-bold text-navy-900">{localized(page, 'title', locale)}</h1>
      <p className="mt-2 text-sm text-slate-500">{t('updated', { date: formatDate(page.updated_at, locale) })}</p>
      <Markdown source={localized(page, 'body', locale)} className="mt-8" />
    </article>
  );
}
