import { defineRouting } from 'next-intl/routing';

export const locales = ['fa', 'en'] as const;
export type Locale = (typeof locales)[number];

const envDefault = process.env.NEXT_PUBLIC_DEFAULT_LOCALE;
export const defaultLocale: Locale = envDefault === 'en' ? 'en' : 'fa';

export const routing = defineRouting({
  locales,
  defaultLocale,
  localePrefix: 'always',
});

export function isLocale(value: string | undefined | null): value is Locale {
  return value === 'fa' || value === 'en';
}

export function localeDir(locale: Locale): 'rtl' | 'ltr' {
  return locale === 'fa' ? 'rtl' : 'ltr';
}
