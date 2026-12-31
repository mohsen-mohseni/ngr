import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { countryName, DeadlineBadge, ExternalLink, FieldTags, SourceNote, universityLabel } from '@/components/academic/cards';
import { SaveButton } from '@/components/academic/SaveButton';
import { buttonClasses } from '@/components/ui/Button';
import { Badge, DefinitionList } from '@/components/ui/display';
import { Link } from '@/i18n/navigation';
import { serverFetchOrNotFound } from '@/lib/api/server';
import type { Locale, Position } from '@/lib/api/types';
import { formatDate } from '@/lib/format';
import { excerpt, pageMetadata } from '@/lib/seo';

type Params = { params: Promise<{ locale: string; slug: string }> };

const load = (slug: string, locale: Locale) =>
  serverFetchOrNotFound<Position>(`/positions/${encodeURIComponent(slug)}`, { locale, revalidate: 300 });

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { locale: raw, slug } = await params;
  const locale = raw as Locale;
  const p = await load(slug, locale);
  return pageMetadata({
    locale,
    path: `/positions/${p.slug}`,
    title: `${p.title} — ${p.university.name}`,
    description: (locale === 'fa' ? excerpt(p.note_fa) : undefined) ?? excerpt(p.description),
  });
}

export default async function PositionPage({ params }: Params) {
  const { locale: raw, slug } = await params;
  const locale = raw as Locale;
  setRequestLocale(locale);
  const [p, t, e] = await Promise.all([
    load(slug, locale),
    getTranslations({ locale, namespace: 'academic' }),
    getTranslations({ locale, namespace: 'enums' }),
  ]);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'JobPosting',
    title: p.title,
    description: p.description ?? p.title,
    datePosted: p.created_at,
    validThrough: p.deadline ?? undefined,
    hiringOrganization: { '@type': 'CollegeOrUniversity', name: p.university.name },
    jobLocation: {
      '@type': 'Place',
      address: { '@type': 'PostalAddress', addressLocality: p.university.city ?? undefined, addressCountry: p.university.country.code },
    },
  };

  return (
    <div className="container-page max-w-5xl py-12">
      <nav aria-label={t('breadcrumb')} className="mb-6 text-sm text-slate-500">
        <Link href="/positions" className="hover:text-navy-800">
          {t('positions.title')}
        </Link>
      </nav>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap gap-2">
            <Badge tone="info">{e(`degreeLevel.${p.degree_level}`)}</Badge>
            <Badge tone={p.funding_status === 'fully_funded' ? 'success' : 'neutral'}>
              {e(`fundingStatus.${p.funding_status}`)}
            </Badge>
            <DeadlineBadge deadline={p.deadline} open={p.is_open} locale={locale} />
          </div>
          <h1 className="mt-3 text-2xl font-bold leading-snug text-navy-900 md:text-3xl" dir="auto">
            {p.title}
          </h1>
          <p className="mt-2 text-slate-600">
            <Link href={`/universities/${p.university.slug}`} className="text-navy-700 hover:underline">
              {universityLabel(p.university, locale)}
            </Link>
            {' · '}
            {countryName(p.university.country, locale)}
          </p>
        </div>
        <div className="flex gap-2">
          <SaveButton type="position" id={p.id} />
          {p.apply_url && p.is_open && (
            <a href={p.apply_url} target="_blank" rel="noopener noreferrer nofollow" className={buttonClasses('gold', 'sm')}>
              {t('applyOfficial')}
            </a>
          )}
        </div>
      </header>

      <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6">
        <DefinitionList
          items={[
            {
              label: t('supervisor'),
              value: p.professor ? (
                <Link href={`/professors/${p.professor.slug}`} className="text-navy-700 hover:underline" dir="ltr">
                  {p.professor.full_name}
                </Link>
              ) : null,
            },
            { label: t('department'), value: p.department ? <bdi>{p.department.name}</bdi> : null },
            { label: t('fundingType'), value: p.funding_type ? e(`fundingType.${p.funding_type}`) : null },
            { label: t('fundingNote'), value: p.funding_note ? <bdi>{p.funding_note}</bdi> : null },
            { label: t('startDate'), value: p.start_date ? formatDate(p.start_date, locale) : null },
            { label: t('deadlineLabel'), value: p.deadline ? formatDate(p.deadline, locale) : t('rolling') },
          ]}
        />
        <div className="mt-4">
          <FieldTags fields={p.research_fields} locale={locale} max={20} />
        </div>
      </section>

      {locale === 'fa' && p.note_fa && (
        <section className="mt-8 rounded-xl border border-gold-200 bg-gold-50 p-5">
          <h2 className="font-semibold text-gold-900">{t('consultantNote')}</h2>
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-800">{p.note_fa}</p>
        </section>
      )}

      {p.description && (
        <section className="mt-8">
          <h2 className="text-lg font-semibold text-navy-900">{t('descriptionTitle')}</h2>
          <p className="mt-3 whitespace-pre-line leading-relaxed text-slate-700" dir="auto">
            {p.description}
          </p>
        </section>
      )}
      {p.requirements && (
        <section className="mt-8">
          <h2 className="text-lg font-semibold text-navy-900">{t('requirements')}</h2>
          <p className="mt-3 whitespace-pre-line leading-relaxed text-slate-700" dir="auto">
            {p.requirements}
          </p>
        </section>
      )}

      <div className="mt-6">
        <ExternalLink href={p.apply_url}>{t('officialAnnouncement')}</ExternalLink>
      </div>

      <section className="mt-10 rounded-xl bg-navy-50 p-5 text-sm text-navy-900">
        <p className="font-semibold">{t('helpTitle')}</p>
        <p className="mt-1 leading-relaxed">{t('helpText')}</p>
        <Link href="/services" className="mt-2 inline-block font-medium text-navy-700 hover:underline">
          {t('contactTipCta')}
        </Link>
      </section>

      <SourceNote sourceUrl={p.source_url} lastVerified={p.last_verified_at} locale={locale} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
    </div>
  );
}
