'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Alert, Card, CardBody, CardHeader, PageHeader } from '@/components/ui/display';
import { Field } from '@/components/ui/Field';
import { Select } from '@/components/ui/inputs';
import { API_BASE, apiFetch, refreshSession } from '@/lib/api/client';
import { IMPORT_ENTITIES, type ImportEntity, type ImportResult } from '@/lib/api/types';
import { formatNumber } from '@/lib/format';
import { useAppLocale } from '@/lib/hooks';
import { useApiError } from '@/lib/useApiError';

/** CSV import: download template → dry run (validate) → apply. */
export default function AdminImportPage() {
  const t = useTranslations('admin.import');
  const locale = useAppLocale();
  const { messageFor } = useApiError();
  const [entity, setEntity] = useState<ImportEntity>('universities');
  const [file, setFile] = useState<File | null>(null);
  const [fileKey, setFileKey] = useState(0);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [applied, setApplied] = useState(false);
  const [busy, setBusy] = useState<'dry' | 'apply' | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(dryRun: boolean) {
    if (!file) return;
    setBusy(dryRun ? 'dry' : 'apply');
    setError(null);
    try {
      const form = new FormData();
      form.set('file', file);
      const res = await apiFetch<ImportResult>(`/admin/import/${entity}`, {
        method: 'POST',
        form,
        query: { dry_run: dryRun ? 'true' : 'false' },
      });
      setResult(res);
      setApplied(!dryRun);
    } catch (e) {
      setError(messageFor(e));
    } finally {
      setBusy(null);
    }
  }

  /** Fetches the CSV (refreshing an expired session once) and saves it via a temporary object URL. */
  async function downloadTemplate() {
    setError(null);
    const url = `${API_BASE}/admin/import/${entity}/template`;
    try {
      let res = await fetch(url, { credentials: 'include' });
      if (res.status === 401 && (await refreshSession())) res = await fetch(url, { credentials: 'include' });
      if (!res.ok) throw new Error(String(res.status));
      const href = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = href;
      a.download = `${entity}-template.csv`;
      a.click();
      URL.revokeObjectURL(href);
    } catch {
      setError(t('templateFailed'));
    }
  }

  function reset() {
    setFile(null);
    setFileKey((k) => k + 1);
    setResult(null);
    setApplied(false);
    setError(null);
  }

  const canApply = result !== null && result.dry_run && result.errors.length === 0 && result.created + result.updated > 0;

  return (
    <div className="max-w-4xl">
      <PageHeader title={t('title')} description={t('description')} />
      <Card>
        <CardHeader title={t('step1')} description={t('step1Text')} />
        <CardBody className="flex flex-wrap items-end gap-4">
          <Field label={t('entity')}>
            <Select
              value={entity}
              onChange={(e) => {
                setEntity(e.target.value as ImportEntity);
                reset();
              }}
            >
              {IMPORT_ENTITIES.map((x) => (
                <option key={x} value={x}>
                  {t(`entities.${x}`)}
                </option>
              ))}
            </Select>
          </Field>
          <Button variant="outline" onClick={() => void downloadTemplate()}>
            {t('downloadTemplate')}
          </Button>
        </CardBody>
      </Card>

      <Card className="mt-6">
        <CardHeader title={t('step2')} description={t('step2Text')} />
        <CardBody className="space-y-4">
          <Field label={t('file')} hint={t('fileHint')}>
            <input
              key={fileKey}
              type="file"
              accept=".csv,text/csv"
              className="block text-sm"
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null);
                setResult(null);
                setApplied(false);
              }}
            />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => void run(true)} disabled={!file || busy !== null} loading={busy === 'dry'}>
              {t('dryRun')}
            </Button>
            <Button variant="gold" onClick={() => void run(false)} disabled={!canApply || busy !== null} loading={busy === 'apply'}>
              {t('apply')}
            </Button>
          </div>
          {error && <Alert tone="danger">{error}</Alert>}
        </CardBody>
      </Card>

      {result && (
        <Card className="mt-6">
          <CardHeader title={applied ? t('appliedTitle') : t('dryRunTitle')} />
          <CardBody className="space-y-4">
            <Alert tone={result.errors.length ? 'warning' : 'success'}>
              {t(applied ? 'appliedSummary' : 'dryRunSummary', {
                created: formatNumber(result.created, locale),
                updated: formatNumber(result.updated, locale),
                errors: formatNumber(result.errors.length, locale),
              })}
            </Alert>
            {result.dry_run && result.errors.length > 0 && <p className="text-sm text-slate-600">{t('fixErrors')}</p>}
            {result.errors.length > 0 && (
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="min-w-full text-sm">
                  <thead className="bg-slate-50 text-xs text-slate-600">
                    <tr>
                      <th scope="col" className="px-3 py-2 text-start">{t('row')}</th>
                      <th scope="col" className="px-3 py-2 text-start">{t('column')}</th>
                      <th scope="col" className="px-3 py-2 text-start">{t('error')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {result.errors.map((e, i) => (
                      <tr key={i}>
                        <td className="px-3 py-2">{formatNumber(e.row, locale)}</td>
                        <td className="px-3 py-2" dir="ltr">
                          <code>{e.field}</code>
                        </td>
                        <td className="px-3 py-2" dir="ltr">
                          {e.message}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {applied && (
              <Button variant="outline" onClick={reset}>
                {t('another')}
              </Button>
            )}
          </CardBody>
        </Card>
      )}
    </div>
  );
}
