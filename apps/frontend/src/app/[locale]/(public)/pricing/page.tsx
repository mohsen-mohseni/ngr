import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { EmptyState, PageHeader } from '@/components/ui/display';
import { Link } from '@/i18n/navigation';
import { serverFetchSafe } from '@/lib/api/server';
import type { Locale, ServiceSummary } from '@/lib/api/types';
import { formatAmount, localized } from '@/lib/format';
import { pageMetadata } from '@/lib/seo';

type Params = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: 'pricing' });
  return pageMetadata({ locale, path: '/pricing', title: t('title'), description: t('description') });
}

export default async function PricingPage({ params }: Params) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'pricing' });
  const cat = await getTranslations({ locale, namespace: 'enums.serviceCategory' });
  const services = await serverFetchSafe<ServiceSummary[]>('/catalog', [], { locale });

  return (
    <div className="container-page py-12">
      <PageHeader title={t('title')} description={t('description')} />
      {services.length === 0 ? (
        <EmptyState title={t('empty')} />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <caption className="sr-only">{t('title')}</caption>
            <thead className="bg-slate-50">
              <tr>
                <th scope="col" className="px-4 py-3 text-start font-semibold text-slate-700">{t('service')}</th>
                <th scope="col" className="px-4 py-3 text-start font-semibold text-slate-700">{t('category')}</th>
                <th scope="col" className="px-4 py-3 text-start font-semibold text-slate-700">{t('priceIrr')}</th>
                <th scope="col" className="px-4 py-3 text-start font-semibold text-slate-700">{t('priceEur')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {services.map((s) => (
                <tr key={s.id}>
                  <th scope="row" className="px-4 py-3 text-start font-medium">
                    <Link href={`/services/${s.slug}`} className="text-navy-800 hover:underline">
                      {localized(s, 'name', locale)}
                    </Link>
                  </th>
                  <td className="px-4 py-3 text-slate-600">{s.kind === 'package' ? t('package') : cat(s.category)}</td>
                  <td className="px-4 py-3">
                    {s.price_irr !== null ? formatAmount(s.price_irr, 'IRR', locale) : t('onRequest')}
                  </td>
                  <td className="px-4 py-3">
                    {s.price_eur !== null ? formatAmount(s.price_eur, 'EUR', locale) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-4 text-sm text-slate-500">{t('note')}</p>
    </div>
  );
}
