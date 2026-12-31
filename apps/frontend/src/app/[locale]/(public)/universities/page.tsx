import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { UniversityCard } from '@/components/academic/cards';
import { DIRECTORY_PAGE_SIZE, DirectoryPage, pageFrom } from '@/components/academic/DirectoryPage';
import { countryOptions } from '@/components/academic/options';
import { serverFetchSafe } from '@/lib/api/server';
import type { Locale, Paginated, University } from '@/lib/api/types';
import { pageMetadata } from '@/lib/seo';

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: 'academic.universities' });
  return pageMetadata({ locale, path: '/universities', title: t('title'), description: t('description') });
}

export default async function UniversitiesPage({ params, searchParams }: Props) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const sp = await searchParams;
  const page = pageFrom(sp);
  const [t, countries] = await Promise.all([
    getTranslations({ locale, namespace: 'academic.universities' }),
    countryOptions(locale),
  ]);
  const query = { q: sp.q, country: sp.country };
  const data = await serverFetchSafe<Paginated<University>>(
    '/universities',
    { items: [], total: 0, page, page_size: DIRECTORY_PAGE_SIZE },
    { locale, revalidate: 300, query: { ...query, page, page_size: DIRECTORY_PAGE_SIZE } },
  );

  return (
    <DirectoryPage
      title={t('title')}
      description={t('description')}
      filters={[
        { type: 'search', name: 'q', label: t('search'), placeholder: t('searchPlaceholder') },
        { type: 'select', name: 'country', label: t('country'), options: countries },
      ]}
      total={data.total}
      totalLabel={(count) => t('count', { count })}
      emptyTitle={t('empty')}
      pathname="/universities"
      searchParams={query}
      page={page}
      pageSize={DIRECTORY_PAGE_SIZE}
      locale={locale}
    >
      {data.items.map((u) => (
        <UniversityCard key={u.id} u={u} locale={locale} />
      ))}
    </DirectoryPage>
  );
}
