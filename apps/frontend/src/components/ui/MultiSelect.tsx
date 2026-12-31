'use client';

import { useTranslations } from 'next-intl';
import { useId, useMemo, useState } from 'react';
import { Input } from './inputs';

export interface Option<V extends string | number = string> {
  value: V;
  label: string;
}

/** Searchable checkbox list with removable chips. Suitable for up to a few hundred options. */
export function MultiSelect<V extends string | number>({
  id,
  options,
  value,
  onChange,
  disabled,
  onSearch,
}: {
  id?: string;
  options: Option<V>[];
  value: V[];
  onChange: (value: V[]) => void;
  disabled?: boolean;
  /** When provided, search is delegated (async options); otherwise options are filtered locally. */
  onSearch?: (q: string) => void;
}) {
  const t = useTranslations('common');
  const listId = useId();
  const [q, setQ] = useState('');
  const selected = useMemo(() => new Set(value), [value]);
  const labelFor = useMemo(() => new Map(options.map((o) => [o.value, o.label])), [options]);
  const visible = onSearch ? options : options.filter((o) => o.label.toLowerCase().includes(q.trim().toLowerCase()));

  function toggle(v: V) {
    onChange(selected.has(v) ? value.filter((x) => x !== v) : [...value, v]);
  }

  return (
    <div className="rounded-lg border border-slate-300 bg-white">
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-1.5 border-b border-slate-100 p-2" aria-label={t('selected')}>
          {value.map((v) => (
            <li key={String(v)}>
              <button
                type="button"
                disabled={disabled}
                onClick={() => toggle(v)}
                className="inline-flex items-center gap-1 rounded-full bg-navy-50 px-2.5 py-0.5 text-xs font-medium text-navy-800 hover:bg-navy-100"
                aria-label={t('removeItem', { item: labelFor.get(v) ?? String(v) })}
              >
                {labelFor.get(v) ?? String(v)} <span aria-hidden>×</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="p-2">
        <Input
          id={id}
          type="search"
          value={q}
          disabled={disabled}
          placeholder={t('search')}
          aria-controls={listId}
          onChange={(e) => {
            setQ(e.target.value);
            onSearch?.(e.target.value);
          }}
          className="h-9"
        />
      </div>
      <ul id={listId} className="max-h-48 overflow-y-auto px-2 pb-2" role="group">
        {visible.length === 0 && <li className="px-2 py-1.5 text-sm text-slate-500">{t('noResults')}</li>}
        {visible.map((o) => (
          <li key={String(o.value)}>
            <label className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-slate-50">
              <input
                type="checkbox"
                className="size-4 rounded border-slate-300"
                checked={selected.has(o.value)}
                disabled={disabled}
                onChange={() => toggle(o.value)}
              />
              {o.label}
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}
