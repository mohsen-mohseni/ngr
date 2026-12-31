'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { profileApi } from '@/lib/api/endpoints';
import { LANGUAGE_TESTS, type LanguageTest, type TestScore, type TestScoreInput } from '@/lib/api/types';
import { formatDate } from '@/lib/format';
import { useAppLocale } from '@/lib/hooks';
import { useApiError } from '@/lib/useApiError';
import { Button } from '../../ui/Button';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { Badge, EmptyState } from '../../ui/display';
import { DateInput } from '../../ui/DateInput';
import { Field } from '../../ui/Field';
import { Checkbox, Input, Select } from '../../ui/inputs';
import { Modal } from '../../ui/Modal';
import { QueryState } from '../../ui/QueryState';

const KEY = ['test-scores'];

/** Sub-score keys suggested per test; stored as a free-form map. */
const SUB_SCORES: Partial<Record<LanguageTest, string[]>> = {
  ielts: ['listening', 'reading', 'writing', 'speaking'],
  toefl: ['listening', 'reading', 'writing', 'speaking'],
  pte: ['listening', 'reading', 'writing', 'speaking'],
  gre: ['verbal', 'quant', 'writing'],
  gmat: ['verbal', 'quant', 'writing'],
};

export function TestScoreSection() {
  const t = useTranslations('profile.tests');
  const e = useTranslations('enums.languageTest');
  const locale = useAppLocale();
  const qc = useQueryClient();
  const { toastError } = useApiError();
  const query = useQuery({ queryKey: KEY, queryFn: profileApi.testScores });
  const [editing, setEditing] = useState<TestScore | 'new' | null>(null);
  const [deleting, setDeleting] = useState<TestScore | null>(null);
  const remove = useMutation({
    mutationFn: (id: number) => profileApi.deleteTestScore(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
    onError: toastError,
  });

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setEditing('new')}>{t('add')}</Button>
      </div>
      <QueryState query={query}>
        {(items) =>
          items.length === 0 ? (
            <EmptyState title={t('empty')} description={t('emptyText')} />
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {items.map((s) => (
                <li key={s.id} className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-navy-900">
                      {e(s.test)} <span dir="ltr">{s.overall}</span>
                    </p>
                    {s.is_planned && <Badge tone="info">{t('planned')}</Badge>}
                  </div>
                  {s.sub_scores && Object.keys(s.sub_scores).length > 0 && (
                    <p className="mt-1 text-xs text-slate-500" dir="ltr">
                      {Object.entries(s.sub_scores)
                        .map(([k, v]) => `${k[0]?.toUpperCase()}${k.slice(1)} ${v}`)
                        .join(' · ')}
                    </p>
                  )}
                  {s.test_date && <p className="mt-1 text-xs text-slate-500">{formatDate(s.test_date, locale)}</p>}
                  <div className="mt-3 flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => setEditing(s)}>
                      {t('edit')}
                    </Button>
                    <Button variant="ghost" size="sm" className="text-red-700" onClick={() => setDeleting(s)}>
                      {t('delete')}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )
        }
      </QueryState>
      {editing && <TestScoreDialog score={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      <ConfirmDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title={t('deleteTitle')}
        tone="danger"
        onConfirm={() => {
          if (deleting) remove.mutate(deleting.id);
          setDeleting(null);
        }}
      />
    </div>
  );
}

type Values = {
  test: LanguageTest;
  overall: string;
  sub_scores: Record<string, string>;
  test_date: string | null;
  is_planned: boolean;
};

function TestScoreDialog({ score, onClose }: { score: TestScore | null; onClose: () => void }) {
  const t = useTranslations('profile.tests');
  const e = useTranslations('enums.languageTest');
  const common = useTranslations('common');
  const qc = useQueryClient();
  const { toastError } = useApiError();
  const { register, handleSubmit, control, watch, formState } = useForm<Values>({
    defaultValues: {
      test: score?.test ?? 'ielts',
      overall: score?.overall ?? '',
      sub_scores: score?.sub_scores ?? {},
      test_date: score?.test_date ?? null,
      is_planned: score?.is_planned ?? false,
    },
  });
  const test = watch('test');
  const planned = watch('is_planned');
  const subKeys = SUB_SCORES[test] ?? [];

  const save = useMutation({
    mutationFn: (body: TestScoreInput) => (score ? profileApi.updateTestScore(score.id, body) : profileApi.createTestScore(body)),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: KEY });
      onClose();
    },
    onError: toastError,
  });

  return (
    <Modal
      open
      onClose={onClose}
      title={score ? t('editTitle') : t('addTitle')}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {common('cancel')}
          </Button>
          <Button type="submit" form="test-form" loading={save.isPending}>
            {common('save')}
          </Button>
        </>
      }
    >
      <form
        id="test-form"
        noValidate
        className="space-y-4"
        onSubmit={handleSubmit((v) => {
          const subs = Object.fromEntries(
            Object.entries(v.sub_scores).filter(([k, val]) => subKeys.includes(k) && val.trim() !== ''),
          );
          save.mutate({
            test: v.test,
            overall: v.overall.trim(),
            sub_scores: Object.keys(subs).length ? subs : null,
            test_date: v.test_date,
            is_planned: v.is_planned,
          });
        })}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('test')}>
            <Select {...register('test')}>
              {LANGUAGE_TESTS.map((x) => (
                <option key={x} value={x}>
                  {e(x)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={planned ? t('targetScore') : t('overall')} error={formState.errors.overall?.message} required>
            <Input dir="ltr" {...register('overall', { required: 'required' })} />
          </Field>
        </div>
        <Checkbox id="test-planned" label={t('isPlanned')} {...register('is_planned')} />
        {!planned && subKeys.length > 0 && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {subKeys.map((k) => (
              <Field key={k} label={t(`sub.${k}`)}>
                <Input dir="ltr" {...register(`sub_scores.${k}`)} />
              </Field>
            ))}
          </div>
        )}
        <Field label={planned ? t('plannedDate') : t('testDate')}>
          <Controller
            control={control}
            name="test_date"
            render={({ field }) => <DateInput value={field.value} onChange={field.onChange} />}
          />
        </Field>
      </form>
    </Modal>
  );
}
