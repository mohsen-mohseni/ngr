import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PositionCard } from '@/components/academic/cards';
import { DIRECTORY_PAGE_SIZE, DirectoryPage, pageFrom } from '@/components/academic/DirectoryPage';
import { countryOptions, enumOptions, fieldOptions } from '@/components/academic/options';
import { serverFetchSafe } from '@/lib/api/server';
import { FUNDING_STATUSES, FUNDING_TYPES, type Locale, type Paginated, type Position } from '@/lib/api/types';
import { pageMetadata } from '@/lib/seo';

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: 'academic.positions' });
  return pageMetadata({ locale, path: '/positions', title: t('title'), description: t('description') });
}

export default async function PositionsPage({ params, searchParams }: Props) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const sp = await searchParams;
  const page = pageFrom(sp);
  const [t, e, countries, fields] = await Promise.all([
    getTranslations({ locale, namespace: 'academic.positions' }),
    getTranslations({ locale, namespace: 'enums' }),
    countryOptions(locale),
    fieldOptions(locale),
  ]);
  const query = {
    q: sp.q,
    country: sp.country,
    university: sp.university,
    field: sp.field,
    funding_status: sp.funding_status,
    funding_type: sp.funding_type,
    open_only: sp.open_only,
    sort: sp.sort,
  };
  const data = await serverFetchSafe<Paginated<Position>>(
    '/positions',
    { items: [], total: 0, page, page_size: DIRECTORY_PAGE_SIZE },
    { locale, revalidate: 120, query: { ...query, page, page_size: DIRECTORY_PAGE_SIZE } },
  );

  return (
    <DirectoryPage
      title={t('title')}
      description={t('description')}
      filters={[
        { type: 'search', name: 'q', label: t('search'), placeholder: t('searchPlaceholder') },
        { type: 'select', name: 'country', label: t('country'), options: countries },
        { type: 'select', name: 'field', label: t('field'), options: fields },
        {
          type: 'select',
          name: 'funding_status',
          label: t('fundingStatus'),
          options: enumOptions(FUNDING_STATUSES, (v) => e(`fundingStatus.${v}`)),
        },
        {
          type: 'select',
          name: 'funding_type',
          label: t('fundingType'),
          options: enumOptions(FUNDING_TYPES, (v) => e(`fundingType.${v}`)),
        },
        {
          type: 'select',
          name: 'sort',
          label: t('sort'),
          allLabel: t('sortDeadline'),
          options: [{ value: 'newest', label: t('sortNewest') }],
        },
        { type: 'checkbox', name: 'open_only', label: t('includeClosed'), on: 'false' },
      ]}
      total={data.total}
      totalLabel={(count) => t('count', { count })}
      emptyTitle={t('empty')}
      emptyText={t('emptyText')}
      pathname="/positions"
      searchParams={query}
      page={page}
      pageSize={DIRECTORY_PAGE_SIZE}
      locale={locale}
    >
      {data.items.map((p) => (
        <PositionCard key={p.id} p={p} locale={locale} />
      ))}
    </DirectoryPage>
  );
}
