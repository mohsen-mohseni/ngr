import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { countryName, DeadlineBadge, ExternalLink, FieldTags, SourceNote, universityLabel } from '@/components/academic/cards';
import { SaveButton } from '@/components/academic/SaveButton';
import { buttonClasses } from '@/components/ui/Button';
import { Badge, DefinitionList } from '@/components/ui/display';
import { Link } from '@/i18n/navigation';
import { serverFetchOrNotFound } from '@/lib/api/server';
import type { Locale, Program } from '@/lib/api/types';
import { formatDate, formatNumber } from '@/lib/format';
import { excerpt, pageMetadata } from '@/lib/seo';

type Params = { params: Promise<{ locale: string; slug: string }> };

const load = (slug: string, locale: Locale) =>
  serverFetchOrNotFound<Program>(`/programs/${encodeURIComponent(slug)}`, { locale, revalidate: 300 });

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { locale: raw, slug } = await params;
  const locale = raw as Locale;
  const p = await load(slug, locale);
  return pageMetadata({
    locale,
    path: `/programs/${p.slug}`,
    title: `${p.name} — ${p.university.name}`,
    description: (locale === 'fa' ? excerpt(p.note_fa) : undefined) ?? excerpt(p.description),
  });
}

export default async function ProgramPage({ params }: Params) {
  const { locale: raw, slug } = await params;
  const locale = raw as Locale;
  setRequestLocale(locale);
  const [p, t, e] = await Promise.all([
    load(slug, locale),
    getTranslations({ locale, namespace: 'academic' }),
    getTranslations({ locale, namespace: 'enums' }),
  ]);
  const yesNo = (v: boolean | null) => (v === null ? null : v ? t('yes') : t('no'));

  return (
    <div className="container-page max-w-5xl py-12">
      <nav aria-label={t('breadcrumb')} className="mb-6 text-sm text-slate-500">
        <Link href="/programs" className="hover:text-navy-800">
          {t('programs.title')}
        </Link>
      </nav>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap gap-2">
            <Badge tone="info">{e(`degreeLevel.${p.degree_level}`)}</Badge>
            {p.scholarship_available && <Badge tone="success">{t('scholarship')}</Badge>}
            {p.next_deadline && <DeadlineBadge deadline={p.next_deadline} locale={locale} />}
          </div>
          <h1 className="mt-3 text-2xl font-bold text-navy-900 md:text-3xl" dir="auto">
            {p.name}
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
          <SaveButton type="program" id={p.id} />
          {p.apply_url && (
            <a href={p.apply_url} target="_blank" rel="noopener noreferrer nofollow" className={buttonClasses('gold', 'sm')}>
              {t('applyOfficial')}
            </a>
          )}
        </div>
      </header>

      <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6">
        <DefinitionList
          items={[
            { label: t('department'), value: p.department ? <bdi>{p.department.name}</bdi> : null },
            { label: t('language'), value: p.language_of_instruction },
            {
              label: t('duration'),
              value: p.duration_months ? t('durationMonths', { count: formatNumber(p.duration_months, locale) }) : null,
            },
            {
              label: t('tuition'),
              value:
                p.tuition_note ??
                (p.tuition_amount !== null ? `${formatNumber(p.tuition_amount, locale)} ${p.tuition_currency ?? ''}` : null),
            },
            { label: t('intake'), value: p.intake_note ? <bdi>{p.intake_note}</bdi> : null },
            { label: t('nextDeadline'), value: p.next_deadline ? formatDate(p.next_deadline, locale) : null },
            { label: t('minGpa'), value: p.min_gpa_note ? <bdi>{p.min_gpa_note}</bdi> : null },
            { label: 'IELTS', value: p.ielts_min !== null ? formatNumber(Number(p.ielts_min), locale, 1) : null },
            { label: 'TOEFL', value: p.toefl_min !== null ? formatNumber(p.toefl_min, locale) : null },
            { label: 'GRE', value: yesNo(p.gre_required) },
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
        <ExternalLink href={p.apply_url}>{t('officialPage')}</ExternalLink>
      </div>

      <SourceNote sourceUrl={p.source_url} lastVerified={p.last_verified_at} locale={locale} />
    </div>
  );
}
