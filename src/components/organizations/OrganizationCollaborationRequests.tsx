'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Clock, Megaphone, XCircle } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import type { OrganizationCollaborationRequest } from '@/lib/partners';
import { PersonalVerifiedBadge, PromoterOrgTag } from '@/components/ui/IdentityBadges';
import { LocalizedProposalType } from '@/components/ui/LocalizedLabels';

export function OrganizationCollaborationRequests({
  organizationName,
  requests,
}: {
  organizationName: string;
  requests: OrganizationCollaborationRequest[];
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [refreshing, startTransition] = useTransition();
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function decide(
    request: OrganizationCollaborationRequest,
    decision: 'ACCEPTED' | 'DECLINED'
  ) {
    if (pendingId || refreshing) return;
    setPendingId(request.id);
    setError('');
    setMessage('');
    try {
      const response = await fetch(`/api/collaborations/${request.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          decision,
          notes: notes[request.id] || '',
          expectedRevision: request.revision,
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.request?.id) {
        throw new Error(result.error?.message || t('orgsFlow.collabSaveErr'));
      }
      setMessage(
        decision === 'ACCEPTED'
          ? t('orgsFlow.collabAcceptedMsg')
          : t('orgsFlow.collabDeclinedMsg')
      );
      startTransition(() => router.refresh());
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : t('orgsFlow.collabSaveErr'));
    } finally {
      setPendingId(null);
    }
  }

  const pending = requests.filter((item) => item.status === 'PENDING');
  const history = requests.filter((item) => item.status !== 'PENDING');

  return (
    <section
      aria-labelledby="org-collaboration-requests-heading"
      className="rounded-2xl border border-[rgba(4,57,39,0.14)] bg-white p-5 sm:p-6 space-y-4"
    >
      <div className="space-y-1">
        <h2
          id="org-collaboration-requests-heading"
          className="flex items-center gap-2 text-lg font-bold text-[#0C1712]"
        >
          <Megaphone className="size-5 shrink-0 text-[#043927]" aria-hidden="true" />
          <span className="min-w-0 [overflow-wrap:anywhere]">
            {t('orgsFlow.collabTitle', { name: organizationName })}
          </span>
        </h2>
        <p className="text-sm text-[#4B5E54]">
          {t('orgsFlow.collabDesc')}
        </p>
      </div>

      {message && (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-950">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">
          {error}
        </p>
      )}

      {pending.length > 0 ? (
        <ul className="space-y-3" aria-label={t('orgsFlow.collabPendingListAria')}>
          {pending.map((item) => {
            const busy = pendingId === item.id || refreshing;
            return (
              <li
                key={item.id}
                className="rounded-xl border border-[rgba(4,57,39,0.16)] bg-[#FAFBF8] p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1 min-w-0">
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-950">
                      <Clock className="size-3.5" aria-hidden="true" />
                      <span>
                        {t('orgsFlow.collabPendingLabel')} · <LocalizedProposalType proposalType={item.proposalType} />
                      </span>
                    </span>
                    <h3 className="text-base font-bold text-[#0C1712] break-words">{item.title}</h3>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#4B5E54]">
                      <span>{t('orgsFlow.collabFromPrefix', { name: item.promoterName })}</span>
                      <PersonalVerifiedBadge verified={item.promoterPersonalVerified} />
                      {item.promoterOrgName && (
                        <PromoterOrgTag
                          isPromoter
                          organizationName={item.promoterOrgName}
                          organizationSlug={item.promoterOrgSlug}
                        />
                      )}
                      {item.targetMemberName && (
                        <span>{t('orgsFlow.collabDirectedTo', { name: item.targetMemberName })}</span>
                      )}
                    </div>
                  </div>
                </div>

                <p className="whitespace-pre-wrap break-words rounded-lg border border-[rgba(4,57,39,0.1)] bg-white p-3 text-sm text-[#0C1712]">
                  {item.message}
                </p>

                <label className="block text-xs font-semibold text-[#0C1712]">
                  {t('orgsFlow.collabResponseNote')}
                  <input
                    type="text"
                    maxLength={1000}
                    value={notes[item.id] || ''}
                    disabled={busy}
                    onChange={(event) =>
                      setNotes((current) => ({ ...current, [item.id]: event.target.value }))
                    }
                    placeholder={t('orgsFlow.collabResponsePlaceholder')}
                    className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0C1712]"
                  />
                </label>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void decide(item, 'ACCEPTED')}
                    className="btn-tactile inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[#043927] px-4 py-2 text-sm font-semibold text-white hover:bg-[#064E3B] disabled:opacity-50"
                  >
                    <CheckCircle2 className="size-4" aria-hidden="true" />
                    <span>{pendingId === item.id ? t('orgsFlow.saving') : t('orgsFlow.collabAcceptBtn')}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void decide(item, 'DECLINED')}
                    className="btn-tactile inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-[#0C1712] hover:bg-slate-50 disabled:opacity-50"
                  >
                    <XCircle className="size-4 text-rose-700" aria-hidden="true" />
                    <span>{t('orgsFlow.collabDeclineBtn')}</span>
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="rounded-xl border border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] p-4 text-sm text-[#4B5E54]">
          {t('orgsFlow.collabEmpty')}
        </p>
      )}

      {history.length > 0 && (
        <div className="space-y-2 border-t border-[rgba(4,57,39,0.12)] pt-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#4B5E54]">
            {t('orgsFlow.collabPreviousHeading', { count: history.length })}
          </h3>
          <ul className="space-y-2">
            {history.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[rgba(4,57,39,0.1)] bg-[#FAFBF8] px-4 py-3 text-xs"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="font-semibold text-[#0C1712] break-words">{item.title}</p>
                  <p className="text-[#4B5E54]">
                    {item.promoterName}
                    {item.promoterOrgName ? ` · ${item.promoterOrgName}` : ''}
                    {item.reviewNotes ? ` · ${t('orgsFlow.collabNoteInline', { notes: item.reviewNotes })}` : ''}
                  </p>
                </div>
                <span
                  className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${
                    item.status === 'ACCEPTED'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                      : 'border-slate-200 bg-slate-100 text-slate-700'
                  }`}
                >
                  {t(`labels.collaborationStatus.${item.status}`)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
