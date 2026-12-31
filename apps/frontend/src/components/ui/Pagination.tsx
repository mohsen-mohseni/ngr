'use client';

import { useLocale, useTranslations } from 'next-intl';
import { formatNumber } from '@/lib/format';
import type { Locale } from '@/lib/api/types';
import { Button } from './Button';

/** Button-based pagination for client-side lists. Public pages use <LinkPagination>. */
export function Pagination({
  page,
  pageSize,
  total,
  onChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  onChange: (page: number) => void;
}) {
  const t = useTranslations('common');
  const locale = useLocale() as Locale;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  return (
    <nav className="mt-4 flex items-center justify-between gap-3 text-sm" aria-label={t('pagination')}>
      <span className="text-slate-600">
        {t('pageOf', { page: formatNumber(page, locale), pages: formatNumber(pages, locale) })}
      </span>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>
          {t('previous')}
        </Button>
        <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => onChange(page + 1)}>
          {t('next')}
        </Button>
      </div>
    </nav>
  );
}
