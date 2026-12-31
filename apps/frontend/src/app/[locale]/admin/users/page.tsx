'use client';

import { useTranslations } from 'next-intl';
import { AdminResource } from '@/components/admin/AdminResource';
import { useEnumOptions } from '@/components/admin/shared';
import { Badge } from '@/components/ui/display';
import { ROLES, type AdminUser } from '@/lib/api/types';
import { formatDate } from '@/lib/format';
import { useAppLocale } from '@/lib/hooks';

type Row = AdminUser & Record<string, unknown>;

export default function AdminUsersPage() {
  const t = useTranslations('admin.users');
  const role = useTranslations('enums.role');
  const locale = useAppLocale();
  const roleOptions = useEnumOptions('role', ROLES);

  return (
    <AdminResource<Row>
      endpoint="/admin/users"
      title={t('title')}
      description={t('description')}
      canDelete={false}
      updateMethod="PATCH"
      fetchDetail
      formSize="md"
      defaults={{ roles: ['student'] }}
      filters={[{ name: 'role', label: t('role'), options: roleOptions }]}
      columns={[
        {
          key: 'name',
          header: t('name'),
          cell: (u) => (
            <div>
              <bdi className={u.anonymized_at ? 'text-slate-400 line-through' : undefined}>{u.full_name}</bdi>
              <div className="text-xs text-slate-500" dir="ltr">
                {u.email}
              </div>
            </div>
          ),
        },
        {
          key: 'roles',
          header: t('roles'),
          cell: (u) => (
            <div className="flex flex-wrap gap-1">
              {u.roles.map((r) => (
                <Badge key={r} tone={r === 'admin' ? 'gold' : r === 'mentor' ? 'info' : 'neutral'}>
                  {role(r)}
                </Badge>
              ))}
            </div>
          ),
        },
        {
          key: 'state',
          header: t('state'),
          cell: (u) => (
            <div className="flex flex-wrap gap-1">
              {u.anonymized_at ? (
                <Badge tone="neutral">{t('anonymized')}</Badge>
              ) : !u.is_active ? (
                <Badge tone="danger">{t('inactive')}</Badge>
              ) : (
                <Badge tone="success">{t('active')}</Badge>
              )}
              {!u.email_verified && !u.anonymized_at && <Badge tone="warning">{t('unverified')}</Badge>}
            </div>
          ),
        },
        { key: 'created', header: t('created'), cell: (u) => formatDate(u.created_at, locale) },
        { key: 'lastLogin', header: t('lastLogin'), cell: (u) => formatDate(u.last_login_at, locale) || '—' },
      ]}
      fields={(item) =>
        item
          ? [
              { type: 'text', name: 'full_name', label: t('name'), required: true, wide: true },
              { type: 'text', name: 'phone', label: t('phone'), dir: 'ltr', wide: true },
              { type: 'multiselect', name: 'roles', label: t('roles'), required: true, options: roleOptions, wide: true },
              { type: 'checkbox', name: 'is_active', label: t('isActive'), wide: true },
            ]
          : [
              { type: 'email', name: 'email', label: t('email'), required: true, wide: true },
              { type: 'text', name: 'full_name', label: t('name'), required: true, wide: true },
              { type: 'password', name: 'password', label: t('password'), required: true, hint: t('passwordHint'), wide: true },
              { type: 'multiselect', name: 'roles', label: t('roles'), required: true, options: roleOptions, wide: true },
            ]
      }
    />
  );
}
