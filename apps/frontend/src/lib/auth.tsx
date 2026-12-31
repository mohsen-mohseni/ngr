'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react';
import { isApiError } from './api/errors';
import { authApi } from './api/endpoints';
import type { Role, User } from './api/types';

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  hasRole: (role: Role) => boolean;
  setUser: (user: User | null) => void;
  /** Re-reads /auth/me and returns the fresh user (or null). */
  refetch: () => Promise<User | null>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const ME_QUERY_KEY = ['auth', 'me'] as const;

async function fetchMe(): Promise<User | null> {
  try {
    return await authApi.me();
  } catch (e) {
    // The client already attempted a refresh; a remaining 401 means "anonymous".
    if (isApiError(e) && (e.status === 401 || e.status === 403)) return null;
    throw e;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ME_QUERY_KEY, queryFn: fetchMe, staleTime: 5 * 60_000, retry: false });
  const user = query.data ?? null;

  const setUser = useCallback((u: User | null) => queryClient.setQueryData(ME_QUERY_KEY, u), [queryClient]);

  const { refetch: refetchQuery } = query;
  const refetch = useCallback(async () => (await refetchQuery()).data ?? null, [refetchQuery]);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      queryClient.clear();
      queryClient.setQueryData(ME_QUERY_KEY, null);
    }
  }, [queryClient]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading: query.isPending,
      hasRole: (role) => Boolean(user?.roles.includes(role)),
      setUser,
      refetch,
      logout,
    }),
    [user, query.isPending, refetch, setUser, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

/** Only allow same-site relative redirect targets (prevents open redirects via ?next=). */
export function safeNext(next: string | null | undefined, fallback: string): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return fallback;
  return next;
}
