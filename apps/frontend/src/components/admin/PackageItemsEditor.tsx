'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { api } from '@/lib/api/client';
import type { AdminService, Paginated } from '@/lib/api/types';
import { localized } from '@/lib/format';
import { useAppLocale } from '@/lib/hooks';
import { Button } from '../ui/Button';
import { Input, Select } from '../ui/inputs';

export interface PackageLine {
  service_id: number | null;
  quantity: number;
}

/** Edits the services bundled into a package (`package_items` on ServiceIn). */
export function PackageItemsEditor({
  value,
  onChange,
  selfId,
}: {
  value: PackageLine[];
  onChange: (lines: PackageLine[]) => void;
  selfId?: number;
}) {
  const t = useTranslations('admin.services');
  const locale = useAppLocale();
  const services = useQuery({
    queryKey: ['admin', '/admin/services', 'options'],
    queryFn: () => api.get<Paginated<AdminService>>('/admin/services', { kind: 'service', page_size: 100 }),
    staleTime: 60_000,
  });
  const options = (services.data?.items ?? []).filter((s) => s.id !== selfId);

  const update = (i: number, patch: Partial<PackageLine>) =>
    onChange(value.map((line, idx) => (idx === i ? { ...line, ...patch } : line)));

  return (
    <div className="space-y-2 rounded-lg border border-slate-200 p-3">
      {value.length === 0 && <p className="text-sm text-slate-500">{t('packageEmpty')}</p>}
      {value.map((line, i) => (
        <div key={i} className="flex flex-wrap items-center gap-2">
          <Select
            aria-label={t('packageService')}
            className="min-w-56 flex-1"
            value={line.service_id ?? ''}
            onChange={(e) => update(i, { service_id: e.target.value ? Number(e.target.value) : null })}
          >
            <option value="">—</option>
            {options.map((s) => (
              <option key={s.id} value={s.id}>
                {localized(s, 'name', locale)}
              </option>
            ))}
          </Select>
          <Input
            aria-label={t('packageQuantity')}
            type="number"
            min={1}
            dir="ltr"
            className="w-24"
            value={line.quantity}
            onChange={(e) => update(i, { quantity: Math.max(1, Number(e.target.value) || 1) })}
          />
          <Button variant="ghost" size="sm" className="text-red-700" onClick={() => onChange(value.filter((_, idx) => idx !== i))}>
            {t('packageRemove')}
          </Button>
        </div>
      ))}
      <Button variant="outline" size="sm" onClick={() => onChange([...value, { service_id: null, quantity: 1 }])}>
        {t('packageAdd')}
      </Button>
    </div>
  );
}
