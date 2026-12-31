import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { countryName, ExternalLink, FieldTags, PositionCard, SourceNote, universityLabel } from '@/components/academic/cards';
import { ProfessorEmail } from '@/components/academic/ProfessorEmail';
import { SaveButton } from '@/components/academic/SaveButton';
import { Badge, DefinitionList } from '@/components/ui/display';
import { Link } from '@/i18n/navigation';
import { serverFetchOrNotFound, serverFetchSafe } from '@/lib/api/server';
import type { Locale, Paginated, Position, Professor } from '@/lib/api/types';
import { excerpt, pageMetadata } from '@/lib/seo';

type Params = { params: Promise<{ locale: string; slug: string }> };

const load = (slug: string, locale: Locale) =>
  serverFetchOrNotFound<Professor>(`/professors/${encodeURIComponent(slug)}`, { locale, revalidate: 300 });

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { locale: raw, slug } = await params;
  const locale = raw as Locale;
  const p = await load(slug, locale);
  return pageMetadata({
    locale,
    path: `/professors/${p.slug}`,
    title: `${p.full_name} — ${p.university.name}`,
    description: (locale === 'fa' ? excerpt(p.note_fa) : undefined) ?? excerpt(p.bio),
  });
}

export default async function ProfessorPage({ params }: Params) {
  const { locale: raw, slug } = await params;
  const locale = raw as Locale;
  setRequestLocale(locale);
  const [p, t, e] = await Promise.all([
    load(slug, locale),
    getTranslations({ locale, namespace: 'academic' }),
    getTranslations({ locale, namespace: 'enums' }),
  ]);
  const positions = await serverFetchSafe<Paginated<Position> | null>('/positions', null, {
    locale,
    query: { professor: p.slug, open_only: true, page_size: 50 },
  });
  const ownPositions = positions?.items ?? [];

  return (
    <div className="container-page max-w-5xl py-12">
      <nav aria-label={t('breadcrumb')} className="mb-6 text-sm text-slate-500">
        <Link href="/professors" className="hover:text-navy-800">
          {t('professors.title')}
        </Link>
      </nav>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-navy-900" dir="ltr" style={{ textAlign: 'start' }}>
            {p.full_name}
          </h1>
          <p className="mt-1 text-slate-600">
            {e(`academicTitle.${p.title}`)} ·{' '}
            <Link href={`/universities/${p.university.slug}`} className="text-navy-700 hover:underline">
              {universityLabel(p.university, locale)}
            </Link>
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Badge tone={p.accepting_students === 'yes' ? 'success' : p.accepting_students === 'no' ? 'danger' : 'neutral'}>
              {t('acceptingLabel')}: {e(`acceptingStudents.${p.accepting_students}`)}
            </Badge>
          </div>
        </div>
        <SaveButton type="professor" id={p.id} />
      </header>

      <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6">
        <DefinitionList
          items={[
            { label: t('university'), value: <bdi>{p.university.name}</bdi> },
            { label: t('department'), value: p.department ? <bdi>{p.department.name}</bdi> : null },
            { label: t('country'), value: countryName(p.university.country, locale) },
            { label: t('city'), value: p.university.city },
            { label: t('email'), value: <ProfessorEmail slug={p.slug} emailHidden={p.email_hidden} /> },
          ]}
        />
        <div className="mt-5 flex flex-wrap gap-4">
          <ExternalLink href={p.profile_url}>{t('officialProfile')}</ExternalLink>
          <ExternalLink href={p.lab_url}>{t('labWebsite')}</ExternalLink>
          <ExternalLink href={p.scholar_url}>Google Scholar</ExternalLink>
          <ExternalLink href={p.personal_website_url}>{t('personalWebsite')}</ExternalLink>
        </div>
      </section>

      {p.research_fields.length > 0 && (
        <section className="mt-8">
          <h2 className="text-lg font-semibold text-navy-900">{t('researchAreas')}</h2>
          <div className="mt-3">
            <FieldTags fields={p.research_fields} locale={locale} max={20} />
          </div>
        </section>
      )}

      {locale === 'fa' && p.note_fa && (
        <section className="mt-8 rounded-xl border border-gold-200 bg-gold-50 p-5">
          <h2 className="font-semibold text-gold-900">{t('consultantNote')}</h2>
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-800">{p.note_fa}</p>
        </section>
      )}

      {p.bio && (
        <section className="mt-8">
          <h2 className="text-lg font-semibold text-navy-900">{t('bio')}</h2>
          <p className="mt-3 whitespace-pre-line leading-relaxed text-slate-700" dir="ltr" lang="en" style={{ textAlign: 'start' }}>
            {p.bio}
          </p>
        </section>
      )}

      {ownPositions.length > 0 && (
        <section className="mt-10">
          <h2 className="text-lg font-semibold text-navy-900">{t('openPositions')}</h2>
          <div className="mt-4 grid gap-5 sm:grid-cols-2">
            {ownPositions.map((pos) => (
              <PositionCard key={pos.id} p={pos} locale={locale} />
            ))}
          </div>
        </section>
      )}

      <section className="mt-10 rounded-xl bg-navy-50 p-5 text-sm text-navy-900">
        <p className="font-semibold">{t('contactTipTitle')}</p>
        <p className="mt-1 leading-relaxed">{t('contactTip')}</p>
        <Link href="/services" className="mt-2 inline-block font-medium text-navy-700 hover:underline">
          {t('contactTipCta')}
        </Link>
      </section>

      <SourceNote sourceUrl={p.source_url} lastVerified={p.last_verified_at} locale={locale} />
    </div>
  );
}
