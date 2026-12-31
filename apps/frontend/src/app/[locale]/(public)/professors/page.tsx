import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ProfessorCard } from '@/components/academic/cards';
import { DIRECTORY_PAGE_SIZE, DirectoryPage, pageFrom } from '@/components/academic/DirectoryPage';
import { countryOptions, enumOptions, fieldOptions } from '@/components/academic/options';
import { serverFetchSafe } from '@/lib/api/server';
import { ACCEPTING_STUDENTS, type Locale, type Paginated, type Professor } from '@/lib/api/types';
import { pageMetadata } from '@/lib/seo';

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: 'academic.professors' });
  return pageMetadata({ locale, path: '/professors', title: t('title'), description: t('description') });
}

export default async function ProfessorsPage({ params, searchParams }: Props) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const sp = await searchParams;
  const page = pageFrom(sp);
  const [t, e, countries, fields] = await Promise.all([
    getTranslations({ locale, namespace: 'academic.professors' }),
    getTranslations({ locale, namespace: 'enums.acceptingStudents' }),
    countryOptions(locale),
    fieldOptions(locale),
  ]);
  const query = { q: sp.q, country: sp.country, university: sp.university, field: sp.field, accepting: sp.accepting };
  const data = await serverFetchSafe<Paginated<Professor>>(
    '/professors',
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
        { type: 'select', name: 'accepting', label: t('accepting'), options: enumOptions(ACCEPTING_STUDENTS, (v) => e(v)) },
      ]}
      total={data.total}
      totalLabel={(count) => t('count', { count })}
      emptyTitle={t('empty')}
      pathname="/professors"
      searchParams={query}
      page={page}
      pageSize={DIRECTORY_PAGE_SIZE}
      locale={locale}
    >
      {data.items.map((p) => (
        <ProfessorCard key={p.id} p={p} locale={locale} />
      ))}
    </DirectoryPage>
  );
}
