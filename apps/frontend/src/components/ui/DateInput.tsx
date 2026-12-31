'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useMemo } from 'react';
import { formatNumber } from '@/lib/format';
import {
  JALALI_MONTHS_FA,
  jalaliMonthLength,
  parseIsoDate,
  toGregorian,
  toIsoDate,
  toJalali,
} from '@/lib/format/jalali';
import type { Locale } from '@/lib/api/types';
import { Input, Select } from './inputs';

interface DateInputProps {
  id?: string;
  value: string | null | undefined;
  onChange: (value: string | null) => void;
  disabled?: boolean;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
  minYear?: number;
  maxYear?: number;
}

/**
 * Date picker whose value is always an ISO Gregorian date (YYYY-MM-DD) or null.
 * Persian users choose a Jalali day/month/year; English users get the native date input.
 */
export function DateInput(props: DateInputProps) {
  const locale = useLocale() as Locale;
  if (locale !== 'fa') {
    return (
      <Input
        id={props.id}
        type="date"
        value={props.value ?? ''}
        disabled={props.disabled}
        aria-invalid={props['aria-invalid']}
        aria-describedby={props['aria-describedby']}
        onChange={(e) => props.onChange(e.target.value || null)}
      />
    );
  }
  return <JalaliDateInput {...props} />;
}

function JalaliDateInput({ id, value, onChange, disabled, minYear, maxYear, ...aria }: DateInputProps) {
  const t = useTranslations('common');
  const current = useMemo(() => {
    const g = value ? parseIsoDate(value) : null;
    return g ? toJalali(g) : null;
  }, [value]);

  const thisJYear = toJalali({
    year: new Date().getFullYear(),
    month: new Date().getMonth() + 1,
    day: new Date().getDate(),
  }).year;
  const from = minYear ?? thisJYear - 60;
  const to = maxYear ?? thisJYear + 6;
  const years: number[] = [];
  for (let y = to; y >= from; y -= 1) years.push(y);

  const year = current?.year ?? null;
  const month = current?.month ?? null;
  const day = current?.day ?? null;
  const daysInMonth = year && month ? jalaliMonthLength(year, month) : 31;

  /** Any selected part produces a full date (missing parts default); emptying a part clears the value. */
  function update(next: { year: number | null; month: number | null; day: number | null }) {
    if (next.year === null && next.month === null && next.day === null) {
      onChange(null);
      return;
    }
    const y = next.year ?? thisJYear;
    const m = next.month ?? 1;
    const d = Math.min(next.day ?? 1, jalaliMonthLength(y, m));
    onChange(toIsoDate(toGregorian({ year: y, month: m, day: d })));
  }

  const toNum = (v: string) => (v ? Number(v) : null);

  return (
    <div className="flex gap-2" role="group">
      <Select
        id={id}
        aria-label={t('day')}
        value={day ?? ''}
        disabled={disabled}
        {...aria}
        onChange={(e) => (e.target.value ? update({ year, month, day: toNum(e.target.value) }) : onChange(null))}
        className="w-20"
      >
        <option value="">{t('day')}</option>
        {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((d) => (
          <option key={d} value={d}>
            {formatNumber(d, 'fa')}
          </option>
        ))}
      </Select>
      <Select
        aria-label={t('month')}
        value={month ?? ''}
        disabled={disabled}
        onChange={(e) => (e.target.value ? update({ year, month: toNum(e.target.value), day }) : onChange(null))}
        className="flex-1"
      >
        <option value="">{t('month')}</option>
        {JALALI_MONTHS_FA.map((name, i) => (
          <option key={name} value={i + 1}>
            {name}
          </option>
        ))}
      </Select>
      <Select
        aria-label={t('year')}
        value={year ?? ''}
        disabled={disabled}
        onChange={(e) => (e.target.value ? update({ year: toNum(e.target.value), month, day }) : onChange(null))}
        className="w-24"
      >
        <option value="">{t('year')}</option>
        {years.map((y) => (
          <option key={y} value={y}>
            {formatNumber(y, 'fa').replace(/٬/g, '')}
          </option>
        ))}
      </Select>
      {value && (
        <button
          type="button"
          className="px-1 text-xs text-slate-500 hover:text-slate-800"
          onClick={() => onChange(null)}
          disabled={disabled}
        >
          {t('clear')}
        </button>
      )}
    </div>
  );
}

/** Date + time input. Value is an ISO datetime in UTC (or null); edits happen in local time. */
export function DateTimeInput({
  id,
  value,
  onChange,
  disabled,
  ...aria
}: Omit<DateInputProps, 'minYear' | 'maxYear'>) {
  const t = useTranslations('common');
  const local = value ? new Date(value) : null;
  const datePart = local ? toIsoDate({ year: local.getFullYear(), month: local.getMonth() + 1, day: local.getDate() }) : null;
  const timePart = local
    ? `${String(local.getHours()).padStart(2, '0')}:${String(local.getMinutes()).padStart(2, '0')}`
    : '';

  function combine(date: string | null, time: string) {
    if (!date) {
      onChange(null);
      return;
    }
    const [h, m] = (time || '09:00').split(':').map(Number);
    const p = parseIsoDate(date);
    if (!p) return;
    const d = new Date(p.year, p.month - 1, p.day, h ?? 9, m ?? 0);
    onChange(d.toISOString());
  }

  return (
    <div className="flex flex-wrap gap-2">
      <div className="min-w-56 flex-1">
        <DateInput id={id} value={datePart} onChange={(d) => combine(d, timePart)} disabled={disabled} {...aria} />
      </div>
      <Input
        type="time"
        aria-label={t('time')}
        value={timePart}
        disabled={disabled || !datePart}
        onChange={(e) => combine(datePart, e.target.value)}
        className="w-32"
        dir="ltr"
      />
    </div>
  );
}
