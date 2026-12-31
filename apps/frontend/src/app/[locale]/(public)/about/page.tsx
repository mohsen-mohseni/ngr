import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Markdown } from '@/components/content/Markdown';
import { buttonClasses } from '@/components/ui/Button';
import { Link } from '@/i18n/navigation';
import { serverFetchSafe } from '@/lib/api/server';
import type { CmsPage, Locale } from '@/lib/api/types';
import { localized } from '@/lib/format';
import { pageMetadata } from '@/lib/seo';

type Params = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: 'about' });
  const page = await serverFetchSafe<CmsPage | null>('/pages/about', null, { locale });
  return pageMetadata({
    locale,
    path: '/about',
    title: page ? localized(page, 'title', locale) : t('title'),
    description: (page && localized(page, 'seo_description', locale)) || t('description'),
  });
}

export default async function AboutPage({ params }: Params) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'about' });
  const page = await serverFetchSafe<CmsPage | null>('/pages/about', null, { locale });
  const values = ['honesty', 'personal', 'evidence'] as const;

  return (
    <div className="container-page py-12">
      <section className="grid gap-10 lg:grid-cols-[18rem_1fr] lg:items-start">
        <div className="mx-auto flex size-56 items-center justify-center rounded-2xl bg-gradient-to-br from-navy-800 to-navy-950 text-6xl font-bold text-gold-400 lg:mx-0">
          A
        </div>
        <div>
          <p className="text-sm font-semibold text-gold-700">{t('eyebrow')}</p>
          <h1 className="mt-2 text-3xl font-bold text-navy-900">{page ? localized(page, 'title', locale) : t('title')}</h1>
          {page ? (
            <Markdown source={localized(page, 'body', locale)} className="mt-6" />
          ) : (
            <p className="mt-6 leading-relaxed text-slate-700">{t('founderIntro')}</p>
          )}
        </div>
      </section>

      <section className="mt-16">
        <h2 className="text-2xl font-bold text-navy-900">{t('valuesTitle')}</h2>
        <div className="mt-6 grid gap-5 md:grid-cols-3">
          {values.map((v) => (
            <div key={v} className="rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="font-semibold text-navy-900">{t(`values.${v}.title`)}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{t(`values.${v}.text`)}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="mt-12 flex flex-wrap gap-3">
        <Link href="/free-consultation" className={buttonClasses('gold', 'lg')}>
          {t('cta')}
        </Link>
        <Link href="/services" className={buttonClasses('outline', 'lg')}>
          {t('ctaServices')}
        </Link>
      </div>
    </div>
  );
}
