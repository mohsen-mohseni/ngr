import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import type { Locale, ServiceSummary } from '@/lib/api/types';
import { formatAmount, localized } from '@/lib/format';
import { Badge } from '../ui/display';

export async function PriceLine({ service, locale }: { service: ServiceSummary; locale: Locale }) {
  const t = await getTranslations({ locale, namespace: 'services' });
  if (service.requires_request && service.price_irr === null && service.price_eur === null) {
    return <span className="text-sm font-medium text-slate-600">{t('customQuote')}</span>;
  }
  return (
    <span className="flex flex-wrap items-baseline gap-x-2 text-sm">
      {service.requires_request && <span className="text-slate-500">{t('from')}</span>}
      {service.price_irr !== null && (
        <span className="font-semibold text-navy-900">{formatAmount(service.price_irr, 'IRR', locale)}</span>
      )}
      {service.price_eur !== null && (
        <span className="text-slate-500">
          {service.price_irr !== null && '· '}
          {formatAmount(service.price_eur, 'EUR', locale)}
        </span>
      )}
    </span>
  );
}

export async function ServiceCard({ service, locale }: { service: ServiceSummary; locale: Locale }) {
  const t = await getTranslations({ locale, namespace: 'enums.serviceCategory' });
  const s = await getTranslations({ locale, namespace: 'services' });
  return (
    <Link
      href={`/services/${service.slug}`}
      className="group flex h-full flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:border-gold-300 hover:shadow-md"
    >
      <div className="flex items-center justify-between gap-2">
        <Badge tone={service.kind === 'package' ? 'gold' : 'info'}>
          {service.kind === 'package' ? s('package') : t(service.category)}
        </Badge>
        {service.is_featured && <Badge tone="gold">{s('featured')}</Badge>}
      </div>
      <h3 className="mt-3 text-lg font-semibold text-navy-900 group-hover:text-navy-700">
        {localized(service, 'name', locale)}
      </h3>
      <p className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-slate-600">
        {localized(service, 'summary', locale)}
      </p>
      <div className="mt-4 border-t border-slate-100 pt-3">
        <PriceLine service={service} locale={locale} />
      </div>
    </Link>
  );
}
