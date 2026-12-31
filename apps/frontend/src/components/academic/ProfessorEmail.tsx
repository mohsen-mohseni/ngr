'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import { api } from '@/lib/api/client';
import type { Professor } from '@/lib/api/types';
import { useAuth } from '@/lib/auth';

/**
 * Professor pages are statically cached without credentials, so the email is
 * fetched client-side for logged-in users (the API only returns it to them).
 */
export function ProfessorEmail({ slug, emailHidden }: { slug: string; emailHidden: boolean }) {
  const t = useTranslations('academic');
  const { user, isLoading } = useAuth();
  const pathname = usePathname();
  const { data, isPending } = useQuery({
    queryKey: ['professor-email', slug],
    queryFn: () => api.get<Professor>(`/professors/${encodeURIComponent(slug)}`),
    enabled: Boolean(user) && !emailHidden,
    staleTime: 10 * 60_000,
  });

  if (emailHidden) return <span className="text-slate-500">{t('emailNotPublic')}</span>;
  if (isLoading) return null;
  if (!user) {
    return (
      <Link href={{ pathname: '/login', query: { next: pathname } }} className="text-navy-700 hover:underline">
        {t('loginToSeeEmail')}
      </Link>
    );
  }
  if (isPending) return <span className="text-slate-400">…</span>;
  if (!data?.email) return <span className="text-slate-500">{t('emailUnknown')}</span>;
  return (
    <a href={`mailto:${data.email}`} className="text-navy-700 hover:underline" dir="ltr">
      {data.email}
    </a>
  );
}
