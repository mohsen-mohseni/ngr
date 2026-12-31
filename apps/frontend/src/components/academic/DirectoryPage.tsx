import type { ReactNode } from 'react';
import { EmptyState, PageHeader } from '../ui/display';
import { LinkPagination } from '../ui/LinkPagination';
import { formatNumber } from '@/lib/format';
import type { Locale } from '@/lib/api/types';
import { FilterBar, type FilterDef } from './FilterBar';

/** Shared shell for directory list pages: header, filters, result count, grid and pagination. */
export function DirectoryPage({
  title,
  description,
  filters,
  total,
  totalLabel,
  emptyTitle,
  emptyText,
  children,
  pathname,
  searchParams,
  page,
  pageSize,
  locale,
}: {
  title: string;
  description: string;
  filters: FilterDef[];
  total: number;
  totalLabel: (count: string) => string;
  emptyTitle: string;
  emptyText?: string;
  children: ReactNode;
  pathname: string;
  searchParams: Record<string, string | undefined>;
  page: number;
  pageSize: number;
  locale: Locale;
}) {
  return (
    <div className="container-page py-12">
      <PageHeader title={title} description={description} />
      <FilterBar filters={filters} />
      <p className="mb-4 text-sm text-slate-600" aria-live="polite">
        {totalLabel(formatNumber(total, locale))}
      </p>
      {total === 0 ? (
        <EmptyState title={emptyTitle} description={emptyText} />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
      )}
      <LinkPagination
        pathname={pathname}
        searchParams={searchParams}
        page={page}
        pageSize={pageSize}
        total={total}
        locale={locale}
      />
    </div>
  );
}

export const DIRECTORY_PAGE_SIZE = 18;

export function pageFrom(sp: Record<string, string | undefined>): number {
  return Math.max(1, Number(sp.page) || 1);
}
