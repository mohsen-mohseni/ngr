import type { ReactNode } from 'react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import type { Country, Locale, Position, Professor, Program, ResearchField, University, UniversityRef } from '@/lib/api/types';
import { daysUntil, formatDate, formatNumber } from '@/lib/format';
import { Badge } from '../ui/display';

export function countryName(c: Country, locale: Locale): string {
  return locale === 'fa' ? c.name_fa : c.name_en;
}

export function fieldName(f: ResearchField, locale: Locale): string {
  return locale === 'fa' ? f.name_fa : f.name_en;
}

/** University names stay in their original (English) form; the Persian name is shown when available in fa. */
export function universityLabel(u: UniversityRef | University, locale: Locale): string {
  return locale === 'fa' && u.name_fa ? u.name_fa : u.name;
}

export function FieldTags({ fields, locale, max = 4 }: { fields: ResearchField[]; locale: Locale; max?: number }) {
  if (fields.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-1.5">
      {fields.slice(0, max).map((f) => (
        <li key={f.id}>
          <Badge>{fieldName(f, locale)}</Badge>
        </li>
      ))}
      {fields.length > max && (
        <li>
          <Badge>+{formatNumber(fields.length - max, locale)}</Badge>
        </li>
      )}
    </ul>
  );
}

function CardShell({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="flex h-full flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-gold-300 hover:shadow-md"
    >
      {children}
    </Link>
  );
}

function Where({ u, locale }: { u: UniversityRef; locale: Locale }) {
  return (
    <p className="text-sm text-slate-600">
      <bdi>{universityLabel(u, locale)}</bdi>
      {' · '}
      {countryName(u.country, locale)}
      {u.city && <> · <bdi>{u.city}</bdi></>}
    </p>
  );
}

export async function DeadlineBadge({ deadline, open, locale }: { deadline: string | null; open?: boolean; locale: Locale }) {
  const t = await getTranslations({ locale, namespace: 'academic' });
  if (open === false) return <Badge tone="neutral">{t('closed')}</Badge>;
  if (!deadline) return <Badge tone="info">{t('rolling')}</Badge>;
  const days = daysUntil(deadline);
  const tone = days < 0 ? 'neutral' : days <= 14 ? 'danger' : days <= 45 ? 'warning' : 'success';
  return <Badge tone={tone}>{t('deadline', { date: formatDate(deadline, locale) })}</Badge>;
}

export async function ProfessorCard({ p, locale }: { p: Professor; locale: Locale }) {
  const t = await getTranslations({ locale, namespace: 'enums' });
  return (
    <CardShell href={`/professors/${p.slug}`}>
      <div>
        <h3 className="font-semibold text-navy-900" dir="ltr" style={{ textAlign: 'start' }}>
          {p.full_name}
        </h3>
        <p className="text-xs text-slate-500">{t(`academicTitle.${p.title}`)}</p>
      </div>
      <Where u={p.university} locale={locale} />
      <FieldTags fields={p.research_fields} locale={locale} />
      {p.accepting_students === 'yes' && (
        <span className="mt-auto">
          <Badge tone="success">{t('acceptingStudents.yes')}</Badge>
        </span>
      )}
    </CardShell>
  );
}

export async function PositionCard({ p, locale }: { p: Position; locale: Locale }) {
  const t = await getTranslations({ locale, namespace: 'enums' });
  return (
    <CardShell href={`/positions/${p.slug}`}>
      <div className="flex flex-wrap gap-1.5">
        <Badge tone={p.funding_status === 'fully_funded' ? 'success' : p.funding_status === 'partially_funded' ? 'gold' : 'neutral'}>
          {t(`fundingStatus.${p.funding_status}`)}
        </Badge>
        <DeadlineBadge deadline={p.deadline} open={p.is_open} locale={locale} />
      </div>
      <h3 className="font-semibold text-navy-900" dir="auto">
        {p.title}
      </h3>
      <Where u={p.university} locale={locale} />
      {p.professor && (
        <p className="text-xs text-slate-500" dir="ltr" style={{ textAlign: 'start' }}>
          {p.professor.full_name}
        </p>
      )}
      <div className="mt-auto">
        <FieldTags fields={p.research_fields} locale={locale} max={3} />
      </div>
    </CardShell>
  );
}

export async function ProgramCard({ p, locale }: { p: Program; locale: Locale }) {
  const t = await getTranslations({ locale, namespace: 'enums' });
  const a = await getTranslations({ locale, namespace: 'academic' });
  return (
    <CardShell href={`/programs/${p.slug}`}>
      <div className="flex flex-wrap gap-1.5">
        <Badge tone="info">{t(`degreeLevel.${p.degree_level}`)}</Badge>
        {p.scholarship_available && <Badge tone="success">{a('scholarship')}</Badge>}
        {p.next_deadline && <DeadlineBadge deadline={p.next_deadline} locale={locale} />}
      </div>
      <h3 className="font-semibold text-navy-900" dir="auto">
        {p.name}
      </h3>
      <Where u={p.university} locale={locale} />
      <ul className="mt-auto flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
        {p.language_of_instruction && <li>{a('language')}: {p.language_of_instruction}</li>}
        {p.duration_months && <li>{a('durationMonths', { count: formatNumber(p.duration_months, locale) })}</li>}
        {p.ielts_min !== null && <li>IELTS {formatNumber(Number(p.ielts_min), locale)}</li>}
      </ul>
    </CardShell>
  );
}

export async function UniversityCard({ u, locale }: { u: University; locale: Locale }) {
  const t = await getTranslations({ locale, namespace: 'academic' });
  return (
    <CardShell href={`/universities/${u.slug}`}>
      <div className="flex items-center gap-3">
        {u.logo_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={u.logo_url} alt="" className="size-10 rounded object-contain" loading="lazy" />
        ) : (
          <span className="flex size-10 items-center justify-center rounded bg-navy-50 font-bold text-navy-700" aria-hidden>
            {u.name.slice(0, 1)}
          </span>
        )}
        <div className="min-w-0">
          <h3 className="truncate font-semibold text-navy-900">{universityLabel(u, locale)}</h3>
          <p className="text-sm text-slate-600">
            {countryName(u.country, locale)}
            {u.city && <> · <bdi>{u.city}</bdi></>}
          </p>
        </div>
      </div>
      <ul className="mt-auto flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
        <li>{t('professorCount', { count: formatNumber(u.professor_count, locale) })}</li>
        <li>{t('openPositionCount', { count: formatNumber(u.open_position_count, locale) })}</li>
        <li>{t('programCount', { count: formatNumber(u.program_count, locale) })}</li>
      </ul>
    </CardShell>
  );
}

/** Provenance footer shown on every directory detail page. */
export async function SourceNote({
  sourceUrl,
  lastVerified,
  locale,
}: {
  sourceUrl: string | null;
  lastVerified: string | null;
  locale: Locale;
}) {
  const t = await getTranslations({ locale, namespace: 'academic' });
  return (
    <p className="mt-8 border-t border-slate-200 pt-4 text-xs text-slate-500">
      {lastVerified ? t('lastVerified', { date: formatDate(lastVerified, locale) }) : t('notVerified')}
      {sourceUrl && (
        <>
          {' · '}
          <a href={sourceUrl} target="_blank" rel="noopener noreferrer nofollow" className="text-navy-700 hover:underline">
            {t('source')}
          </a>
        </>
      )}
      {' · '}
      {t('reportIssue')}{' '}
      <Link href="/contact" className="text-navy-700 hover:underline">
        {t('contactUs')}
      </Link>
    </p>
  );
}

export function ExternalLink({ href, children }: { href: string | null; children: ReactNode }) {
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer nofollow"
      className="inline-flex items-center gap-1 text-sm font-medium text-navy-700 hover:underline"
    >
      {children}
      <span aria-hidden>↗</span>
    </a>
  );
}
