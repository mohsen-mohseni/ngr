import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ArticleCard } from '@/components/content/ArticleCard';
import { EmptyState, PageHeader } from '@/components/ui/display';
import { LinkPagination } from '@/components/ui/LinkPagination';
import { serverFetchSafe } from '@/lib/api/server';
import type { ArticleSummary, Locale, Paginated } from '@/lib/api/types';
import { pageMetadata } from '@/lib/seo';

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
};

const PAGE_SIZE = 12;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: 'articles' });
  return pageMetadata({ locale, path: '/articles', title: t('title'), description: t('description') });
}

export default async function ArticlesPage({ params, searchParams }: Props) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const t = await getTranslations({ locale, namespace: 'articles' });
  const data = await serverFetchSafe<Paginated<ArticleSummary>>(
    '/articles',
    { items: [], total: 0, page, page_size: PAGE_SIZE },
    { locale, query: { locale, page, page_size: PAGE_SIZE, q: sp.q } },
  );

  return (
    <div className="container-page py-12">
      <PageHeader title={t('title')} description={t('description')} />
      <form className="mb-8 flex max-w-md gap-2" role="search">
        <label htmlFor="article-q" className="sr-only">
          {t('search')}
        </label>
        <input
          id="article-q"
          name="q"
          defaultValue={sp.q ?? ''}
          placeholder={t('search')}
          className="h-10 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-navy-600 focus:outline-none"
        />
      </form>
      {data.items.length === 0 ? (
        <EmptyState title={t('empty')} />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {data.items.map((a) => (
            <ArticleCard key={a.id} article={a} locale={locale} />
          ))}
        </div>
      )}
      <LinkPagination
        pathname="/articles"
        searchParams={{ q: sp.q }}
        page={page}
        pageSize={PAGE_SIZE}
        total={data.total}
        locale={locale}
      />
    </div>
  );
}
