import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import {
  countryName,
  ExternalLink,
  PositionCard,
  ProfessorCard,
  ProgramCard,
  SourceNote,
  universityLabel,
} from '@/components/academic/cards';
import { Link } from '@/i18n/navigation';
import { serverFetchOrNotFound, serverFetchSafe } from '@/lib/api/server';
import type { Locale, Paginated, Position, Professor, Program, University } from '@/lib/api/types';
import { formatNumber } from '@/lib/format';
import { excerpt, pageMetadata } from '@/lib/seo';

type Params = { params: Promise<{ locale: string; slug: string }> };

const load = (slug: string, locale: Locale) =>
  serverFetchOrNotFound<University>(`/universities/${encodeURIComponent(slug)}`, { locale, revalidate: 300 });

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { locale: raw, slug } = await params;
  const locale = raw as Locale;
  const u = await load(slug, locale);
  return pageMetadata({
    locale,
    path: `/universities/${u.slug}`,
    title: universityLabel(u, locale),
    description: (locale === 'fa' ? excerpt(u.note_fa) : undefined) ?? excerpt(u.description),
  });
}

export default async function UniversityPage({ params }: Params) {
  const { locale: raw, slug } = await params;
  const locale = raw as Locale;
  setRequestLocale(locale);
  const [u, t] = await Promise.all([load(slug, locale), getTranslations({ locale, namespace: 'academic' })]);
  const q = { university: u.slug, page_size: 6 };
  const [positions, programs, professors] = await Promise.all([
    serverFetchSafe<Paginated<Position> | null>('/positions', null, { locale, query: q }),
    serverFetchSafe<Paginated<Program> | null>('/programs', null, { locale, query: q }),
    serverFetchSafe<Paginated<Professor> | null>('/professors', null, { locale, query: q }),
  ]);

  const sections = [
    { key: 'positions', title: t('openPositions'), data: positions, href: `/positions?university=${u.slug}` },
    { key: 'programs', title: t('programs.title'), data: programs, href: `/programs?university=${u.slug}` },
    { key: 'professors', title: t('professors.title'), data: professors, href: `/professors?university=${u.slug}` },
  ] as const;

  return (
    <div className="container-page max-w-6xl py-12">
      <nav aria-label={t('breadcrumb')} className="mb-6 text-sm text-slate-500">
        <Link href="/universities" className="hover:text-navy-800">
          {t('universities.title')}
        </Link>
      </nav>
      <header className="flex flex-wrap items-center gap-4">
        {u.logo_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={u.logo_url} alt="" className="size-16 rounded-lg object-contain" />
        )}
        <div>
          <h1 className="text-3xl font-bold text-navy-900">{universityLabel(u, locale)}</h1>
          {locale === 'fa' && u.name_fa && (
            <p className="text-slate-500" dir="ltr" style={{ textAlign: 'start' }}>
              {u.name}
            </p>
          )}
          <p className="mt-1 text-slate-600">
            {countryName(u.country, locale)}
            {u.city && <> · <bdi>{u.city}</bdi></>}
            {u.ranking_note && <> · <bdi>{u.ranking_note}</bdi></>}
          </p>
        </div>
      </header>
      <div className="mt-4">
        <ExternalLink href={u.website_url}>{t('website')}</ExternalLink>
      </div>

      {locale === 'fa' && u.note_fa && (
        <section className="mt-8 rounded-xl border border-gold-200 bg-gold-50 p-5">
          <h2 className="font-semibold text-gold-900">{t('consultantNote')}</h2>
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-800">{u.note_fa}</p>
        </section>
      )}
      {u.description && (
        <p className="mt-8 whitespace-pre-line leading-relaxed text-slate-700" dir="auto">
          {u.description}
        </p>
      )}

      {u.departments && u.departments.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-bold text-navy-900">{t('departments')}</h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {u.departments.map((d) => (
              <li key={d.id} className="rounded-full border border-slate-200 bg-white px-3 py-1 text-sm text-slate-700">
                {d.website_url ? (
                  <a href={d.website_url} target="_blank" rel="noopener noreferrer" className="hover:text-navy-700" dir="auto">
                    {d.name}
                  </a>
                ) : (
                  <bdi>{d.name}</bdi>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {sections.map((s) =>
        s.data && s.data.items.length > 0 ? (
          <section key={s.key} className="mt-12">
            <div className="flex items-end justify-between gap-4">
              <h2 className="text-xl font-bold text-navy-900">
                {s.title} <span className="text-base font-normal text-slate-500">({formatNumber(s.data.total, locale)})</span>
              </h2>
              {s.data.total > s.data.items.length && (
                <Link href={s.href} className="text-sm font-semibold text-navy-700 hover:underline">
                  {t('viewAll')}
                </Link>
              )}
            </div>
            <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {s.key === 'positions' &&
                (s.data.items as Position[]).map((p) => <PositionCard key={p.id} p={p} locale={locale} />)}
              {s.key === 'programs' &&
                (s.data.items as Program[]).map((p) => <ProgramCard key={p.id} p={p} locale={locale} />)}
              {s.key === 'professors' &&
                (s.data.items as Professor[]).map((p) => <ProfessorCard key={p.id} p={p} locale={locale} />)}
            </div>
          </section>
        ) : null,
      )}

      <SourceNote sourceUrl={u.source_url} lastVerified={u.last_verified_at} locale={locale} />
    </div>
  );
}
