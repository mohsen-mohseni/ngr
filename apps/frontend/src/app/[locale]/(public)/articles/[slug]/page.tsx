import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Markdown } from '@/components/content/Markdown';
import { Link } from '@/i18n/navigation';
import { serverFetchOrNotFound } from '@/lib/api/server';
import type { ArticleDetail, Locale } from '@/lib/api/types';
import { formatDate, formatNumber } from '@/lib/format';
import { excerpt, pageMetadata, SITE_URL } from '@/lib/seo';

type Params = { params: Promise<{ locale: string; slug: string }> };

async function load(locale: Locale, slug: string) {
  return serverFetchOrNotFound<ArticleDetail>(`/articles/${locale}/${encodeURIComponent(slug)}`, { locale });
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { locale: raw, slug } = await params;
  const locale = raw as Locale;
  const a = await load(locale, slug);
  const paths: Partial<Record<Locale, string>> = { [locale]: `/articles/${a.slug}` };
  for (const tr of a.translations) paths[tr.locale] = `/articles/${tr.slug}`;
  return pageMetadata({
    locale,
    path: paths,
    title: a.seo_title || a.title,
    description: a.seo_description || excerpt(a.excerpt),
    images: a.cover_image_url ? [a.cover_image_url] : undefined,
    type: 'article',
  });
}

export default async function ArticlePage({ params }: Params) {
  const { locale: raw, slug } = await params;
  const locale = raw as Locale;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'articles' });
  const a = await load(locale, slug);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: a.title,
    description: a.excerpt ?? undefined,
    datePublished: a.published_at ?? undefined,
    inLanguage: locale,
    author: a.author_name ? { '@type': 'Person', name: a.author_name } : undefined,
    image: a.cover_image_url ?? undefined,
    mainEntityOfPage: `${SITE_URL}/${locale}/articles/${a.slug}`,
  };

  return (
    <article className="container-page max-w-3xl py-12">
      <nav aria-label={t('breadcrumb')} className="mb-6 text-sm text-slate-500">
        <Link href="/articles" className="hover:text-navy-800">
          {t('title')}
        </Link>
      </nav>
      <h1 className="text-3xl font-bold leading-tight text-navy-900 md:text-4xl">{a.title}</h1>
      <p className="mt-3 text-sm text-slate-500">
        {[a.author_name, formatDate(a.published_at, locale), t('readingTime', { minutes: formatNumber(a.reading_minutes, locale) })]
          .filter(Boolean)
          .join(' · ')}
      </p>
      {a.cover_image_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={a.cover_image_url} alt="" className="mt-8 aspect-[16/9] w-full rounded-xl object-cover" />
      )}
      <Markdown source={a.body_markdown} className="mt-8 prose-lg" />
      {a.translations.length > 0 && (
        <p className="mt-10 border-t border-slate-200 pt-6 text-sm text-slate-600">
          {a.translations.map((tr) => (
            <a key={tr.locale} href={`/${tr.locale}/articles/${tr.slug}`} hrefLang={tr.locale} lang={tr.locale} className="text-navy-700 hover:underline">
              {tr.locale === 'en' ? 'Read this article in English' : 'خواندن این مقاله به فارسی'}
            </a>
          ))}
        </p>
      )}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
    </article>
  );
}
