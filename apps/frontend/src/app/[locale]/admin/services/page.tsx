'use client';

import { useTranslations } from 'next-intl';
import { AdminResource } from '@/components/admin/AdminResource';
import { PackageItemsEditor, type PackageLine } from '@/components/admin/PackageItemsEditor';
import { useEnumOptions } from '@/components/admin/shared';
import { Badge } from '@/components/ui/display';
import { SERVICE_CATEGORIES, SERVICE_KINDS, type AdminService } from '@/lib/api/types';
import { formatAmount, localized } from '@/lib/format';
import { useAppLocale } from '@/lib/hooks';

type Row = AdminService & Record<string, unknown>;

export default function AdminServicesPage() {
  const t = useTranslations('admin.services');
  const cat = useTranslations('enums.serviceCategory');
  const locale = useAppLocale();
  const categoryOptions = useEnumOptions('serviceCategory', SERVICE_CATEGORIES);
  const kindOptions = SERVICE_KINDS.map((k) => ({ value: k, label: t(`kind_${k}`) }));

  return (
    <AdminResource<Row>
      endpoint="/admin/services"
      title={t('title')}
      description={t('description')}
      searchable={false}
      fetchDetail
      formSize="xl"
      defaults={{ kind: 'service', category: 'application_consulting', revisions_included: 1, is_active: true, sort_order: 0, package_items: [] }}
      filters={[{ name: 'kind', label: t('kind'), options: kindOptions }]}
      columns={[
        {
          key: 'name',
          header: t('name'),
          cell: (s) => (
            <div>
              <div className="font-medium">{localized(s, 'name', locale)}</div>
              <div className="text-xs text-slate-500" dir="ltr">
                /{s.slug}
              </div>
            </div>
          ),
        },
        { key: 'kind', header: t('kind'), cell: (s) => t(`kind_${s.kind}`) },
        { key: 'category', header: t('category'), cell: (s) => cat(s.category) },
        {
          key: 'price',
          header: t('price'),
          cell: (s) =>
            s.requires_request ? (
              <span className="text-slate-500">{t('onRequest')}</span>
            ) : (
              <div className="text-xs">
                {s.price_irr !== null && <div>{formatAmount(s.price_irr, 'IRR', locale)}</div>}
                {s.price_eur !== null && <div>{formatAmount(s.price_eur, 'EUR', locale)}</div>}
              </div>
            ),
        },
        {
          key: 'flags',
          header: t('state'),
          cell: (s) => (
            <div className="flex flex-wrap gap-1">
              <Badge tone={s.is_active ? 'success' : 'neutral'}>{s.is_active ? t('active') : t('inactive')}</Badge>
              {s.is_featured && <Badge tone="gold">{t('featured')}</Badge>}
            </div>
          ),
        },
        { key: 'sort', header: t('sortOrder'), cell: (s) => s.sort_order },
      ]}
      fields={(item) => [
        { type: 'text', name: 'name_fa', label: t('nameFa'), required: true, dir: 'rtl' },
        { type: 'text', name: 'name_en', label: t('nameEn'), required: true, dir: 'ltr' },
        { type: 'text', name: 'slug', label: t('slug'), hint: t('slugHint'), dir: 'ltr' },
        { type: 'select', name: 'kind', label: t('kind'), required: true, options: kindOptions },
        { type: 'select', name: 'category', label: t('category'), required: true, options: categoryOptions },
        { type: 'number', name: 'sort_order', label: t('sortOrder'), step: '1' },
        { type: 'money', name: 'price_irr', label: t('priceIrr'), currency: 'IRR', hint: t('priceHint') },
        { type: 'money', name: 'price_eur', label: t('priceEur'), currency: 'EUR', hint: t('priceHint') },
        { type: 'number', name: 'revisions_included', label: t('revisions'), step: '1', min: 0 },
        { type: 'number', name: 'validity_days', label: t('validityDays'), step: '1', min: 1, hint: t('validityHint') },
        { type: 'checkbox', name: 'requires_request', label: t('requiresRequest') },
        { type: 'checkbox', name: 'is_active', label: t('isActive') },
        { type: 'checkbox', name: 'is_featured', label: t('isFeatured') },
        { type: 'textarea', name: 'summary_fa', label: t('summaryFa'), rows: 2, dir: 'rtl' },
        { type: 'textarea', name: 'summary_en', label: t('summaryEn'), rows: 2, dir: 'ltr' },
        { type: 'markdown', name: 'description_fa', label: t('descriptionFa'), rows: 8, dir: 'rtl' },
        { type: 'markdown', name: 'description_en', label: t('descriptionEn'), rows: 8, dir: 'ltr' },
        { type: 'markdown', name: 'deliverables_fa', label: t('deliverablesFa'), rows: 5, dir: 'rtl' },
        { type: 'markdown', name: 'deliverables_en', label: t('deliverablesEn'), rows: 5, dir: 'ltr' },
        { type: 'text', name: 'duration_note_fa', label: t('durationFa'), dir: 'rtl' },
        { type: 'text', name: 'duration_note_en', label: t('durationEn'), dir: 'ltr' },
        {
          type: 'custom',
          name: 'package_items',
          label: t('packageItems'),
          hint: t('packageHint'),
          wide: true,
          fromItem: (it) =>
            ((it as AdminService).package_items ?? []).map((pi) => ({ service_id: pi.service.id, quantity: pi.quantity })),
          toPayload: (v) =>
            ((v as PackageLine[] | null) ?? []).filter((l) => l.service_id !== null).map((l) => ({ service_id: l.service_id, quantity: l.quantity })),
          render: ({ value, onChange, values }) =>
            values.kind === 'package' ? (
              <PackageItemsEditor value={(value as PackageLine[] | null) ?? []} onChange={onChange} selfId={item?.id} />
            ) : (
              <p className="text-sm text-slate-500">{t('packageOnly')}</p>
            ),
        },
        { type: 'text', name: 'seo_title_fa', label: t('seoTitleFa'), dir: 'rtl' },
        { type: 'text', name: 'seo_title_en', label: t('seoTitleEn'), dir: 'ltr' },
        { type: 'textarea', name: 'seo_description_fa', label: t('seoDescriptionFa'), rows: 2, dir: 'rtl' },
        { type: 'textarea', name: 'seo_description_en', label: t('seoDescriptionEn'), rows: 2, dir: 'ltr' },
      ]}
      transformPayload={(body) => ({
        ...body,
        revisions_included: body.revisions_included ?? 0,
        sort_order: body.sort_order ?? 0,
        package_items: body.kind === 'package' ? body.package_items : [],
      })}
    />
  );
}
