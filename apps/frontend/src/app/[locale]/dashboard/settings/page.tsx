'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Card, CardBody, CardHeader, PageHeader } from '@/components/ui/display';
import { Field } from '@/components/ui/Field';
import { Input, Select } from '@/components/ui/inputs';
import { useToast } from '@/components/ui/Toast';
import { useRouter } from '@/i18n/navigation';
import { authApi } from '@/lib/api/endpoints';
import type { Locale } from '@/lib/api/types';
import { useAuth } from '@/lib/auth';
import { useApiError } from '@/lib/useApiError';
import { passwordSchema } from '@/lib/validation';

const passwordForm = z
  .object({ current_password: z.string().min(1, 'required'), new_password: passwordSchema, confirm: z.string() })
  .refine((v) => v.new_password === v.confirm, { path: ['confirm'], message: 'passwordMismatch' });
type PasswordValues = z.infer<typeof passwordForm>;

export default function SettingsPage() {
  const t = useTranslations('settings');
  const { user, setUser } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const { toastError, messageFor } = useApiError();
  const [deleting, setDeleting] = useState(false);

  const account = useForm<{ full_name: string; phone: string; locale: Locale }>({
    values: { full_name: user?.full_name ?? '', phone: user?.phone ?? '', locale: user?.locale ?? 'fa' },
  });
  const saveAccount = useMutation({
    mutationFn: (v: { full_name: string; phone: string; locale: Locale }) =>
      authApi.updateMe({ full_name: v.full_name.trim(), phone: v.phone.trim() || null, locale: v.locale }),
    onSuccess: (u) => {
      setUser(u);
      toast.success(t('saved'));
    },
    onError: toastError,
  });

  const pwd = useForm<PasswordValues>({ resolver: zodResolver(passwordForm) });
  const [pwdError, setPwdError] = useState<string | null>(null);
  const changePassword = useMutation({
    mutationFn: (v: PasswordValues) => authApi.changePassword(v.current_password, v.new_password),
    onSuccess: () => {
      pwd.reset();
      setPwdError(null);
      toast.success(t('passwordChanged'));
    },
    onError: (e) => setPwdError(messageFor(e)),
  });

  const requestDeletion = useMutation({
    mutationFn: (reason: string) => authApi.requestDeletion(reason || undefined),
    onSuccess: () => {
      setDeleting(false);
      toast.success(t('deletionRequested'));
      router.refresh();
    },
    onError: toastError,
  });

  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader title={t('title')} />

      <Card>
        <CardHeader title={t('accountTitle')} description={user?.email} />
        <CardBody>
          <form className="space-y-4" noValidate onSubmit={account.handleSubmit((v) => saveAccount.mutate(v))}>
            <Field label={t('fullName')} error={account.formState.errors.full_name?.message} required>
              <Input {...account.register('full_name', { required: 'required' })} />
            </Field>
            <Field label={t('phone')}>
              <Input type="tel" {...account.register('phone')} />
            </Field>
            <Field label={t('language')} hint={t('languageHint')}>
              <Select {...account.register('locale')}>
                <option value="fa">فارسی</option>
                <option value="en">English</option>
              </Select>
            </Field>
            <Button type="submit" loading={saveAccount.isPending}>
              {t('save')}
            </Button>
          </form>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title={t('passwordTitle')} />
        <CardBody>
          <form className="space-y-4" noValidate onSubmit={pwd.handleSubmit((v) => changePassword.mutate(v))}>
            {pwdError && <p className="text-sm text-red-700" role="alert">{pwdError}</p>}
            <Field label={t('currentPassword')} error={pwd.formState.errors.current_password?.message} required>
              <Input type="password" autoComplete="current-password" {...pwd.register('current_password')} />
            </Field>
            <Field label={t('newPassword')} error={pwd.formState.errors.new_password?.message} required>
              <Input type="password" autoComplete="new-password" {...pwd.register('new_password')} />
            </Field>
            <Field label={t('confirmPassword')} error={pwd.formState.errors.confirm?.message} required>
              <Input type="password" autoComplete="new-password" {...pwd.register('confirm')} />
            </Field>
            <Button type="submit" loading={changePassword.isPending}>
              {t('changePassword')}
            </Button>
          </form>
        </CardBody>
      </Card>

      <Card className="border-red-200">
        <CardHeader title={t('deleteTitle')} description={t('deleteDescription')} />
        <CardBody>
          <Button variant="danger" onClick={() => setDeleting(true)}>
            {t('requestDeletion')}
          </Button>
        </CardBody>
      </Card>

      <ConfirmDialog
        open={deleting}
        onClose={() => setDeleting(false)}
        title={t('deleteTitle')}
        description={t('deleteConfirm')}
        tone="danger"
        withNote={t('deleteReason')}
        confirmLabel={t('requestDeletion')}
        loading={requestDeletion.isPending}
        onConfirm={(reason) => requestDeletion.mutate(reason)}
      />
    </div>
  );
}
