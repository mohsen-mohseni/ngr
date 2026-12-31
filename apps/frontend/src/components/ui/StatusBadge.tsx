'use client';

import { useTranslations } from 'next-intl';
import { Badge, type Tone } from './display';

type EnumNamespace =
  | 'orderStatus'
  | 'orderItemStatus'
  | 'serviceRequestStatus'
  | 'paymentStatus'
  | 'sessionStatus'
  | 'applicationStatus'
  | 'contactStatus'
  | 'leadStatus'
  | 'articleStatus'
  | 'fundingStatus';

const TONES: Record<string, Tone> = {
  // success
  paid: 'success',
  completed: 'success',
  succeeded: 'success',
  accepted: 'success',
  offer: 'success',
  replied: 'success',
  published: 'success',
  closed: 'neutral',
  fully_funded: 'success',
  // in progress
  in_progress: 'info',
  scheduled: 'info',
  submitted: 'info',
  interview: 'info',
  sent: 'info',
  preparing: 'info',
  quoted: 'gold',
  delivered: 'gold',
  partially_funded: 'gold',
  // waiting
  pending_payment: 'warning',
  awaiting_verification: 'warning',
  pending_verification: 'warning',
  initiated: 'warning',
  follow_up: 'warning',
  new: 'warning',
  // negative
  cancelled: 'neutral',
  refunded: 'neutral',
  withdrawn: 'neutral',
  declined: 'neutral',
  no_show: 'danger',
  failed: 'danger',
  rejected: 'danger',
  no_reply: 'neutral',
};

export function StatusBadge({ ns, value }: { ns: EnumNamespace; value: string }) {
  const t = useTranslations(`enums.${ns}`);
  return <Badge tone={TONES[value] ?? 'neutral'}>{t.has(value) ? t(value) : value}</Badge>;
}
