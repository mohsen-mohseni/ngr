import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { LeadForm } from '@/components/forms/LeadForm';
import { Card, CardBody, PageHeader } from '@/components/ui/display';
import type { Locale } from '@/lib/api/types';
import { pageMetadata } from '@/lib/seo';
import { getSiteSettings } from '@/lib/site';

type Params = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: 'contact' });
  return pageMetadata({ locale, path: '/contact', title: t('title'), description: t('description') });
}

export default async function ContactPage({ params }: Params) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'contact' });
  const settings = await getSiteSettings();
  const address = settings ? (locale === 'fa' ? settings.address_fa : settings.address_en) : null;
  const channels = [
    { label: t('email'), value: settings?.contact_email, href: settings?.contact_email ? `mailto:${settings.contact_email}` : null },
    { label: t('phone'), value: settings?.contact_phone, href: settings?.contact_phone ? `tel:${settings.contact_phone}` : null },
    { label: 'Telegram', value: settings?.telegram_url ? t('openChat') : null, href: settings?.telegram_url ?? null },
    { label: 'WhatsApp', value: settings?.whatsapp_url ? t('openChat') : null, href: settings?.whatsapp_url ?? null },
  ].filter((c) => c.value && c.href);

  return (
    <div className="container-page py-12">
      <PageHeader title={t('title')} description={t('description')} />
      <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
        <Card>
          <CardBody className="p-6">
            <LeadForm kind="contact" />
          </CardBody>
        </Card>
        <aside className="space-y-4">
          <Card>
            <CardBody>
              <h2 className="font-semibold text-navy-900">{t('directTitle')}</h2>
              <ul className="mt-3 space-y-3 text-sm">
                {channels.map((c) => (
                  <li key={c.label}>
                    <span className="block text-xs text-slate-500">{c.label}</span>
                    <a href={c.href ?? undefined} className="font-medium text-navy-700 hover:underline" dir="ltr" target={c.href?.startsWith('http') ? '_blank' : undefined} rel="noopener noreferrer">
                      {c.value}
                    </a>
                  </li>
                ))}
                {address && (
                  <li>
                    <span className="block text-xs text-slate-500">{t('address')}</span>
                    {address}
                  </li>
                )}
              </ul>
              <p className="mt-4 text-xs text-slate-500">{t('responseTime')}</p>
            </CardBody>
          </Card>
        </aside>
      </div>
    </div>
  );
}
