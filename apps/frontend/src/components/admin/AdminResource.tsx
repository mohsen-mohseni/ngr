'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useEffect, useState, type ReactNode } from 'react';
import { Controller, useForm, type FieldValues, type UseFormSetError } from 'react-hook-form';
import { api } from '@/lib/api/client';
import type { Paginated } from '@/lib/api/types';
import { useApiError } from '@/lib/useApiError';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { EmptyState, PageHeader } from '../ui/display';
import { Field } from '../ui/Field';
import { Input, Select } from '../ui/inputs';
import { Modal } from '../ui/Modal';
import type { Option } from '../ui/MultiSelect';
import { Pagination } from '../ui/Pagination';
import { QueryState } from '../ui/QueryState';
import { DataTable, type Column } from '../ui/Table';
import { useToast } from '../ui/Toast';
import { FieldControl, toFormValues, toPayload, validateField, type FieldConfig } from './fields';

export type Row = Record<string, unknown> & { id: number };

export interface ListFilter {
  name: string;
  label: string;
  options: Option<string>[];
}

export interface AdminResourceProps<T extends Row> {
  /** e.g. "/admin/professors" — list, create (POST), get/update/delete on `${endpoint}/{id}`. */
  endpoint: string;
  title: string;
  description?: string;
  columns: Column<T>[];
  /** Form fields; a function receives the record being edited (null when creating). */
  fields?: FieldConfig[] | ((item: T | null) => FieldConfig[]);
  filters?: ListFilter[];
  /** Fixed query params added to the list request. */
  baseQuery?: Record<string, string | number | boolean>;
  /** Load the full record before editing (list rows may be compact). */
  fetchDetail?: boolean;
  canCreate?: boolean;
  canDelete?: boolean;
  updateMethod?: 'PUT' | 'PATCH';
  defaults?: Record<string, unknown>;
  /** Adjust the body before sending (e.g. merge extra structures). */
  transformPayload?: (payload: Record<string, unknown>, item: T | null) => Record<string, unknown>;
  rowActions?: (row: T, refresh: () => void) => ReactNode;
  headerActions?: ReactNode;
  formSize?: 'md' | 'lg' | 'xl';
  /** Show the search box (default true). */
  searchable?: boolean;
  /**
   * 'paginated' (default): the endpoint returns `{items,total,page,page_size}` and handles `q`/filters.
   * 'array': the endpoint returns a plain array; search, filters and paging happen in the browser.
   */
  listMode?: 'paginated' | 'array';
  /** Text used for client-side search in 'array' mode (defaults to all string values of the row). */
  searchText?: (row: T) => string;
  onRowClick?: (row: T) => void;
}

const PAGE_SIZE = 25;

function defaultSearchText(row: Record<string, unknown>): string {
  return Object.values(row)
    .filter((v) => typeof v === 'string' || typeof v === 'number')
    .join(' ');
}

/** Applies search, select filters and paging to a plain-array response. */
export function paginateLocally<T extends Row>(
  rows: T[],
  opts: { page: number; pageSize: number; search: string; filters: Record<string, string>; searchText?: (row: T) => string },
): Paginated<T> {
  const needle = opts.search.toLowerCase();
  const filtered = rows.filter((row) => {
    if (needle && !(opts.searchText ?? defaultSearchText)(row).toLowerCase().includes(needle)) return false;
    return Object.entries(opts.filters).every(([k, v]) => String(row[k] ?? '') === v);
  });
  const start = (opts.page - 1) * opts.pageSize;
  return { items: filtered.slice(start, start + opts.pageSize), total: filtered.length, page: opts.page, page_size: opts.pageSize };
}

/** Config-driven list + create/edit/delete screen for simple admin resources. */
export function AdminResource<T extends Row>(props: AdminResourceProps<T>) {
  const {
    endpoint,
    title,
    description,
    columns,
    fields,
    filters = [],
    baseQuery,
    canCreate = Boolean(fields),
    canDelete = true,
    rowActions,
    headerActions,
    searchable = true,
    listMode = 'paginated',
    searchText,
    onRowClick,
  } = props;
  const t = useTranslations('admin.common');
  const qc = useQueryClient();
  const { toastError } = useApiError();
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const [filterValues, setFilterValues] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<T | 'new' | null>(null);
  const [deleting, setDeleting] = useState<T | null>(null);

  useEffect(() => {
    const h = window.setTimeout(() => {
      setSearch(q.trim());
      setPage(1);
    }, 350);
    return () => window.clearTimeout(h);
  }, [q]);

  const pagedQuery = useQuery({
    queryKey: ['admin', endpoint, { page, search, filterValues, baseQuery }],
    queryFn: () =>
      api.get<Paginated<T>>(endpoint, { page, page_size: PAGE_SIZE, q: search || undefined, ...baseQuery, ...filterValues }),
    placeholderData: keepPreviousData,
    enabled: listMode === 'paginated',
  });
  const arrayQuery = useQuery({
    queryKey: ['admin', endpoint, 'all', baseQuery],
    queryFn: () => api.get<T[]>(endpoint, baseQuery),
    enabled: listMode === 'array',
  });
  const query =
    listMode === 'array'
      ? {
          ...arrayQuery,
          data: arrayQuery.data
            ? paginateLocally(arrayQuery.data, { page, pageSize: PAGE_SIZE, search, filters: filterValues, searchText })
            : undefined,
        }
      : pagedQuery;
  const refresh = () => void qc.invalidateQueries({ queryKey: ['admin', endpoint] });

  const remove = useMutation({
    mutationFn: (id: number) => api.delete(`${endpoint}/${id}`),
    onSuccess: refresh,
    onError: toastError,
  });

  const allColumns: Column<T>[] = [
    ...columns,
    ...(fields || rowActions
      ? [
          {
            key: '__actions',
            header: <span className="sr-only">{t('actions')}</span>,
            className: 'w-px whitespace-nowrap',
            cell: (row: T) => (
              <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                {rowActions?.(row, refresh)}
                {fields && (
                  <Button variant="ghost" size="sm" onClick={() => setEditing(row)}>
                    {t('edit')}
                  </Button>
                )}
                {fields && canDelete && (
                  <Button variant="ghost" size="sm" className="text-red-700" onClick={() => setDeleting(row)}>
                    {t('delete')}
                  </Button>
                )}
              </div>
            ),
          },
        ]
      : []),
  ];

  return (
    <div>
      <PageHeader
        title={title}
        description={description}
        actions={
          <>
            {headerActions}
            {canCreate && fields && <Button onClick={() => setEditing('new')}>{t('create')}</Button>}
          </>
        }
      />
      {(searchable || filters.length > 0) && (
        <div className="mb-4 flex flex-wrap items-end gap-3">
          {searchable && (
            <label className="flex min-w-56 flex-1 flex-col gap-1 text-xs font-medium text-slate-600 sm:max-w-sm">
              {t('search')}
              <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} />
            </label>
          )}
          {filters.map((f) => (
            <label key={f.name} className="flex min-w-40 flex-col gap-1 text-xs font-medium text-slate-600">
              {f.label}
              <Select
                value={filterValues[f.name] ?? ''}
                onChange={(e) => {
                  const v = e.target.value;
                  setFilterValues((prev) => {
                    const next = { ...prev };
                    if (v) next[f.name] = v;
                    else delete next[f.name];
                    return next;
                  });
                  setPage(1);
                }}
              >
                <option value="">{t('all')}</option>
                {f.options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
            </label>
          ))}
        </div>
      )}
      <QueryState query={query}>
        {(data) => (
          <>
            <DataTable<T>
              rows={data.items}
              rowKey={(r) => r.id}
              columns={allColumns}
              onRowClick={onRowClick}
              empty={<EmptyState title={t('empty')} />}
            />
            <Pagination page={data.page} pageSize={data.page_size} total={data.total} onChange={setPage} />
          </>
        )}
      </QueryState>

      {editing && fields && (
        <ResourceForm<T>
          {...props}
          fields={fields}
          item={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            refresh();
            setEditing(null);
          }}
        />
      )}
      <ConfirmDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title={t('deleteTitle')}
        description={t('deleteConfirm')}
        tone="danger"
        confirmLabel={t('delete')}
        loading={remove.isPending}
        onConfirm={() => {
          if (deleting) remove.mutate(deleting.id);
          setDeleting(null);
        }}
      />
    </div>
  );
}

function ResourceForm<T extends Row>({
  endpoint,
  fields,
  item,
  fetchDetail,
  updateMethod = 'PUT',
  defaults,
  transformPayload,
  formSize = 'lg',
  title,
  onClose,
  onSaved,
}: AdminResourceProps<T> & {
  fields: FieldConfig[] | ((item: T | null) => FieldConfig[]);
  item: T | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = useTranslations('admin.common');
  const toast = useToast();
  const { messageFor, applyFieldErrors } = useApiError();
  const [error, setError] = useState<string | null>(null);

  const detail = useQuery({
    queryKey: ['admin', endpoint, 'detail', item?.id],
    queryFn: () => api.get<T>(`${endpoint}/${item!.id}`),
    enabled: Boolean(item && fetchDetail),
  });
  const record: T | null = item ? (fetchDetail ? (detail.data ?? null) : item) : null;
  const loading = Boolean(item && fetchDetail && detail.isPending);
  const resolved = typeof fields === 'function' ? fields(record) : fields;

  return (
    <Modal open onClose={onClose} title={item ? t('editTitle', { title }) : t('createTitle', { title })} size={formSize}>
      {loading ? (
        <p className="py-8 text-center text-sm text-slate-500">{t('loading')}</p>
      ) : (
        <InnerForm<T>
          key={record?.id ?? 'new'}
          fields={resolved}
          record={record}
          defaults={defaults}
          error={error}
          onCancel={onClose}
          onSubmit={async (values, setFieldError) => {
            setError(null);
            let body = toPayload(resolved, values);
            if (transformPayload) body = transformPayload(body, record);
            try {
              if (record) {
                await (updateMethod === 'PATCH'
                  ? api.patch(`${endpoint}/${record.id}`, body)
                  : api.put(`${endpoint}/${record.id}`, body));
              } else {
                await api.post(endpoint, body);
              }
              toast.success(t('saved'));
              onSaved();
            } catch (e) {
              if (!applyFieldErrors(e, setFieldError)) setError(messageFor(e));
            }
          }}
        />
      )}
    </Modal>
  );
}

function InnerForm<T extends Row>({
  fields,
  record,
  defaults,
  error,
  onSubmit,
  onCancel,
}: {
  fields: FieldConfig[];
  record: T | null;
  defaults?: Record<string, unknown>;
  error: string | null;
  onSubmit: (values: Record<string, unknown>, setError: UseFormSetError<FieldValues>) => Promise<void>;
  onCancel: () => void;
}) {
  const t = useTranslations('admin.common');
  const common = useTranslations('common');
  const form = useForm<FieldValues>({ defaultValues: toFormValues(fields, record, defaults) });
  const values = form.watch();

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit((v) => onSubmit(v, form.setError))}
      className="space-y-4"
    >
      {error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map((f) => (
          <Controller
            key={f.name}
            control={form.control}
            name={f.name}
            rules={{ validate: (v) => validateField(f, v) }}
            render={({ field, fieldState }) => {
              const id = `field-${f.name}`;
              const control = (
                <FieldControl
                  field={f}
                  id={id}
                  value={field.value}
                  onChange={field.onChange}
                  values={values}
                  item={record}
                  invalid={Boolean(fieldState.error)}
                />
              );
              // Checkboxes carry their own label; read-only custom blocks are display-only (no form control to label).
              if (f.type === 'checkbox' || (f.type === 'custom' && f.readOnly)) {
                return <div className={f.wide ? 'sm:col-span-2' : undefined}>{control}</div>;
              }
              return (
                <Field
                  label={f.label}
                  hint={f.hint}
                  required={f.required}
                  error={fieldState.error?.message}
                  className={f.wide || f.type === 'markdown' || f.type === 'textarea' ? 'sm:col-span-2' : undefined}
                >
                  {control}
                </Field>
              );
            }}
          />
        ))}
      </div>
      <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
        <Button variant="outline" onClick={onCancel}>
          {common('cancel')}
        </Button>
        <Button type="submit" loading={form.formState.isSubmitting}>
          {t('save')}
        </Button>
      </div>
    </form>
  );
}
