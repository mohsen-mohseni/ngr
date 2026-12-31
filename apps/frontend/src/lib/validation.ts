import { z } from 'zod';

/** Backend limits: min 8 characters, max 72 bytes (bcrypt). Messages are `validation.*` keys. */
export const passwordSchema = z
  .string()
  .min(8, 'passwordMin')
  .refine((v) => new TextEncoder().encode(v).length <= 72, 'passwordMax');

export const optionalUrl = z
  .string()
  .trim()
  .refine((v) => v === '' || /^https?:\/\/\S+$/i.test(v), 'url');

/** Converts "" to null for optional text inputs before sending to the API. */
export function emptyToNull(value: string | null | undefined): string | null {
  if (value === undefined || value === null) return null;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

export function toIntOrNull(value: string | number | null | undefined): number | null {
  if (value === '' || value === null || value === undefined) return null;
  const n = Number(value);
  return Number.isFinite(n) ? Math.trunc(n) : null;
}
