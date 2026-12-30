'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, FileText, HelpCircle, XCircle } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { type PlatformVerificationQueueItem } from '@/lib/personal-verification';
import { LocalizedDateTime, LocalizedVerificationStatus } from '@/components/ui/LocalizedLabels';

export function PlatformVerificationQueue({
  items,
}: {
  items: PlatformVerificationQueueItem[];
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [refreshing, startTransition] = useTransition();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function decide(
    item: PlatformVerificationQueueItem,
    decision: 'VERIFIED' | 'NEEDS_INFO' | 'REJECTED'
  ) {
    if (pendingId || refreshing) return;
    const note = (notes[item.id] || '').trim();
    if (!note) {
      setError(t('verificationFlow.queueNoteRequired'));
      return;
    }

    setPendingId(item.id);
    setError('');
    setMessage('');
    try {
      const response = await fetch(`/api/personal-verification/${item.id}/decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          decision,
          notes: note,
          expectedRevision: item.revision,
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.application?.id) {
        throw new Error(result.error?.message || t('verificationFlow.queueSaveFailed'));
      }
      setMessage(
        t('verificationFlow.queueDecisionSaved', {
          decision: t(`labels.verificationStatus.${decision}`),
          name: item.accountName,
        })
      );
      startTransition(() => router.refresh());
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : t('verificationFlow.queueSaveFailed'));
    } finally {
      setPendingId(null);
    }
  }

  return (
    <div className="space-y-4">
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

      {items.length === 0 ? (
        <p className="rounded-2xl border border-[rgba(4,57,39,0.14)] bg-white p-6 text-sm text-[#4B5E54]">
          {t('verificationFlow.noMatchingSubmissions')}
        </p>
      ) : (
        <ul className="space-y-4" aria-label={t('verificationFlow.queueListAria')}>
          {items.map((item) => {
            const busy = pendingId === item.id || refreshing;
            const reviewable = item.status === 'PENDING' || item.status === 'NEEDS_INFO';
            return (
              <li
                key={item.id}
                className="rounded-2xl border border-[rgba(4,57,39,0.14)] bg-white p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <h2 className="text-lg font-bold text-[#0C1712] break-words">
                      {item.legalName}{' '}
                      <span className="text-sm font-normal text-[#4B5E54]">
                        (@{item.accountHandle})
                      </span>
                    </h2>
                    <p className="text-sm text-[#4B5E54]">
                      {item.affiliationLabel} · {item.affiliationRole}
                    </p>
                  </div>
                  <span className="rounded-full border border-[rgba(4,57,39,0.16)] bg-[#FAFBF8] px-3 py-1 text-xs font-semibold text-[#043927]">
                    <LocalizedVerificationStatus status={item.status} />
                  </span>
                </div>

                {item.evidenceSummary && (
                  <p className="rounded-xl border border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] p-3 text-sm text-[#0C1712] whitespace-pre-wrap break-words">
                    {item.evidenceSummary}
                  </p>
                )}

                <div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#4B5E54]">
                    {t('verificationFlow.queueFilesHeading', { count: item.documents.length })}
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {item.documents.map((doc) => (
                      <a
                        key={doc.id}
                        href={`/api/personal-verification/documents/${doc.id}`}
                        className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[rgba(4,57,39,0.2)] bg-[#FAFBF8] px-3 py-2 text-xs font-semibold text-[#043927] hover:bg-[#EBF0EC]"
                      >
                        <FileText className="size-4 shrink-0" aria-hidden="true" />
                        <span>{doc.fileName}</span>
                      </a>
                    ))}
                  </div>
                </div>

                {reviewable && (
                  <div className="space-y-3 border-t border-[rgba(4,57,39,0.12)] pt-4">
                    <label className="block text-sm font-semibold text-[#0C1712]">
                      {t('verificationFlow.decisionNoteLabel')}
                      <textarea
                        rows={2}
                        maxLength={2000}
                        value={notes[item.id] || ''}
                        disabled={busy}
                        onChange={(event) =>
                          setNotes((current) => ({ ...current, [item.id]: event.target.value }))
                        }
                        placeholder={t('verificationFlow.queueNotePlaceholder')}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
                      />
                    </label>
                    <div className="flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void decide(item, 'VERIFIED')}
                        className="btn-tactile inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[#043927] px-4 py-2 text-sm font-semibold text-white hover:bg-[#064E3B] disabled:opacity-50"
                      >
                        <CheckCircle2 className="size-4" aria-hidden="true" />
                        <span>{t('verificationFlow.approveBtn')}</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void decide(item, 'NEEDS_INFO')}
                        className="btn-tactile inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-950 hover:bg-amber-100 disabled:opacity-50"
                      >
                        <HelpCircle className="size-4" aria-hidden="true" />
                        <span>{t('verificationFlow.needsInfoBtn')}</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void decide(item, 'REJECTED')}
                        className="btn-tactile inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-4 py-2 text-sm font-semibold text-rose-800 hover:bg-rose-50 disabled:opacity-50"
                      >
                        <XCircle className="size-4" aria-hidden="true" />
                        <span>{t('verificationFlow.rejectBtn')}</span>
                      </button>
                    </div>
                  </div>
                )}

                {item.history.length > 0 && (
                  <details className="rounded-xl border border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] p-3">
                    <summary className="cursor-pointer text-xs font-semibold text-[#043927]">
                      {t('verificationFlow.queueAuditHeading', { count: item.history.length })}
                    </summary>
                    <ol className="mt-2 space-y-2 text-xs text-[#4B5E54]">
                      {item.history.map((h) => (
                        <li key={h.id}>
                          <strong className="text-[#0C1712]">
                            <LocalizedVerificationStatus status={h.previousStatus} /> →{' '}
                            <LocalizedVerificationStatus status={h.status} />
                          </strong>{' '}
                          {t('verificationFlow.queueAuditBy', { actor: h.reviewerLabel })}: {h.notes} (
                          <LocalizedDateTime value={h.createdAt} />)
                        </li>
                      ))}
                    </ol>
                  </details>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
