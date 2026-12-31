import { getTranslations } from 'next-intl/server';
import { buttonClasses } from '@/components/ui/Button';
import { Link } from '@/i18n/navigation';

export default async function NotFound() {
  const t = await getTranslations('notFound');
  return (
    <main className="container-page flex min-h-[70vh] flex-col items-center justify-center gap-4 py-20 text-center">
      <p className="text-6xl font-bold text-gold-500">404</p>
      <h1 className="text-2xl font-bold text-navy-900">{t('title')}</h1>
      <p className="max-w-md text-slate-600">{t('description')}</p>
      <Link href="/" className={buttonClasses('primary')}>
        {t('home')}
      </Link>
    </main>
  );
}
