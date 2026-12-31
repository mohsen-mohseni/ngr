'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import type { Option } from '../ui/MultiSelect';
import { Input, Select } from '../ui/inputs';

export type OptionLoader = (q: string, values: Record<string, unknown>) => Promise<Option<number>[]>;

/**
 * Searchable single-select over remote options. `known` seeds the label of the
 * current value (edit forms) so it displays even when not in the first result page.
 */
export function AsyncSelect({
  id,
  value,
  onChange,
  load,
  queryKey,
  values,
  known,
  disabled,
  ...aria
}: {
  id?: string;
  value: number | null;
  onChange: (value: number | null) => void;
  load: OptionLoader;
  queryKey: readonly unknown[];
  values: Record<string, unknown>;
  known?: Option<number> | null;
  disabled?: boolean;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
}) {
  const t = useTranslations('common');
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');

  useEffect(() => {
    const h = window.setTimeout(() => setDebounced(q.trim()), 300);
    return () => window.clearTimeout(h);
  }, [q]);

  const { data, isFetching } = useQuery({
    queryKey: [...queryKey, debounced],
    queryFn: () => load(debounced, values),
    staleTime: 60_000,
  });

  const options = [...(data ?? [])];
  if (known && value === known.value && !options.some((o) => o.value === known.value)) options.unshift(known);
  if (value !== null && !options.some((o) => o.value === value)) options.unshift({ value, label: `#${value}` });

  return (
    <div className="flex gap-2">
      <Input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={t('search')}
        aria-label={t('search')}
        className="w-36 shrink-0"
        disabled={disabled}
      />
      <Select
        id={id}
        value={value ?? ''}
        disabled={disabled}
        aria-busy={isFetching || undefined}
        {...aria}
        onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}
      >
        <option value="">{t('none')}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </Select>
    </div>
  );
}
