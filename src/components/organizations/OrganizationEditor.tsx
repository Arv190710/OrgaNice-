'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { organizationDocumentSchema, type OrganizationDocument, type VisibleOrganization } from '@/lib/organizations';
import { useI18n } from '@/lib/i18n';

const field = 'mt-1 min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900';

export function OrganizationEditor({ organization }: { organization: VisibleOrganization }) {
  const { t } = useI18n();
  const isPromotion = organization.orgType === 'PROMOTION';
  const initial: OrganizationDocument = {
    name: organization.name,
    category: organization.category,
    mission: organization.mission,
    vision: organization.vision,
    description: organization.description,
    institutionAffiliation: organization.institutionAffiliation,
    logoUrl: organization.logoUrl,
    coverUrl: organization.coverUrl,
    websiteUrl: organization.websiteUrl,
    openRecruitment: organization.openRecruitment,
  };
  const router = useRouter();
  const [document, setDocument] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [revision, setRevision] = useState(organization.revision);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [conflict, setConflict] = useState(false);

  function update<K extends keyof OrganizationDocument>(key: K, value: OrganizationDocument[K]) {
    setDocument((current) => ({ ...current, [key]: value }));
    setMessage('');
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    setMessage('');
    setConflict(false);
    const parsed = organizationDocumentSchema.safeParse(document);
    if (!parsed.success) {
      setError(`${parsed.error.issues[0].path.join(' · ')}: ${parsed.error.issues[0].message}`);
      return;
    }
    const body = JSON.stringify({ document: parsed.data, expectedRevision: revision });
    if (new TextEncoder().encode(body).length > 24576) {
      setError('These organization details are too large. Shorten the text or URLs before saving.');
      return;
    }
    setPending(true);
    try {
      const response = await fetch(`/api/organizations/${organization.id}/profile`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
      });
      const result = await response.json();
      if (!response.ok || !Number.isInteger(result.organization?.revision)) {
        setConflict(result.error?.code === 'ORGANIZATION_CHANGED');
        throw new Error(result.error?.message || 'The organization could not be saved.');
      }
      setDocument(parsed.data);
      setSaved(parsed.data);
      setRevision(result.organization.revision);
      setMessage(t('orgsFlow.savedProfileMsg'));
      router.refresh();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Unable to save. Please try again.');
    } finally {
      setPending(false);
    }
  }

  function download() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(document, null, 2)], { type: 'application/json' }));
    const anchor = window.document.createElement('a');
    anchor.href = url;
    anchor.download = 'organice-organization-draft.json';
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const inputLabels: Record<'name' | 'category' | 'institutionAffiliation' | 'websiteUrl' | 'logoUrl' | 'coverUrl', string> = {
    name: t('orgsFlow.fieldOrgName'),
    category: t('orgsFlow.fieldCategory'),
    institutionAffiliation: isPromotion ? t('orgsFlow.fieldPromoHub') : t('orgsFlow.fieldInstitution'),
    websiteUrl: t('orgsFlow.fieldWebsiteUrl'),
    logoUrl: t('orgsFlow.fieldLogoUrl'),
    coverUrl: t('orgsFlow.fieldCoverUrl'),
  };

  const textareaMeta: Array<{
    key: 'mission' | 'vision' | 'description';
    label: string;
    hint?: string;
    rows: number;
    max: number;
  }> = [
    {
      key: 'mission',
      label: t('orgsFlow.fieldMission'),
      hint: isPromotion ? t('orgsFlow.promoMissionHint') : undefined,
      rows: 3,
      max: 2000,
    },
    {
      key: 'vision',
      label: t('orgsFlow.fieldVision'),
      hint: isPromotion ? t('orgsFlow.promoVisionHint') : undefined,
      rows: 3,
      max: 2000,
    },
    {
      key: 'description',
      label: t('orgsFlow.fieldDescription'),
      hint: isPromotion ? t('orgsFlow.promoDescriptionHint') : undefined,
      rows: 5,
      max: 6000,
    },
  ];

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <div className="space-y-1">
        <h2 className="text-lg font-bold text-[#0F1F18]">
          {isPromotion ? t('orgsFlow.promoProfileEditorTitle') : t('orgsFlow.orgProfileEditorTitle')}
        </h2>
        <p className="text-sm text-slate-600">
          {isPromotion ? t('orgsFlow.promoProfileEditorDesc') : t('orgsFlow.orgProfileEditorDesc')}
        </p>
      </div>

      <fieldset disabled={pending} className="min-w-0 space-y-4 disabled:opacity-70">
        <div className="grid gap-4 sm:grid-cols-2 [&>label]:min-w-0">
          {(['name', 'category', 'institutionAffiliation', 'websiteUrl', 'logoUrl', 'coverUrl'] as const).map((key) => (
            <label key={key} className="text-sm font-semibold">
              {inputLabels[key]}
              <input
                required={key === 'name' || key === 'category'}
                type={key.endsWith('Url') ? 'url' : 'text'}
                maxLength={key.endsWith('Url') ? 1000 : key === 'institutionAffiliation' ? 150 : 100}
                value={document[key]}
                onChange={(event) => update(key, event.target.value)}
                className={field}
              />
            </label>
          ))}
        </div>

        {textareaMeta.map(({ key, label, hint, rows, max }) => (
          <label key={key} className="block text-sm font-semibold">
            {label}
            {hint && <span className="mt-0.5 block text-xs font-normal text-[#475B50]">{hint}</span>}
            <textarea
              rows={rows}
              maxLength={max}
              value={document[key]}
              onChange={(event) => update(key, event.target.value)}
              className={field}
            />
          </label>
        ))}

        <label className="flex min-h-11 items-start gap-3 text-sm font-semibold">
          <input
            type="checkbox"
            checked={document.openRecruitment}
            onChange={(event) => update('openRecruitment', event.target.checked)}
            className="mt-1 size-5 shrink-0"
          />
          <span>
            {t('orgsFlow.openRecruitmentLabel')}
            <span className="mt-1 block font-normal text-slate-600">{t('orgsFlow.openRecruitmentHelp')}</span>
          </span>
        </label>

        <p className="text-xs text-slate-600">{t('orgsFlow.imageUrlsNote')}</p>

        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            className="min-h-11 rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {pending ? t('orgsFlow.savingProfile') : t('orgsFlow.saveOrgProfile')}
          </button>
          <button
            type="button"
            onClick={() => {
              setDocument(saved);
              setError('');
              setMessage(t('orgsFlow.resetUnsaved'));
            }}
            className="min-h-11 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold"
          >
            {t('orgsFlow.resetUnsaved')}
          </button>
        </div>
      </fieldset>

      {message && (
        <p role="status" className="text-sm text-emerald-900">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-rose-800">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={download}
          className="min-h-11 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold"
        >
          {t('orgsFlow.downloadOrgDraft')}
        </button>
        {conflict && (
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="min-h-11 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold"
          >
            {t('orgsFlow.reloadLatestOrg')}
          </button>
        )}
      </div>
    </form>
  );
}
