import type { Metadata } from 'next';
import type { Locale } from './api/types';

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '');

/**
 * Builds canonical + hreflang alternates. `paths` maps each locale to its path
 * (without the locale prefix); pass a single string when the path is the same.
 * The language switcher reads these <link rel="alternate"> tags, so pages whose
 * slug differs per language (articles) still switch to the right URL.
 */
export function pageMetadata({
  locale,
  path,
  title,
  description,
  images,
  type = 'website',
  noindex,
}: {
  locale: Locale;
  path: string | Partial<Record<Locale, string>>;
  title: string;
  description?: string | null;
  images?: string[];
  type?: 'website' | 'article';
  noindex?: boolean;
}): Metadata {
  const paths: Partial<Record<Locale, string>> = typeof path === 'string' ? { fa: path, en: path } : path;
  const own = paths[locale] ?? '';
  const languages: Record<string, string> = {};
  for (const [l, p] of Object.entries(paths)) languages[l] = `${SITE_URL}/${l}${p}`;
  if (paths.fa !== undefined) languages['x-default'] = `${SITE_URL}/fa${paths.fa}`;

  return {
    title,
    description: description ?? undefined,
    alternates: { canonical: `${SITE_URL}/${locale}${own}`, languages },
    openGraph: {
      title,
      description: description ?? undefined,
      url: `${SITE_URL}/${locale}${own}`,
      locale: locale === 'fa' ? 'fa_IR' : 'en_US',
      type,
      images,
    },
    robots: noindex ? { index: false, follow: false } : undefined,
  };
}

/** Plain-text excerpt for meta descriptions. */
export function excerpt(text: string | null | undefined, max = 160): string | undefined {
  if (!text) return undefined;
  const plain = text.replace(/[#*_>`[\]()!-]/g, '').replace(/\s+/g, ' ').trim();
  return plain.length > max ? `${plain.slice(0, max - 1)}…` : plain;
}
