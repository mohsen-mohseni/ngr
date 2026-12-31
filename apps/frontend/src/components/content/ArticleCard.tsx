import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import type { ArticleSummary, Locale } from '@/lib/api/types';
import { formatDate, formatNumber } from '@/lib/format';

export async function ArticleCard({ article, locale }: { article: ArticleSummary; locale: Locale }) {
  const t = await getTranslations({ locale, namespace: 'articles' });
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
      {article.cover_image_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={article.cover_image_url} alt="" className="aspect-[16/9] w-full object-cover" loading="lazy" />
      )}
      <div className="flex flex-1 flex-col p-5">
        <p className="text-xs text-slate-500">
          {formatDate(article.published_at, locale)} · {t('readingTime', { minutes: formatNumber(article.reading_minutes, locale) })}
        </p>
        <h3 className="mt-2 text-lg font-semibold text-navy-900">
          <Link href={`/articles/${article.slug}`} className="after:absolute after:inset-0 group-hover:text-navy-700">
            {article.title}
          </Link>
        </h3>
        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-slate-600">{article.excerpt}</p>
      </div>
    </article>
  );
}
