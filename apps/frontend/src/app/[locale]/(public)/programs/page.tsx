import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ProgramCard } from '@/components/academic/cards';
import { DIRECTORY_PAGE_SIZE, DirectoryPage, pageFrom } from '@/components/academic/DirectoryPage';
import { countryOptions, fieldOptions } from '@/components/academic/options';
import { serverFetchSafe } from '@/lib/api/server';
import type { Locale, Paginated, Program } from '@/lib/api/types';
import { formatNumber } from '@/lib/format';
import { pageMetadata } from '@/lib/seo';

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: 'academic.programs' });
  return pageMetadata({ locale, path: '/programs', title: t('title'), description: t('description') });
}

export default async function ProgramsPage({ params, searchParams }: Props) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const sp = await searchParams;
  const page = pageFrom(sp);
  const [t, e, countries, fields] = await Promise.all([
    getTranslations({ locale, namespace: 'academic.programs' }),
    getTranslations({ locale, namespace: 'enums.degreeLevel' }),
    countryOptions(locale),
    fieldOptions(locale),
  ]);
  const query = {
    q: sp.q,
    country: sp.country,
    university: sp.university,
    field: sp.field,
    degree_level: sp.degree_level,
    scholarship: sp.scholarship,
    max_ielts: sp.max_ielts,
    sort: sp.sort,
  };
  const data = await serverFetchSafe<Paginated<Program>>(
    '/programs',
    { items: [], total: 0, page, page_size: DIRECTORY_PAGE_SIZE },
    { locale, revalidate: 120, query: { ...query, page, page_size: DIRECTORY_PAGE_SIZE } },
  );
  const ielts = ['5.5', '6', '6.5', '7', '7.5'];

  return (
    <DirectoryPage
      title={t('title')}
      description={t('description')}
      filters={[
        { type: 'search', name: 'q', label: t('search'), placeholder: t('searchPlaceholder') },
        {
          type: 'select',
          name: 'degree_level',
          label: t('degree'),
          options: [
            { value: 'master', label: e('master') },
            { value: 'phd', label: e('phd') },
          ],
        },
        { type: 'select', name: 'country', label: t('country'), options: countries },
        { type: 'select', name: 'field', label: t('field'), options: fields },
        {
          type: 'select',
          name: 'max_ielts',
          label: t('maxIelts'),
          options: ielts.map((v) => ({ value: v, label: formatNumber(Number(v), locale, 1) })),
        },
        {
          type: 'select',
          name: 'sort',
          label: t('sort'),
          allLabel: t('sortDeadline'),
          options: [{ value: 'name', label: t('sortName') }],
        },
        { type: 'checkbox', name: 'scholarship', label: t('scholarshipOnly') },
      ]}
      total={data.total}
      totalLabel={(count) => t('count', { count })}
      emptyTitle={t('empty')}
      pathname="/programs"
      searchParams={query}
      page={page}
      pageSize={DIRECTORY_PAGE_SIZE}
      locale={locale}
    >
      {data.items.map((p) => (
        <ProgramCard key={p.id} p={p} locale={locale} />
      ))}
    </DirectoryPage>
  );
}
