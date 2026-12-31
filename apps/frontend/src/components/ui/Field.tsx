'use client';

import { useTranslations } from 'next-intl';
import { cloneElement, isValidElement, useId, type ReactElement, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface ControlProps {
  id?: string;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
}

/**
 * Label + control + hint + error. Error strings may be validation keys
 * (e.g. "required") from the `validation` namespace or already-translated text.
 */
export function Field({
  label,
  error,
  hint,
  required,
  className,
  children,
}: {
  label: ReactNode;
  error?: string;
  hint?: ReactNode;
  required?: boolean;
  className?: string;
  children: ReactElement<ControlProps>;
}) {
  const t = useTranslations('validation');
  const id = useId();
  const controlId = (isValidElement(children) && children.props.id) || id;
  const hintId = hint ? `${controlId}-hint` : undefined;
  const errorId = error ? `${controlId}-error` : undefined;
  const message = error ? (t.has(error) ? t(error) : error) : undefined;

  return (
    <div className={cn('space-y-1.5', className)}>
      <label htmlFor={controlId} className="block text-sm font-medium text-slate-700">
        {label}
        {required && (
          <span className="ms-0.5 text-red-600" aria-hidden>
            *
          </span>
        )}
      </label>
      {cloneElement(children, {
        id: controlId,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': [hintId, errorId].filter(Boolean).join(' ') || undefined,
      })}
      {hint && !error && (
        <p id={hintId} className="text-xs text-slate-500">
          {hint}
        </p>
      )}
      {message && (
        <p id={errorId} role="alert" className="text-xs text-red-600">
          {message}
        </p>
      )}
    </div>
  );
}
