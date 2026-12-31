import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { formatNumber } from '@/lib/format';
import type { Locale } from '@/lib/api/types';
import { buttonClasses } from './Button';

/** Server-rendered, crawlable pagination that preserves the current filters. */
export async function LinkPagination({
  pathname,
  searchParams,
  page,
  pageSize,
  total,
  locale,
}: {
  pathname: string;
  searchParams: Record<string, string | undefined>;
  page: number;
  pageSize: number;
  total: number;
  locale: Locale;
}) {
  const t = await getTranslations({ locale, namespace: 'common' });
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;

  const hrefFor = (p: number) => {
    const query: Record<string, string> = {};
    for (const [k, v] of Object.entries(searchParams)) if (v) query[k] = v;
    if (p > 1) query.page = String(p);
    else delete query.page;
    return { pathname, query };
  };

  return (
    <nav className="mt-8 flex items-center justify-between gap-3 text-sm" aria-label={t('pagination')}>
      <span className="text-slate-600">
        {t('pageOf', { page: formatNumber(page, locale), pages: formatNumber(pages, locale) })}
      </span>
      <div className="flex gap-2">
        {page > 1 ? (
          <Link href={hrefFor(page - 1)} rel="prev" className={buttonClasses('outline', 'sm')}>
            {t('previous')}
          </Link>
        ) : null}
        {page < pages ? (
          <Link href={hrefFor(page + 1)} rel="next" className={buttonClasses('outline', 'sm')}>
            {t('next')}
          </Link>
        ) : null}
      </div>
    </nav>
  );
}
