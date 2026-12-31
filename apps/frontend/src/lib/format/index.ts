import type { Currency, Locale, Money } from '@/lib/api/types';

const INTL_LOCALE: Record<Locale, string> = {
  fa: 'fa-IR-u-ca-persian-nu-arabext',
  en: 'en-GB',
};

const NUMBER_LOCALE: Record<Locale, string> = {
  fa: 'fa-IR',
  en: 'en-US',
};

function toDate(value: string | Date): Date | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  // Date-only strings are calendar dates: parse at noon UTC so no timezone shifts the day.
  const d = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00Z`) : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Calendar date: Jalali with Persian digits in `fa`, Gregorian in `en`. */
export function formatDate(value: string | Date | null | undefined, locale: Locale): string {
  if (!value) return '';
  const d = toDate(value);
  if (!d) return '';
  const dateOnly = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    ...(dateOnly ? { timeZone: 'UTC' } : {}),
  }).format(d);
}

export function formatDateTime(value: string | Date | null | undefined, locale: Locale): string {
  if (!value) return '';
  const d = toDate(value);
  if (!d) return '';
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function formatNumber(value: number | null | undefined, locale: Locale, maxFractionDigits = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '';
  return new Intl.NumberFormat(NUMBER_LOCALE[locale], { maximumFractionDigits: maxFractionDigits }).format(value);
}

/** Converts minor units to the unit shown to users: IRR rial -> Toman (÷10), EUR cents -> euros (÷100). */
export function minorToDisplay(amount: number, currency: Currency): number {
  return currency === 'IRR' ? amount / 10 : amount / 100;
}

/** Inverse of minorToDisplay, rounding to whole minor units. */
export function displayToMinor(value: number, currency: Currency): number {
  return Math.round(currency === 'IRR' ? value * 10 : value * 100);
}

export function formatMoney(money: Money | null | undefined, locale: Locale): string {
  if (!money) return '';
  return formatAmount(money.amount, money.currency, locale);
}

export function formatAmount(amount: number, currency: Currency, locale: Locale): string {
  const value = minorToDisplay(amount, currency);
  if (currency === 'IRR') {
    const n = formatNumber(value, locale, 0);
    return locale === 'fa' ? `${n} تومان` : `${n} Toman`;
  }
  return new Intl.NumberFormat(NUMBER_LOCALE[locale], { style: 'currency', currency: 'EUR' }).format(value);
}

export function formatFileSize(bytes: number, locale: Locale): string {
  if (bytes < 1024) return `${formatNumber(bytes, locale)} B`;
  if (bytes < 1024 * 1024) return `${formatNumber(bytes / 1024, locale, 1)} KB`;
  return `${formatNumber(bytes / (1024 * 1024), locale, 1)} MB`;
}

/** Localized name for bilingual records with `name_fa` / `name_en`. */
export function localized(record: object, field: string, locale: Locale): string {
  const r = record as Record<string, unknown>;
  const primary = r[`${field}_${locale}`];
  if (typeof primary === 'string' && primary) return primary;
  const other = r[`${field}_${locale === 'fa' ? 'en' : 'fa'}`];
  return typeof other === 'string' ? other : '';
}

/** Days from today until a date (negative if past). */
export function daysUntil(date: string, now: Date = new Date()): number {
  const target = toDate(date);
  if (!target) return Number.NaN;
  const start = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const end = Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), target.getUTCDate());
  return Math.round((end - start) / 86_400_000);
}
