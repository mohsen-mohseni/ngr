'use client';

import { useTranslations } from 'next-intl';
import { useCallback } from 'react';
import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { useToast } from '@/components/ui/Toast';
import { isApiError } from './api/errors';

/**
 * Returns helpers that turn API errors into localized messages.
 * Known error codes are translated from the `errors` namespace; otherwise the
 * server's (already localized via Accept-Language) message is shown.
 */
export function useApiError() {
  const t = useTranslations('errors');
  const toast = useToast();

  const messageFor = useCallback(
    (error: unknown): string => {
      if (isApiError(error)) {
        if (t.has(error.code)) return t(error.code);
        return error.message || t('generic');
      }
      return t('generic');
    },
    [t],
  );

  const toastError = useCallback((error: unknown) => toast.error(messageFor(error)), [toast, messageFor]);

  /** Maps validation details onto form fields; returns true if any field was set. */
  const applyFieldErrors = useCallback(
    <T extends FieldValues>(error: unknown, setError: UseFormSetError<T>): boolean => {
      if (!isApiError(error) || error.details.length === 0) return false;
      const seen = new Set<string>();
      for (const d of error.details) {
        if (!d.field || seen.has(d.field)) continue;
        seen.add(d.field);
        // Backend detail codes (e.g. "email_taken", pydantic "string_too_short") are translated
        // from the `errors` namespace; unknown codes fall back to the server's message.
        const code = d.code ?? '';
        const message = code && t.has(code) ? t(code) : t.has(d.message) ? t(d.message) : d.message;
        setError(d.field as Path<T>, { type: 'server', message });
      }
      return seen.size > 0;
    },
    [t],
  );

  return { messageFor, toastError, applyFieldErrors };
}
