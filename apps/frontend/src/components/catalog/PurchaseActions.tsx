'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import { isApiError } from '@/lib/api/errors';
import { ordersApi, requestsApi } from '@/lib/api/endpoints';
import type { Currency, Locale, Money, ServiceSummary } from '@/lib/api/types';
import { useAuth } from '@/lib/auth';
import { formatAmount, formatMoney } from '@/lib/format';
import { useApiError } from '@/lib/useApiError';
import { Button, buttonClasses } from '../ui/Button';
import { Alert } from '../ui/display';
import { Field } from '../ui/Field';
import { Input, Select, Textarea } from '../ui/inputs';
import { Modal } from '../ui/Modal';
import { useToast } from '../ui/Toast';

function availableCurrencies(service: ServiceSummary): Currency[] {
  const out: Currency[] = [];
  if (service.price_irr !== null) out.push('IRR');
  if (service.price_eur !== null) out.push('EUR');
  return out;
}

/** Explains blocking errors that need the student to act elsewhere (profile / email). */
function BlockingError({ code }: { code: string | null }) {
  const t = useTranslations('purchase');
  if (code === 'profile_incomplete') {
    return (
      <Alert
        tone="warning"
        title={t('profileIncompleteTitle')}
        action={
          <Link href="/dashboard/profile" className={buttonClasses('outline', 'sm')}>
            {t('completeProfile')}
          </Link>
        }
      >
        {t('profileIncomplete')}
      </Alert>
    );
  }
  if (code === 'email_not_verified') {
    return (
      <Alert tone="warning" title={t('emailNotVerifiedTitle')}>
        {t('emailNotVerified')}
      </Alert>
    );
  }
  return null;
}

const BLOCKING = new Set(['profile_incomplete', 'email_not_verified']);

export function PurchaseActions({ service }: { service: ServiceSummary }) {
  const t = useTranslations('purchase');
  const { user, isLoading, hasRole } = useAuth();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  if (isLoading) return <div className="h-12" aria-hidden />;

  if (!user) {
    return (
      <Link
        href={{ pathname: '/login', query: { next: pathname } }}
        className={buttonClasses('gold', 'lg', 'w-full')}
      >
        {service.requires_request ? t('loginToRequest') : t('loginToBuy')}
      </Link>
    );
  }

  if (!hasRole('student')) {
    return <p className="text-sm text-slate-500">{t('studentsOnly')}</p>;
  }

  return (
    <>
      <Button variant="gold" size="lg" className="w-full" onClick={() => setOpen(true)}>
        {service.requires_request ? t('requestPackage') : t('buyNow')}
      </Button>
      {service.requires_request ? (
        <RequestDialog service={service} open={open} onClose={() => setOpen(false)} />
      ) : (
        <CheckoutDialog service={service} open={open} onClose={() => setOpen(false)} />
      )}
    </>
  );
}

function CheckoutDialog({ service, open, onClose }: { service: ServiceSummary; open: boolean; onClose: () => void }) {
  const t = useTranslations('purchase');
  const locale = useLocale() as Locale;
  const router = useRouter();
  const { messageFor } = useApiError();
  const currencies = availableCurrencies(service);
  const [currency, setCurrency] = useState<Currency>(currencies[0] ?? 'IRR');
  const [coupon, setCoupon] = useState('');
  const [discount, setDiscount] = useState<Money | null>(null);
  const [couponMessage, setCouponMessage] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<{ code: string | null; message: string } | null>(null);

  const price = currency === 'IRR' ? service.price_irr : service.price_eur;

  async function checkCoupon() {
    if (!coupon.trim()) return;
    setChecking(true);
    setCouponMessage(null);
    try {
      const res = await ordersApi.validateCoupon(coupon.trim(), [service.id], currency);
      setDiscount(res.valid ? res.discount : null);
      setCouponMessage(res.valid ? t('couponApplied', { amount: formatMoney(res.discount, locale) }) : res.message);
    } catch (e) {
      setDiscount(null);
      setCouponMessage(messageFor(e));
    } finally {
      setChecking(false);
    }
  }

  async function submit() {
    setSubmitting(true);
    setError(null);
    try {
      const order = await ordersApi.create({
        items: [{ service_id: service.id, quantity: 1 }],
        currency,
        coupon_code: discount ? coupon.trim() : undefined,
      });
      router.push(`/dashboard/orders/${order.id}`);
    } catch (e) {
      const code = isApiError(e) ? e.code : null;
      setError({ code: code && BLOCKING.has(code) ? code : null, message: messageFor(e) });
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('checkoutTitle')}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button onClick={submit} loading={submitting} disabled={price === null}>
            {t('createOrder')}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && (error.code ? <BlockingError code={error.code} /> : <Alert tone="danger">{error.message}</Alert>)}
        {currencies.length > 1 && (
          <Field label={t('currency')} hint={t('currencyHint')}>
            <Select
              value={currency}
              onChange={(e) => {
                setCurrency(e.target.value as Currency);
                setDiscount(null);
                setCouponMessage(null);
              }}
            >
              {currencies.map((c) => (
                <option key={c} value={c}>
                  {t(`currencyOption.${c}`)}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <Field label={t('coupon')}>
          <div className="flex gap-2">
            <Input value={coupon} onChange={(e) => setCoupon(e.target.value)} dir="ltr" autoComplete="off" />
            <Button variant="outline" onClick={checkCoupon} loading={checking}>
              {t('applyCoupon')}
            </Button>
          </div>
        </Field>
        {couponMessage && <p className="text-sm text-slate-600">{couponMessage}</p>}
        {price !== null && (
          <div className="rounded-lg bg-slate-50 p-4 text-sm">
            <div className="flex justify-between">
              <span>{t('price')}</span>
              <span>{formatAmount(price, currency, locale)}</span>
            </div>
            {discount && (
              <div className="mt-1 flex justify-between text-emerald-700">
                <span>{t('discount')}</span>
                <span>−{formatMoney(discount, locale)}</span>
              </div>
            )}
            <div className="mt-2 flex justify-between border-t border-slate-200 pt-2 font-semibold">
              <span>{t('total')}</span>
              <span>{formatAmount(Math.max(0, price - (discount?.amount ?? 0)), currency, locale)}</span>
            </div>
          </div>
        )}
        <p className="text-xs text-slate-500">{t('checkoutNote')}</p>
      </div>
    </Modal>
  );
}

function RequestDialog({ service, open, onClose }: { service: ServiceSummary; open: boolean; onClose: () => void }) {
  const t = useTranslations('purchase');
  const router = useRouter();
  const toast = useToast();
  const { messageFor } = useApiError();
  const [message, setMessage] = useState('');
  const [currency, setCurrency] = useState<Currency>('IRR');
  const [submitting, setSubmitting] = useState(false);
  const [fieldError, setFieldError] = useState<string>();
  const [error, setError] = useState<{ code: string | null; message: string } | null>(null);

  async function submit() {
    if (message.trim().length < 10) {
      setFieldError('minLength10');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await requestsApi.create({ service_id: service.id, message: message.trim(), preferred_currency: currency });
      toast.success(t('requestSent'));
      router.push('/dashboard/requests');
    } catch (e) {
      const code = isApiError(e) ? e.code : null;
      setError({ code: code && BLOCKING.has(code) ? code : null, message: messageFor(e) });
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('requestTitle')}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button onClick={submit} loading={submitting}>
            {t('sendRequest')}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="text-sm leading-relaxed text-slate-600">{t('requestIntro')}</p>
        {error && (error.code ? <BlockingError code={error.code} /> : <Alert tone="danger">{error.message}</Alert>)}
        <Field label={t('requestMessage')} error={fieldError} required>
          <Textarea
            value={message}
            onChange={(e) => {
              setMessage(e.target.value);
              setFieldError(undefined);
            }}
            rows={5}
            placeholder={t('requestPlaceholder')}
          />
        </Field>
        <Field label={t('preferredCurrency')}>
          <Select value={currency} onChange={(e) => setCurrency(e.target.value as Currency)}>
            <option value="IRR">{t('currencyOption.IRR')}</option>
            <option value="EUR">{t('currencyOption.EUR')}</option>
          </Select>
        </Field>
      </div>
    </Modal>
  );
}
