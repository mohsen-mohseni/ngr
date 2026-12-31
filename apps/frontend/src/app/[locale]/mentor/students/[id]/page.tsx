'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { Badge, Card, CardBody, CardHeader, DefinitionList, EmptyState, PageHeader } from '@/components/ui/display';
import { QueryState } from '@/components/ui/QueryState';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Link } from '@/i18n/navigation';
import { documentDownloadUrl } from '@/lib/api/client';
import { mentorApi } from '@/lib/api/endpoints';
import { formatDate, formatNumber } from '@/lib/format';
import { useAppLocale, useCountries, useIdParam } from '@/lib/hooks';

export default function MentorStudentPage() {
  const t = useTranslations('mentor.student');
  const p = useTranslations('profile');
  const e = useTranslations('enums');
  const locale = useAppLocale();
  const id = useIdParam();
  const countries = useCountries();
  const query = useQuery({ queryKey: ['mentor', 'student', id], queryFn: () => mentorApi.student(id), enabled: Number.isFinite(id) });
  const countryName = (code: string | null) => {
    if (!code) return null;
    const c = countries.data?.find((x) => x.code === code);
    return c ? (locale === 'fa' ? c.name_fa : c.name_en) : code;
  };

  return (
    <QueryState query={query}>
      {(d) => (
        <div className="space-y-6">
          <Link href="/mentor/students" className="text-sm text-slate-500 hover:text-navy-800">
            ← {t('back')}
          </Link>
          <PageHeader
            title={d.user.full_name}
            description={<span dir="ltr">{d.user.email}</span>}
            actions={
              <Badge tone={d.profile.is_complete ? 'success' : 'warning'}>
                {d.profile.is_complete ? p('complete') : p('incomplete')}
              </Badge>
            }
          />
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader title={t('goals')} />
              <CardBody>
                <DefinitionList
                  items={[
                    { label: p('countryOfResidence'), value: countryName(d.profile.country_of_residence) },
                    { label: p('targetDegree'), value: d.profile.target_degree ? e(`degreeLevel.${d.profile.target_degree}`) : null },
                    { label: p('targetCountries'), value: d.profile.target_countries.map(countryName).join('، ') },
                    { label: p('targetIntake'), value: d.profile.target_intake },
                    { label: t('phone'), value: d.user.phone ? <span dir="ltr">{d.user.phone}</span> : null },
                    {
                      label: p('cvTitle'),
                      value: d.profile.cv_document_id ? (
                        <a href={documentDownloadUrl(d.profile.cv_document_id)} target="_blank" rel="noopener noreferrer" className="text-navy-700 hover:underline">
                          {t('downloadCv')}
                        </a>
                      ) : null,
                    },
                  ]}
                />
                {d.profile.research_interests && (
                  <div className="mt-4">
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{p('researchInterests')}</p>
                    <p className="mt-1 whitespace-pre-line text-sm text-slate-800" dir="auto">
                      {d.profile.research_interests}
                    </p>
                  </div>
                )}
                {d.profile.career_goals && (
                  <div className="mt-4">
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{p('careerGoals')}</p>
                    <p className="mt-1 whitespace-pre-line text-sm text-slate-800" dir="auto">
                      {d.profile.career_goals}
                    </p>
                  </div>
                )}
              </CardBody>
            </Card>
            <div className="space-y-6">
              <Card>
                <CardHeader title={p('tabEducation')} />
                <CardBody>
                  {d.educations.length === 0 ? (
                    <p className="text-sm text-slate-500">{t('none')}</p>
                  ) : (
                    <ul className="space-y-3 text-sm">
                      {d.educations.map((ed) => (
                        <li key={ed.id}>
                          <p className="font-medium text-slate-900">
                            {e(`degreeLevel.${ed.degree_level}`)} · <bdi>{ed.field_of_study}</bdi>
                          </p>
                          <p className="text-slate-600">
                            <bdi>{ed.institution}</bdi>
                            {ed.gpa && <> · GPA <bdi>{ed.gpa}{ed.gpa_scale ? `/${ed.gpa_scale}` : ''}</bdi></>}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardBody>
              </Card>
              <Card>
                <CardHeader title={p('tabTests')} />
                <CardBody>
                  {d.test_scores.length === 0 ? (
                    <p className="text-sm text-slate-500">{t('none')}</p>
                  ) : (
                    <ul className="flex flex-wrap gap-2">
                      {d.test_scores.map((s) => (
                        <li key={s.id}>
                          <Badge tone={s.is_planned ? 'info' : 'neutral'}>
                            {e(`languageTest.${s.test}`)} <span dir="ltr" className="ms-1">{s.overall}</span>
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardBody>
              </Card>
            </div>
          </div>
          <Card>
            <CardHeader title={t('applications')} />
            <CardBody>
              {d.applications.length === 0 ? (
                <EmptyState title={t('noApplications')} />
              ) : (
                <ul className="divide-y divide-slate-100">
                  {d.applications.map((a) => (
                    <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                      <div>
                        <p className="font-medium text-slate-900">{a.title}</p>
                        <p className="text-slate-500">
                          <bdi>{a.university_name}</bdi>
                          {a.deadline && ` · ${formatDate(a.deadline, locale)}`}
                          {a.checklist_total > 0 &&
                            ` · ${formatNumber(a.checklist_done, locale)}/${formatNumber(a.checklist_total, locale)}`}
                        </p>
                      </div>
                      <StatusBadge ns="applicationStatus" value={a.status} />
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        </div>
      )}
    </QueryState>
  );
}
