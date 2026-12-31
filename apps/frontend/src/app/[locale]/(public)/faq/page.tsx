import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Markdown } from '@/components/content/Markdown';
import { EmptyState, PageHeader } from '@/components/ui/display';
import { serverFetchSafe } from '@/lib/api/server';
import type { Faq, Locale } from '@/lib/api/types';
import { localized } from '@/lib/format';
import { pageMetadata } from '@/lib/seo';

type Params = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: 'faq' });
  return pageMetadata({ locale, path: '/faq', title: t('title'), description: t('description') });
}

export default async function FaqPage({ params }: Params) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'faq' });
  const faqs = await serverFetchSafe<Faq[]>('/faqs', [], { locale });

  const groups = new Map<string, Faq[]>();
  for (const f of faqs) {
    const key = f.category ?? '';
    groups.set(key, [...(groups.get(key) ?? []), f]);
  }

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({
      '@type': 'Question',
      name: localized(f, 'question', locale),
      acceptedAnswer: { '@type': 'Answer', text: localized(f, 'answer', locale) },
    })),
  };

  return (
    <div className="container-page max-w-3xl py-12">
      <PageHeader title={t('title')} description={t('description')} />
      {faqs.length === 0 && <EmptyState title={t('empty')} />}
      {[...groups.entries()].map(([category, items]) => (
        <section key={category || 'general'} className="mb-8">
          {category && <h2 className="mb-3 text-lg font-semibold text-navy-900">{category}</h2>}
          <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
            {items.map((f) => (
              <details key={f.id} className="group px-5 py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-slate-900">
                  {localized(f, 'question', locale)}
                  <span className="text-gold-600 transition group-open:rotate-45" aria-hidden>
                    +
                  </span>
                </summary>
                <Markdown source={localized(f, 'answer', locale)} className="mt-3 text-sm" />
              </details>
            ))}
          </div>
        </section>
      ))}
      {faqs.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
        />
      )}
    </div>
  );
}
