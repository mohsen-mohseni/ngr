'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import { savedApi } from '@/lib/api/endpoints';
import type { ID, SavedItem, SavedType } from '@/lib/api/types';
import { useAuth } from '@/lib/auth';
import { useApiError } from '@/lib/useApiError';
import { Button, buttonClasses } from '../ui/Button';

export const savedKey = (type?: SavedType) => ['saved', type ?? 'all'] as const;

function matches(item: SavedItem, type: SavedType, id: ID): boolean {
  if (type === 'professor') return item.professor?.id === id;
  if (type === 'position') return item.position?.id === id;
  return item.program?.id === id;
}

/** Bookmark toggle for directory entries. Anonymous visitors are sent to login. */
export function SaveButton({ type, id }: { type: SavedType; id: ID }) {
  const t = useTranslations('academic');
  const { user, hasRole, isLoading } = useAuth();
  const pathname = usePathname();
  const qc = useQueryClient();
  const { toastError } = useApiError();
  const enabled = Boolean(user && hasRole('student'));

  const { data } = useQuery({ queryKey: savedKey(type), queryFn: () => savedApi.list(type), enabled });
  const saved = data?.find((item) => matches(item, type, id));

  const toggle = useMutation({
    mutationFn: async () => {
      if (saved) await savedApi.remove(saved.id);
      else
        await savedApi.save(
          type === 'professor' ? { professor_id: id } : type === 'position' ? { position_id: id } : { program_id: id },
        );
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['saved'] }),
    onError: toastError,
  });

  if (isLoading) return null;
  if (!user) {
    return (
      <Link href={{ pathname: '/login', query: { next: pathname } }} className={buttonClasses('outline', 'sm')}>
        {t('save')}
      </Link>
    );
  }
  if (!enabled) return null;

  return (
    <Button
      variant={saved ? 'secondary' : 'outline'}
      size="sm"
      loading={toggle.isPending}
      aria-pressed={Boolean(saved)}
      onClick={() => toggle.mutate()}
    >
      {saved ? t('saved') : t('save')}
    </Button>
  );
}
