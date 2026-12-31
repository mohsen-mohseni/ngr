import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ServiceCard } from '@/components/catalog/ServiceCard';
import { EmptyState, PageHeader } from '@/components/ui/display';
import { serverFetchSafe } from '@/lib/api/server';
import { SERVICE_CATEGORIES, type Locale, type ServiceSummary } from '@/lib/api/types';
import { pageMetadata } from '@/lib/seo';

type Params = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: 'services' });
  return pageMetadata({ locale, path: '/services', title: t('title'), description: t('description') });
}

export default async function ServicesPage({ params }: Params) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'services' });
  const cat = await getTranslations({ locale, namespace: 'enums.serviceCategory' });
  const services = await serverFetchSafe<ServiceSummary[]>('/catalog', [], { locale });

  const packages = services.filter((s) => s.kind === 'package');
  const singles = services.filter((s) => s.kind === 'service');
  const groups = SERVICE_CATEGORIES.map((c) => ({ category: c, items: singles.filter((s) => s.category === c) })).filter(
    (g) => g.items.length > 0,
  );

  return (
    <div className="container-page py-12">
      <PageHeader title={t('title')} description={t('description')} />
      {services.length === 0 && <EmptyState title={t('empty')} />}

      {packages.length > 0 && (
        <section className="mb-12" aria-labelledby="packages-heading">
          <h2 id="packages-heading" className="text-xl font-bold text-navy-900">
            {t('packagesTitle')}
          </h2>
          <p className="mt-1 text-sm text-slate-600">{t('packagesText')}</p>
          <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {packages.map((s) => (
              <ServiceCard key={s.id} service={s} locale={locale} />
            ))}
          </div>
        </section>
      )}

      {groups.map((g) => (
        <section key={g.category} className="mb-12" aria-labelledby={`cat-${g.category}`}>
          <h2 id={`cat-${g.category}`} className="text-xl font-bold text-navy-900">
            {cat(g.category)}
          </h2>
          <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {g.items.map((s) => (
              <ServiceCard key={s.id} service={s} locale={locale} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
