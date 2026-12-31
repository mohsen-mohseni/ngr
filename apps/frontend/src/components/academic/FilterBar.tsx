'use client';

import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { useEffect, useEffectEvent, useRef, useState, useTransition } from 'react';
import { usePathname, useRouter } from '@/i18n/navigation';
import { Button } from '../ui/Button';
import { Checkbox, Input, Select } from '../ui/inputs';

export interface FilterOption {
  value: string;
  label: string;
}

export type FilterDef =
  | { type: 'search'; name: string; label: string; placeholder?: string }
  | { type: 'select'; name: string; label: string; options: FilterOption[]; allLabel?: string }
  | { type: 'checkbox'; name: string; label: string; /** value written when checked */ on?: string; /** value written when unchecked (omit to remove) */ off?: string; defaultChecked?: boolean };

/** URL-synced filters for public directory pages. Changing a filter resets pagination. */
export function FilterBar({ filters }: { filters: FilterDef[] }) {
  const t = useTranslations('common');
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [resetKey, setResetKey] = useState(0);

  function apply(updates: Record<string, string | null>) {
    const next = new URLSearchParams(searchParams.toString());
    for (const [k, v] of Object.entries(updates)) {
      if (v === null || v === '') next.delete(k);
      else next.set(k, v);
    }
    next.delete('page');
    const qs = next.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  }

  const hasActive = filters.some((f) => searchParams.has(f.name));

  return (
    <div
      className="mb-6 flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4"
      role="search"
      aria-busy={pending}
    >
      {filters.map((f) => {
        const current = searchParams.get(f.name);
        if (f.type === 'search') {
          return <SearchInput key={`${f.name}-${resetKey}`} def={f} initial={current ?? ''} onCommit={(v) => apply({ [f.name]: v })} />;
        }
        if (f.type === 'select') {
          return (
            <label key={f.name} className="flex min-w-40 flex-1 flex-col gap-1 text-xs font-medium text-slate-600 sm:max-w-56">
              {f.label}
              <Select value={current ?? ''} onChange={(e) => apply({ [f.name]: e.target.value })}>
                <option value="">{f.allLabel ?? t('all')}</option>
                {f.options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
            </label>
          );
        }
        const on = f.on ?? 'true';
        const checked = current === null ? Boolean(f.defaultChecked) : current === on;
        return (
          <Checkbox
            key={f.name}
            id={`filter-${f.name}`}
            label={f.label}
            checked={checked}
            className="h-10"
            onChange={(e) => apply({ [f.name]: e.target.checked ? on : (f.off ?? null) })}
          />
        );
      })}
      {hasActive && (
        <Button
          variant="ghost"
          size="sm"
          className="h-10"
          onClick={() => {
            setResetKey((k) => k + 1);
            apply(Object.fromEntries(filters.map((f) => [f.name, null])));
          }}
        >
          {t('clearFilters')}
        </Button>
      )}
    </div>
  );
}

function SearchInput({
  def,
  initial,
  onCommit,
}: {
  def: Extract<FilterDef, { type: 'search' }>;
  initial: string;
  onCommit: (value: string) => void;
}) {
  const [value, setValue] = useState(initial);
  const first = useRef(true);
  const commit = useEffectEvent((v: string) => onCommit(v));

  // Debounce typing; skip the initial render.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const id = window.setTimeout(() => commit(value.trim()), 400);
    return () => window.clearTimeout(id);
  }, [value]);

  return (
    <label className="flex min-w-56 flex-[2] flex-col gap-1 text-xs font-medium text-slate-600">
      {def.label}
      <Input type="search" value={value} placeholder={def.placeholder} onChange={(e) => setValue(e.target.value)} />
    </label>
  );
}
