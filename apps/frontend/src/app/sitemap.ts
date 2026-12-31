import type { MetadataRoute } from 'next';
import { serverFetchSafe } from '@/lib/api/server';
import type { SitemapResponse } from '@/lib/api/types';
import { SITE_URL } from '@/lib/seo';

export const revalidate = 3600;

const LOCALES = ['fa', 'en'] as const;
const STATIC_PATHS = [
  '',
  '/services',
  '/pricing',
  '/articles',
  '/universities',
  '/professors',
  '/positions',
  '/programs',
  '/about',
  '/faq',
  '/contact',
  '/free-consultation',
];

function bilingual(path: string, lastModified?: string): MetadataRoute.Sitemap {
  const languages = Object.fromEntries(LOCALES.map((l) => [l, `${SITE_URL}/${l}${path}`]));
  return LOCALES.map((l) => ({
    url: `${SITE_URL}/${l}${path}`,
    lastModified,
    alternates: { languages },
  }));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const data = await serverFetchSafe<SitemapResponse | null>('/public/sitemap', null, { revalidate: 3600 });
  const entries: MetadataRoute.Sitemap = STATIC_PATHS.flatMap((p) => bilingual(p));
  if (!data) return entries;

  for (const s of data.services) entries.push(...bilingual(`/services/${s.slug}`, s.updated_at));
  for (const p of data.pages) {
    if (['terms', 'privacy', 'refund-policy'].includes(p.slug)) entries.push(...bilingual(`/legal/${p.slug}`, p.updated_at));
  }
  for (const u of data.universities) entries.push(...bilingual(`/universities/${u.slug}`, u.updated_at));
  for (const p of data.professors) entries.push(...bilingual(`/professors/${p.slug}`, p.updated_at));
  for (const p of data.positions) entries.push(...bilingual(`/positions/${p.slug}`, p.updated_at));
  for (const p of data.programs) entries.push(...bilingual(`/programs/${p.slug}`, p.updated_at));
  // Articles are per-language documents with their own slugs.
  for (const a of data.articles) {
    entries.push({ url: `${SITE_URL}/${a.locale}/articles/${a.slug}`, lastModified: a.updated_at });
  }
  return entries;
}
