import { describe, expect, it } from 'vitest';
import {
  daysUntil,
  displayToMinor,
  formatAmount,
  formatDate,
  formatFileSize,
  formatMoney,
  formatNumber,
  localized,
  minorToDisplay,
} from './index';
import { isJalaliLeapYear, jalaliMonthLength, parseIsoDate, toGregorian, toIsoDate, toJalali } from './jalali';

const PERSIAN_DIGITS = /[۰-۹]/;

describe('money', () => {
  it('converts IRR rials to Toman and EUR cents to euros', () => {
    expect(minorToDisplay(1_000_000, 'IRR')).toBe(100_000);
    expect(minorToDisplay(12_345, 'EUR')).toBe(123.45);
  });

  it('round-trips display values to whole minor units', () => {
    expect(displayToMinor(100_000, 'IRR')).toBe(1_000_000);
    expect(displayToMinor(123.45, 'EUR')).toBe(12_345);
    expect(displayToMinor(0.1 + 0.2, 'EUR')).toBe(30);
  });

  it('formats Toman with the unit name in each locale', () => {
    expect(formatAmount(1_000_000, 'IRR', 'en')).toBe('100,000 Toman');
    const fa = formatAmount(1_000_000, 'IRR', 'fa');
    expect(fa).toMatch(PERSIAN_DIGITS);
    expect(fa.endsWith('تومان')).toBe(true);
  });

  it('formats EUR as currency', () => {
    expect(formatAmount(12_345, 'EUR', 'en')).toBe('€123.45');
    expect(formatMoney({ amount: 500, currency: 'EUR' }, 'en')).toBe('€5.00');
    expect(formatMoney(null, 'en')).toBe('');
  });
});

describe('numbers and sizes', () => {
  it('uses Persian digits in fa and Latin digits in en', () => {
    expect(formatNumber(1234, 'en')).toBe('1,234');
    expect(formatNumber(1234, 'fa')).toMatch(PERSIAN_DIGITS);
    expect(formatNumber(null, 'fa')).toBe('');
  });

  it('formats file sizes', () => {
    expect(formatFileSize(2 * 1024 * 1024, 'en')).toContain('2');
    expect(formatFileSize(2 * 1024 * 1024, 'en')).toMatch(/MB/);
  });
});

describe('dates', () => {
  it('formats calendar dates in the Jalali calendar for fa', () => {
    // 2026-03-21 is 1 Farvardin 1405.
    const fa = formatDate('2026-03-21', 'fa');
    expect(fa).toContain('فروردین');
    expect(fa).toContain('۱۴۰۵');
  });

  it('formats Gregorian dates for en without shifting date-only values', () => {
    expect(formatDate('2026-03-21', 'en')).toBe('21 March 2026');
  });

  it('returns an empty string for empty or invalid input', () => {
    expect(formatDate(null, 'en')).toBe('');
    expect(formatDate('not-a-date', 'en')).toBe('');
  });

  it('counts days until a date', () => {
    const now = new Date('2026-01-01T09:00:00Z');
    expect(daysUntil('2026-01-11', now)).toBe(10);
    expect(daysUntil('2025-12-31', now)).toBeLessThan(0);
  });
});

describe('jalali conversion', () => {
  it('converts Gregorian to Jalali', () => {
    expect(toJalali({ year: 2026, month: 3, day: 21 })).toEqual({ year: 1405, month: 1, day: 1 });
    expect(toJalali({ year: 2024, month: 3, day: 20 })).toEqual({ year: 1403, month: 1, day: 1 });
    expect(toJalali({ year: 2026, month: 12, day: 18 })).toEqual({ year: 1405, month: 9, day: 27 });
  });

  it('converts Jalali to Gregorian, including the leap day', () => {
    expect(toGregorian({ year: 1403, month: 12, day: 30 })).toEqual({ year: 2025, month: 3, day: 20 });
  });

  it('knows month lengths and leap years', () => {
    expect(isJalaliLeapYear(1403)).toBe(true);
    expect(isJalaliLeapYear(1404)).toBe(false);
    expect(jalaliMonthLength(1403, 12)).toBe(30);
    expect(jalaliMonthLength(1404, 12)).toBe(29);
    expect(jalaliMonthLength(1404, 1)).toBe(31);
    expect(jalaliMonthLength(1404, 7)).toBe(30);
  });

  it('parses and prints ISO dates', () => {
    expect(parseIsoDate('2026-03-21')).toEqual({ year: 2026, month: 3, day: 21 });
    expect(parseIsoDate('21/03/2026')).toBeNull();
    expect(toIsoDate({ year: 2026, month: 3, day: 1 })).toBe('2026-03-01');
  });
});

describe('localized', () => {
  it('picks the field for the locale and falls back to the other language', () => {
    const service = { name_fa: 'مشاوره', name_en: 'Consulting', summary_fa: '', summary_en: 'Short' };
    expect(localized(service, 'name', 'fa')).toBe('مشاوره');
    expect(localized(service, 'name', 'en')).toBe('Consulting');
    expect(localized(service, 'summary', 'fa')).toBe('Short');
    expect(localized(service, 'missing', 'fa')).toBe('');
  });
});
