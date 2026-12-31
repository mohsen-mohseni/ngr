'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { api } from '@/lib/api/client';
import type { Currency } from '@/lib/api/types';
import { displayToMinor, minorToDisplay } from '@/lib/format';
import { Markdown } from '../content/Markdown';
import { DateInput, DateTimeInput } from '../ui/DateInput';
import { Checkbox, Input, Select, Textarea } from '../ui/inputs';
import { MultiSelect, type Option } from '../ui/MultiSelect';
import { AsyncSelect, type OptionLoader } from './AsyncSelect';

type Base = {
  name: string;
  label: string;
  required?: boolean;
  hint?: string;
  /** Spans both columns of the form grid. */
  wide?: boolean;
  /** Reads the form value from an API record (defaults to record[name]). */
  fromItem?: (item: Record<string, unknown>) => unknown;
  /** Omit from the request body. */
  readOnly?: boolean;
};

export type FieldConfig =
  | (Base & { type: 'text' | 'url' | 'email' | 'password'; dir?: 'ltr' | 'rtl' | 'auto' })
  | (Base & { type: 'textarea' | 'markdown'; rows?: number; dir?: 'ltr' | 'rtl' | 'auto' })
  | (Base & { type: 'number'; step?: string; min?: number })
  | (Base & { type: 'money'; currency: Currency })
  | (Base & { type: 'date' | 'datetime' | 'checkbox' | 'image' })
  | (Base & { type: 'select'; options: Option<string>[]; numeric?: boolean })
  | (Base & {
      type: 'async-select';
      load: OptionLoader;
      deps?: string[];
      knownFromItem?: (item: Record<string, unknown>) => Option<number> | null;
    })
  | (Base & { type: 'multiselect'; options: Option<string | number>[] })
  | (Base & {
      type: 'custom';
      render: (props: { value: unknown; onChange: (v: unknown) => void; values: Record<string, unknown> }) => ReactNode;
      toPayload?: (value: unknown) => unknown;
    });

/** Converts an API record into form state for the given fields. */
export function toFormValues(fields: FieldConfig[], item: Record<string, unknown> | null, defaults: Record<string, unknown> = {}) {
  const out: Record<string, unknown> = {};
  for (const f of fields) {
    const raw = item ? (f.fromItem ? f.fromItem(item) : item[f.name]) : defaults[f.name];
    switch (f.type) {
      case 'checkbox':
        out[f.name] = Boolean(raw);
        break;
      case 'multiselect':
        out[f.name] = Array.isArray(raw) ? raw : [];
        break;
      case 'money':
        out[f.name] = typeof raw === 'number' ? String(minorToDisplay(raw, f.currency)) : '';
        break;
      case 'number':
        out[f.name] = raw === null || raw === undefined ? '' : String(raw);
        break;
      case 'async-select':
        out[f.name] = typeof raw === 'number' ? raw : null;
        break;
      case 'date':
      case 'datetime':
      case 'image':
        out[f.name] = typeof raw === 'string' && raw ? raw : null;
        break;
      case 'custom':
        out[f.name] = raw ?? null;
        break;
      default:
        out[f.name] = raw === null || raw === undefined ? '' : String(raw);
    }
  }
  return out;
}

/** Converts form state into the request body (empty strings become null). */
export function toPayload(fields: FieldConfig[], values: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const f of fields) {
    if (f.readOnly) continue;
    const v = values[f.name];
    switch (f.type) {
      case 'checkbox':
        out[f.name] = Boolean(v);
        break;
      case 'multiselect':
        out[f.name] = Array.isArray(v) ? v : [];
        break;
      case 'money':
        out[f.name] = v === '' || v === null || v === undefined ? null : displayToMinor(Number(v), f.currency);
        break;
      case 'number':
        out[f.name] = v === '' || v === null || v === undefined ? null : Number(v);
        break;
      case 'select':
        out[f.name] = v === '' || v === undefined ? null : f.numeric ? Number(v) : v;
        break;
      case 'custom':
        out[f.name] = f.toPayload ? f.toPayload(v) : v;
        break;
      case 'async-select':
      case 'date':
      case 'datetime':
      case 'image':
        out[f.name] = v ?? null;
        break;
      case 'password':
        out[f.name] = typeof v === 'string' && v !== '' ? v : null;
        break;
      default: {
        const s = typeof v === 'string' ? v.trim() : '';
        out[f.name] = s === '' ? null : s;
      }
    }
  }
  return out;
}

export function validateField(f: FieldConfig, value: unknown): string | true {
  const empty =
    value === null || value === undefined || value === '' || (Array.isArray(value) && value.length === 0);
  if (f.required && empty && f.type !== 'checkbox') return 'required';
  if (!empty && f.type === 'url' && typeof value === 'string' && !/^https?:\/\/\S+$/i.test(value)) return 'url';
  if (!empty && f.type === 'password' && typeof value === 'string' && value.length < 8) return 'passwordMin';
  if (!empty && f.type === 'email' && typeof value === 'string' && !/^\S+@\S+\.\S+$/.test(value)) return 'email';
  if (!empty && (f.type === 'number' || f.type === 'money') && Number.isNaN(Number(value))) return 'number';
  return true;
}

/** Renders the control for one field config. */
export function FieldControl({
  field: f,
  value,
  onChange,
  values,
  item,
  id,
  invalid,
}: {
  field: FieldConfig;
  value: unknown;
  onChange: (v: unknown) => void;
  values: Record<string, unknown>;
  item: Record<string, unknown> | null;
  id: string;
  invalid: boolean;
}) {
  const aria = { id, 'aria-invalid': invalid || undefined };
  const str = typeof value === 'string' ? value : '';
  switch (f.type) {
    case 'text':
    case 'url':
    case 'email':
    case 'password':
      return (
        <Input
          {...aria}
          type={f.type}
          autoComplete={f.type === 'password' ? 'new-password' : undefined}
          dir={f.dir ?? (f.type === 'text' ? undefined : 'ltr')}
          value={str}
          onChange={(e) => onChange(e.target.value)}
        />
      );
    case 'textarea':
      return <Textarea {...aria} rows={f.rows ?? 4} dir={f.dir ?? 'auto'} value={str} onChange={(e) => onChange(e.target.value)} />;
    case 'markdown':
      return <MarkdownEditor {...aria} rows={f.rows ?? 14} dir={f.dir} value={str} onChange={onChange} />;
    case 'number':
      return (
        <Input {...aria} type="number" dir="ltr" step={f.step ?? 'any'} min={f.min} value={str} onChange={(e) => onChange(e.target.value)} />
      );
    case 'money':
      return (
        <div className="flex items-center gap-2">
          <Input {...aria} type="number" dir="ltr" step="any" min={0} value={str} onChange={(e) => onChange(e.target.value)} />
          <span className="shrink-0 text-sm text-slate-500">{f.currency === 'IRR' ? 'Toman' : 'EUR'}</span>
        </div>
      );
    case 'date':
      return <DateInput {...aria} value={(value as string | null) ?? null} onChange={onChange} />;
    case 'datetime':
      return <DateTimeInput {...aria} value={(value as string | null) ?? null} onChange={onChange} />;
    case 'checkbox':
      return <Checkbox id={id} label={f.label} checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} />;
    case 'select':
      return (
        <Select {...aria} value={str} onChange={(e) => onChange(e.target.value)}>
          {!f.required && <option value="">—</option>}
          {f.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      );
    case 'async-select':
      return (
        <AsyncSelect
          {...aria}
          value={(value as number | null) ?? null}
          onChange={onChange}
          load={f.load}
          values={values}
          queryKey={['admin-options', f.name, ...(f.deps ?? []).map((d) => values[d])]}
          known={item && f.knownFromItem ? f.knownFromItem(item) : null}
        />
      );
    case 'multiselect':
      return (
        <MultiSelect
          id={id}
          options={f.options}
          value={(Array.isArray(value) ? value : []) as (string | number)[]}
          onChange={onChange}
        />
      );
    case 'image':
      return <ImageField id={id} value={(value as string | null) ?? null} onChange={onChange} />;
    case 'custom':
      return <>{f.render({ value, onChange, values })}</>;
  }
}

function MarkdownEditor({
  id,
  value,
  onChange,
  rows,
  dir,
  ...aria
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  rows: number;
  dir?: 'ltr' | 'rtl' | 'auto';
  'aria-invalid'?: boolean;
}) {
  const t = useTranslations('admin.common');
  const [preview, setPreview] = useState(false);
  return (
    <div>
      <div className="mb-1 flex justify-end gap-1 text-xs">
        <button type="button" onClick={() => setPreview(false)} aria-pressed={!preview} className={!preview ? 'font-semibold text-navy-800' : 'text-slate-500'}>
          {t('write')}
        </button>
        <span className="text-slate-300">|</span>
        <button type="button" onClick={() => setPreview(true)} aria-pressed={preview} className={preview ? 'font-semibold text-navy-800' : 'text-slate-500'}>
          {t('preview')}
        </button>
      </div>
      {preview ? (
        <div className="min-h-40 rounded-lg border border-slate-200 bg-white p-4">
          <Markdown source={value || '—'} />
        </div>
      ) : (
        <Textarea id={id} rows={rows} dir={dir ?? 'auto'} className="font-mono text-[13px]" value={value} onChange={(e) => onChange(e.target.value)} {...aria} />
      )}
      <p className="mt-1 text-xs text-slate-500">{t('markdownHint')}</p>
    </div>
  );
}

function ImageField({ id, value, onChange }: { id: string; value: string | null; onChange: (v: string | null) => void }) {
  const t = useTranslations('admin.common');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File) {
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      form.set('file', file);
      const res = await api.upload<{ url: string }>('/admin/media', form);
      onChange(res.url);
    } catch {
      setError(t('uploadFailed'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      {value && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={value} alt="" className="h-24 rounded border border-slate-200 object-contain" />
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Input id={id} type="url" dir="ltr" value={value ?? ''} onChange={(e) => onChange(e.target.value || null)} placeholder="https://" className="flex-1" />
        <label className="cursor-pointer rounded-lg border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50">
          {busy ? t('uploading') : t('upload')}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            className="sr-only"
            disabled={busy}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void upload(f);
            }}
          />
        </label>
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}

/** Loader helper for async-select fields backed by a paginated admin list endpoint. */
export function listLoader(
  endpoint: string,
  label: (row: Record<string, unknown>) => string,
  extraQuery?: (values: Record<string, unknown>) => Record<string, string | number | undefined>,
): OptionLoader {
  return async (q, values) => {
    const res = await api.get<{ items: Record<string, unknown>[] }>(endpoint, { q, page_size: 50, ...(extraQuery?.(values) ?? {}) });
    return res.items.map((row) => ({ value: Number(row.id), label: label(row) }));
  };
}

/** Options for static multiselects (e.g. research fields), loaded once. */
export function useStaticOptions<T>(key: readonly unknown[], fetcher: () => Promise<T[]>, map: (row: T) => Option<number>) {
  const q = useQuery({ queryKey: key, queryFn: fetcher, staleTime: 5 * 60_000 });
  return q.data?.map(map) ?? [];
}
