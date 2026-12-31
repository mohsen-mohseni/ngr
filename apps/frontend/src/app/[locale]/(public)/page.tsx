import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ArticleCard } from '@/components/content/ArticleCard';
import { ServiceCard } from '@/components/catalog/ServiceCard';
import { TestimonialList } from '@/components/content/TestimonialList';
import { buttonClasses } from '@/components/ui/Button';
import { Link } from '@/i18n/navigation';
import { serverFetchSafe } from '@/lib/api/server';
import type { ArticleSummary, Locale, Paginated, ServiceSummary, Testimonial } from '@/lib/api/types';
import { pageMetadata } from '@/lib/seo';

type Params = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: 'meta' });
  return pageMetadata({ locale, path: '', title: t('title'), description: t('description') });
}

export default async function HomePage({ params }: Params) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'home' });

  const [services, articles, testimonials] = await Promise.all([
    serverFetchSafe<ServiceSummary[]>('/catalog', [], { locale }),
    serverFetchSafe<Paginated<ArticleSummary> | null>('/articles', null, { locale, query: { locale, page_size: 3 } }),
    serverFetchSafe<Testimonial[]>('/testimonials', [], { locale, query: { locale } }),
  ]);
  const featured = (services.some((s) => s.is_featured) ? services.filter((s) => s.is_featured) : services).slice(0, 6);

  const directory = [
    { href: '/positions', title: t('dirPositions'), text: t('dirPositionsText') },
    { href: '/programs', title: t('dirPrograms'), text: t('dirProgramsText') },
    { href: '/professors', title: t('dirProfessors'), text: t('dirProfessorsText') },
    { href: '/universities', title: t('dirUniversities'), text: t('dirUniversitiesText') },
  ];

  const steps = [1, 2, 3, 4] as const;

  return (
    <>
      <section className="relative overflow-hidden bg-navy-900 text-white">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(195,146,46,0.25),transparent_60%)]" aria-hidden />
        <div className="container-page relative py-20 md:py-28">
          <p className="text-sm font-semibold tracking-wide text-gold-300">{t('eyebrow')}</p>
          <h1 className="mt-4 max-w-3xl text-4xl font-bold leading-tight md:text-5xl">{t('heroTitle')}</h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-slate-300">{t('heroText')}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/free-consultation" className={buttonClasses('gold', 'lg')}>
              {t('ctaConsultation')}
            </Link>
            <Link href="/services" className={buttonClasses('outline', 'lg', 'border-white/30 bg-transparent text-white hover:bg-white/10')}>
              {t('ctaServices')}
            </Link>
          </div>
          <form action={`/${locale}/positions`} className="mt-10 flex max-w-xl gap-2" role="search">
            <label htmlFor="hero-search" className="sr-only">
              {t('searchLabel')}
            </label>
            <input
              id="hero-search"
              name="q"
              placeholder={t('searchPlaceholder')}
              className="h-12 flex-1 rounded-lg border-0 bg-white px-4 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-gold-400"
            />
            <button type="submit" className={buttonClasses('gold', 'lg')}>
              {t('search')}
            </button>
          </form>
        </div>
      </section>

      <section className="container-page py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-navy-900">{t('servicesTitle')}</h2>
            <p className="mt-2 text-slate-600">{t('servicesText')}</p>
          </div>
          <Link href="/services" className="text-sm font-semibold text-navy-700 hover:text-navy-900">
            {t('allServices')}
          </Link>
        </div>
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((s) => (
            <ServiceCard key={s.id} service={s} locale={locale} />
          ))}
        </div>
      </section>

      <section className="bg-white py-16">
        <div className="container-page">
          <h2 className="text-2xl font-bold text-navy-900">{t('directoryTitle')}</h2>
          <p className="mt-2 max-w-2xl text-slate-600">{t('directoryText')}</p>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {directory.map((d) => (
              <Link
                key={d.href}
                href={d.href}
                className="rounded-xl border border-slate-200 p-5 transition hover:border-gold-300 hover:bg-gold-50/40"
              >
                <h3 className="font-semibold text-navy-900">{d.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{d.text}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="container-page py-16">
        <h2 className="text-2xl font-bold text-navy-900">{t('howTitle')}</h2>
        <ol className="mt-8 grid gap-5 md:grid-cols-4">
          {steps.map((n) => (
            <li key={n} className="rounded-xl border border-slate-200 bg-white p-5">
              <span className="flex size-9 items-center justify-center rounded-full bg-gold-100 font-bold text-gold-800">
                {n.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US')}
              </span>
              <h3 className="mt-3 font-semibold text-navy-900">{t(`step${n}Title`)}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{t(`step${n}Text`)}</p>
            </li>
          ))}
        </ol>
      </section>

      {testimonials.length > 0 && (
        <section className="bg-navy-50/60 py-16">
          <div className="container-page">
            <h2 className="text-2xl font-bold text-navy-900">{t('testimonialsTitle')}</h2>
            <div className="mt-8">
              <TestimonialList items={testimonials.slice(0, 6)} locale={locale} />
            </div>
          </div>
        </section>
      )}

      {articles && articles.items.length > 0 && (
        <section className="container-page py-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="text-2xl font-bold text-navy-900">{t('articlesTitle')}</h2>
            <Link href="/articles" className="text-sm font-semibold text-navy-700 hover:text-navy-900">
              {t('allArticles')}
            </Link>
          </div>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {articles.items.map((a) => (
              <ArticleCard key={a.id} article={a} locale={locale} />
            ))}
          </div>
        </section>
      )}

      <section className="container-page">
        <div className="rounded-2xl bg-navy-800 px-6 py-12 text-center text-white md:px-12">
          <h2 className="text-2xl font-bold">{t('finalTitle')}</h2>
          <p className="mx-auto mt-3 max-w-2xl text-slate-300">{t('finalText')}</p>
          <Link href="/free-consultation" className={buttonClasses('gold', 'lg', 'mt-6')}>
            {t('ctaConsultation')}
          </Link>
        </div>
      </section>
    </>
  );
}
