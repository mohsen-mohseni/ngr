import 'server-only';
import { cache } from 'react';
import { serverFetchSafe } from './api/server';
import type { Locale, PublicSettings } from './api/types';

/** Public site settings, deduplicated per request. */
export const getSiteSettings = cache(
  (): Promise<PublicSettings | null> => serverFetchSafe<PublicSettings | null>('/public/settings', null, { revalidate: 600 }),
);

export function brandName(settings: PublicSettings | null, locale: Locale, fallback: string): string {
  if (!settings) return fallback;
  return (locale === 'fa' ? settings.brand_name_fa : settings.brand_name_en) || fallback;
}
