'use client';

import { useQuery } from '@tanstack/react-query';
import { useLocale } from 'next-intl';
import { useParams } from 'next/navigation';
import { publicApi } from './api/endpoints';
import type { Locale } from './api/types';

export function useAppLocale(): Locale {
  return useLocale() as Locale;
}

/** All countries (including those without universities) for profile/application forms. */
export function useCountries() {
  return useQuery({ queryKey: ['countries', 'all'], queryFn: () => publicApi.countries(true), staleTime: 60 * 60_000 });
}

export function useResearchFields() {
  return useQuery({ queryKey: ['research-fields'], queryFn: publicApi.researchFields, staleTime: 60 * 60_000 });
}

/** Reads a numeric route param such as `[id]`. Returns NaN when missing/invalid. */
export function useIdParam(name = 'id'): number {
  const params = useParams<Record<string, string>>();
  return Number(params[name]);
}
