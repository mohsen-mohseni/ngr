'use client';

import { useTranslations } from 'next-intl';
import { AdminResource } from '@/components/admin/AdminResource';
import { useStaticOptions } from '@/components/admin/fields';
import { useEnumOptions } from '@/components/admin/shared';
import { Badge } from '@/components/ui/display';
import { api } from '@/lib/api/client';
import { CURRENCIES, DISCOUNT_TYPES, type AdminService, type Coupon, type Currency, type Paginated } from '@/lib/api/types';
import { formatAmount, formatDateTime, formatNumber, localized, minorToDisplay, displayToMinor } from '@/lib/format';
import { useAppLocale } from '@/lib/hooks';

type Row = Coupon & Record<string, unknown>;

export default function AdminCouponsPage() {
  const t = useTranslations('admin.coupons');
  const locale = useAppLocale();
  const currencyOptions = useEnumOptions('currency', CURRENCIES);
  const typeOptions = DISCOUNT_TYPES.map((d) => ({ value: d, label: t(`type_${d}`) }));
  const serviceOptions = useStaticOptions(
    ['admin', '/admin/services', 'coupon-options'],
    async () => (await api.get<Paginated<AdminService>>('/admin/services', { page_size: 100 })).items,
    (s) => ({ value: s.id, label: localized(s, 'name', locale) }),
  );

  const describe = (c: Coupon) =>
    c.discount_type === 'percent'
      ? `${formatNumber(c.value, locale)}${locale === 'fa' ? '٪' : '%'}`
      : c.currency
        ? formatAmount(c.value, c.currency, locale)
        : String(c.value);

  return (
    <AdminResource<Row>
      endpoint="/admin/coupons"
      title={t('title')}
      description={t('description')}
      searchable={false}
      defaults={{ discount_type: 'percent', is_active: true, service_ids: [] }}
      columns={[
        { key: 'code', header: t('code'), cell: (c) => <code dir="ltr" className="font-semibold">{c.code}</code> },
        { key: 'value', header: t('value'), cell: (c) => describe(c) },
        {
          key: 'usage',
          header: t('usage'),
          cell: (c) => `${formatNumber(c.used_count, locale)} / ${c.max_uses === null ? '∞' : formatNumber(c.max_uses, locale)}`,
        },
        { key: 'expires', header: t('expiresAt'), cell: (c) => formatDateTime(c.expires_at, locale) || '—' },
        {
          key: 'scope',
          header: t('scope'),
          cell: (c) => (c.service_ids.length ? t('scopeCount', { count: c.service_ids.length }) : t('scopeAll')),
        },
        {
          key: 'active',
          header: t('state'),
          cell: (c) => <Badge tone={c.is_active ? 'success' : 'neutral'}>{c.is_active ? t('active') : t('inactive')}</Badge>,
        },
      ]}
      fields={[
        { type: 'text', name: 'code', label: t('code'), required: true, dir: 'ltr', hint: t('codeHint') },
        { type: 'select', name: 'discount_type', label: t('type'), required: true, options: typeOptions },
        {
          type: 'number',
          name: 'value',
          label: t('value'),
          required: true,
          min: 0,
          hint: t('valueHint'),
          // Fixed discounts are stored in minor units of `currency`; percent values are plain numbers.
          fromItem: (it) => {
            const c = it as Coupon;
            return c.discount_type === 'fixed' && c.currency ? minorToDisplay(c.value, c.currency) : c.value;
          },
        },
        { type: 'select', name: 'currency', label: t('currency'), options: currencyOptions, hint: t('currencyHint') },
        { type: 'number', name: 'max_uses', label: t('maxUses'), step: '1', min: 1, hint: t('maxUsesHint') },
        { type: 'datetime', name: 'expires_at', label: t('expiresAt') },
        { type: 'multiselect', name: 'service_ids', label: t('services'), options: serviceOptions, wide: true, hint: t('servicesHint') },
        { type: 'checkbox', name: 'is_active', label: t('isActive') },
      ]}
      transformPayload={(body) => {
        const fixed = body.discount_type === 'fixed';
        const currency = (body.currency as Currency | null) ?? null;
        const value = Number(body.value ?? 0);
        return {
          ...body,
          code: typeof body.code === 'string' ? body.code.toUpperCase() : body.code,
          value: fixed && currency ? displayToMinor(value, currency) : Math.round(value),
          currency: fixed ? currency : null,
        };
      }}
    />
  );
}
