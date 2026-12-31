'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { applicationsApi } from '@/lib/api/endpoints';
import type { ApplicationDetail, ChecklistItem } from '@/lib/api/types';
import { formatDate, formatNumber } from '@/lib/format';
import { useAppLocale } from '@/lib/hooks';
import { useApiError } from '@/lib/useApiError';
import { Button } from '../../ui/Button';
import { DateInput } from '../../ui/DateInput';
import { Input } from '../../ui/inputs';

export function Checklist({ application }: { application: ApplicationDetail }) {
  const t = useTranslations('applications');
  const locale = useAppLocale();
  const qc = useQueryClient();
  const { toastError } = useApiError();
  const [label, setLabel] = useState('');
  const [due, setDue] = useState<string | null>(null);
  const key = ['application', application.id];
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: key });
    void qc.invalidateQueries({ queryKey: ['applications'] });
  };

  const add = useMutation({
    mutationFn: () => applicationsApi.addChecklist(application.id, { label: label.trim(), due_date: due }),
    onSuccess: () => {
      setLabel('');
      setDue(null);
      refresh();
    },
    onError: toastError,
  });

  const toggle = useMutation({
    mutationFn: (item: ChecklistItem) => applicationsApi.updateChecklist(application.id, item.id, { is_done: !item.is_done }),
    onMutate: async (item) => {
      await qc.cancelQueries({ queryKey: key });
      qc.setQueryData<ApplicationDetail>(key, (old) =>
        old ? { ...old, checklist: old.checklist.map((c) => (c.id === item.id ? { ...c, is_done: !c.is_done } : c)) } : old,
      );
    },
    onError: (error) => {
      toastError(error);
      refresh();
    },
    onSettled: refresh,
  });

  const remove = useMutation({
    mutationFn: (itemId: number) => applicationsApi.deleteChecklist(application.id, itemId),
    onSuccess: refresh,
    onError: toastError,
  });

  const items = [...application.checklist].sort((a, b) => a.sort_order - b.sort_order);
  const done = items.filter((i) => i.is_done).length;

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (label.trim()) add.mutate();
  }

  return (
    <div className="space-y-4">
      {items.length > 0 && (
        <>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={done}>
            <div className="h-full bg-emerald-500 transition-all" style={{ width: `${(done / items.length) * 100}%` }} />
          </div>
          <p className="text-xs text-slate-500">
            {t('checklistProgress', { done: formatNumber(done, locale), total: formatNumber(items.length, locale) })}
          </p>
        </>
      )}
      <ul className="space-y-1">
        {items.map((item) => (
          <li key={item.id} className="group flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-slate-50">
            <input
              type="checkbox"
              id={`check-${item.id}`}
              checked={item.is_done}
              onChange={() => toggle.mutate(item)}
              className="size-4 rounded border-slate-300"
            />
            <label htmlFor={`check-${item.id}`} className={`flex-1 text-sm ${item.is_done ? 'text-slate-400 line-through' : 'text-slate-800'}`}>
              {item.label}
              {item.due_date && <span className="ms-2 text-xs text-slate-500">({formatDate(item.due_date, locale)})</span>}
            </label>
            <button
              type="button"
              onClick={() => remove.mutate(item.id)}
              className="text-xs text-slate-400 opacity-0 hover:text-red-700 focus:opacity-100 group-hover:opacity-100"
              aria-label={t('removeItem', { label: item.label })}
            >
              ×
            </button>
          </li>
        ))}
      </ul>
      <form onSubmit={onSubmit} className="space-y-2 border-t border-slate-100 pt-3">
        <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder={t('checklistPlaceholder')} aria-label={t('checklistPlaceholder')} />
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex-1">
            <DateInput value={due} onChange={setDue} />
          </div>
          <Button type="submit" size="sm" variant="secondary" loading={add.isPending} disabled={!label.trim()}>
            {t('addItem')}
          </Button>
        </div>
      </form>
    </div>
  );
}
