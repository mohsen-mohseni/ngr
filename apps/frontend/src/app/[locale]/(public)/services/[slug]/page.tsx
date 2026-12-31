import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PurchaseActions } from '@/components/catalog/PurchaseActions';
import { PriceLine } from '@/components/catalog/ServiceCard';
import { Markdown } from '@/components/content/Markdown';
import { Badge, Card, CardBody } from '@/components/ui/display';
import { Link } from '@/i18n/navigation';
import { serverFetchOrNotFound } from '@/lib/api/server';
import type { Locale, ServiceDetail } from '@/lib/api/types';
import { formatNumber, localized } from '@/lib/format';
import { excerpt, pageMetadata } from '@/lib/seo';

type Params = { params: Promise<{ locale: string; slug: string }> };

async function load(slug: string, locale: Locale) {
  return serverFetchOrNotFound<ServiceDetail>(`/catalog/${encodeURIComponent(slug)}`, { locale });
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { locale: raw, slug } = await params;
  const locale = raw as Locale;
  const s = await load(slug, locale);
  return pageMetadata({
    locale,
    path: `/services/${s.slug}`,
    title: localized(s, 'seo_title', locale) || localized(s, 'name', locale),
    description: localized(s, 'seo_description', locale) || excerpt(localized(s, 'summary', locale)),
  });
}

export default async function ServiceDetailPage({ params }: Params) {
  const { locale: raw, slug } = await params;
  const locale = raw as Locale;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'services' });
  const cat = await getTranslations({ locale, namespace: 'enums.serviceCategory' });
  const service = await load(slug, locale);
  const duration = localized(service, 'duration_note', locale);
  const deliverables = localized(service, 'deliverables', locale);

  return (
    <div className="container-page py-12">
      <nav aria-label={t('breadcrumb')} className="mb-6 text-sm text-slate-500">
        <Link href="/services" className="hover:text-navy-800">
          {t('title')}
        </Link>
        <span className="mx-2" aria-hidden>
          /
        </span>
        <span className="text-slate-700">{localized(service, 'name', locale)}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
        <article>
          <Badge tone={service.kind === 'package' ? 'gold' : 'info'}>
            {service.kind === 'package' ? t('package') : cat(service.category)}
          </Badge>
          <h1 className="mt-3 text-3xl font-bold text-navy-900">{localized(service, 'name', locale)}</h1>
          <p className="mt-3 text-lg leading-relaxed text-slate-600">{localized(service, 'summary', locale)}</p>

          <div className="mt-8">
            <Markdown source={localized(service, 'description', locale)} />
          </div>

          {deliverables && (
            <section className="mt-10">
              <h2 className="text-xl font-bold text-navy-900">{t('deliverables')}</h2>
              <Markdown source={deliverables} className="mt-3" />
            </section>
          )}

          {service.package_items.length > 0 && (
            <section className="mt-10">
              <h2 className="text-xl font-bold text-navy-900">{t('includes')}</h2>
              <ul className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                {service.package_items.map((item) => (
                  <li key={item.service.id} className="flex items-center justify-between gap-4 px-5 py-3">
                    <Link href={`/services/${item.service.slug}`} className="font-medium text-navy-800 hover:underline">
                      {localized(item.service, 'name', locale)}
                    </Link>
                    <span className="text-sm text-slate-500">× {formatNumber(item.quantity, locale)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </article>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <Card>
            <CardBody className="space-y-4">
              <PriceLine service={service} locale={locale} />
              <ul className="space-y-2 text-sm text-slate-600">
                {duration && (
                  <li>
                    <span className="font-medium text-slate-800">{t('duration')}:</span> {duration}
                  </li>
                )}
                {service.revisions_included > 0 && (
                  <li>
                    <span className="font-medium text-slate-800">{t('revisions')}:</span>{' '}
                    {formatNumber(service.revisions_included, locale)}
                  </li>
                )}
              </ul>
              <PurchaseActions service={service} />
              <p className="text-xs leading-relaxed text-slate-500">
                {service.requires_request ? t('requestExplain') : t('buyExplain')}
              </p>
              <Link href="/free-consultation" className="block text-center text-sm font-medium text-navy-700 hover:underline">
                {t('notSure')}
              </Link>
            </CardBody>
          </Card>
        </aside>
      </div>
    </div>
  );
}
