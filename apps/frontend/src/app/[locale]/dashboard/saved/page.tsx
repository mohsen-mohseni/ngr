'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { savedKey } from '@/components/academic/SaveButton';
import { NewApplicationDialog } from '@/components/dashboard/applications/NewApplicationDialog';
import { Button, buttonClasses } from '@/components/ui/Button';
import { Badge, EmptyState, PageHeader } from '@/components/ui/display';
import { QueryState } from '@/components/ui/QueryState';
import { Tabs } from '@/components/ui/Tabs';
import { Link } from '@/i18n/navigation';
import { savedApi } from '@/lib/api/endpoints';
import type { DegreeLevel, ID, SavedItem, SavedType } from '@/lib/api/types';
import { formatDate } from '@/lib/format';
import { useAppLocale } from '@/lib/hooks';
import { useApiError } from '@/lib/useApiError';

type Link_ = { program_id?: ID; position_id?: ID; professor_id?: ID; title: string; degree_level: DegreeLevel };

export default function SavedPage() {
  const t = useTranslations('saved');
  const e = useTranslations('enums');
  const locale = useAppLocale();
  const qc = useQueryClient();
  const { toastError } = useApiError();
  const [type, setType] = useState<SavedType>('position');
  const [linking, setLinking] = useState<Link_ | null>(null);
  const query = useQuery({ queryKey: savedKey(type), queryFn: () => savedApi.list(type) });

  const remove = useMutation({
    mutationFn: (id: ID) => savedApi.remove(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['saved'] }),
    onError: toastError,
  });

  function describe(item: SavedItem) {
    if (item.position) {
      const p = item.position;
      return {
        href: `/positions/${p.slug}`,
        title: p.title,
        meta: `${p.university.name} · ${e(`fundingStatus.${p.funding_status}`)}`,
        deadline: p.deadline,
        link: { position_id: p.id, professor_id: p.professor?.id, title: p.title, degree_level: p.degree_level } satisfies Link_,
      };
    }
    if (item.program) {
      const p = item.program;
      return {
        href: `/programs/${p.slug}`,
        title: p.name,
        meta: `${p.university.name} · ${e(`degreeLevel.${p.degree_level}`)}`,
        deadline: p.next_deadline,
        link: { program_id: p.id, title: `${p.name} — ${p.university.name}`, degree_level: p.degree_level } satisfies Link_,
      };
    }
    const p = item.professor!;
    return {
      href: `/professors/${p.slug}`,
      title: p.full_name,
      meta: `${e(`academicTitle.${p.title}`)} · ${p.university.name}`,
      deadline: null,
      link: null,
    };
  }

  return (
    <div>
      <PageHeader title={t('title')} description={t('description')} />
      <Tabs
        value={type}
        onChange={(v) => setType(v as SavedType)}
        tabs={[
          { id: 'position', label: t('positions') },
          { id: 'program', label: t('programs') },
          { id: 'professor', label: t('professors') },
        ]}
      >
        <QueryState query={query}>
          {(items) =>
            items.length === 0 ? (
              <EmptyState
                title={t('empty')}
                action={
                  <Link href={`/${type}s`} className={buttonClasses('primary')}>
                    {t('browse')}
                  </Link>
                }
              />
            ) : (
              <ul className="space-y-3">
                {items.map((item) => {
                  const d = describe(item);
                  return (
                    <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
                      <div className="min-w-0">
                        <Link href={d.href} className="font-semibold text-navy-900 hover:underline" dir="auto">
                          {d.title}
                        </Link>
                        <p className="text-sm text-slate-600">
                          <bdi>{d.meta}</bdi>
                        </p>
                        {d.deadline && <Badge tone="warning">{t('deadline', { date: formatDate(d.deadline, locale) })}</Badge>}
                      </div>
                      <div className="flex gap-2">
                        {d.link && (
                          <Button variant="secondary" size="sm" onClick={() => setLinking(d.link)}>
                            {t('startApplication')}
                          </Button>
                        )}
                        <Button variant="ghost" size="sm" className="text-red-700" onClick={() => remove.mutate(item.id)}>
                          {t('remove')}
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )
          }
        </QueryState>
      </Tabs>
      {linking && <NewApplicationDialog link={linking} onClose={() => setLinking(null)} />}
    </div>
  );
}
