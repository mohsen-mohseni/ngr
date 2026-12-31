import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { LeadForm } from '@/components/forms/LeadForm';
import { Card, CardBody } from '@/components/ui/display';
import type { Locale } from '@/lib/api/types';
import { pageMetadata } from '@/lib/seo';

type Params = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: 'consultation' });
  return pageMetadata({ locale, path: '/free-consultation', title: t('title'), description: t('description') });
}

export default async function FreeConsultationPage({ params }: Params) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'consultation' });
  const points = ['point1', 'point2', 'point3'] as const;

  return (
    <div className="container-page grid gap-10 py-12 lg:grid-cols-[1fr_1.3fr]">
      <div>
        <h1 className="text-3xl font-bold text-navy-900">{t('title')}</h1>
        <p className="mt-4 leading-relaxed text-slate-600">{t('description')}</p>
        <ul className="mt-6 space-y-3">
          {points.map((p) => (
            <li key={p} className="flex gap-3 text-sm text-slate-700">
              <span className="mt-1 size-2 shrink-0 rounded-full bg-gold-500" aria-hidden />
              {t(p)}
            </li>
          ))}
        </ul>
      </div>
      <Card>
        <CardBody className="p-6">
          <LeadForm kind="free_consultation" />
        </CardBody>
      </Card>
    </div>
  );
}
