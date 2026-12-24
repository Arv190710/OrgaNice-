'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { FileText, Lock, ShieldCheck, Upload } from 'lucide-react';
import {
  personalVerificationStatusLabel,
  type OwnPersonalVerificationState,
} from '@/lib/personal-verification';
import { PersonalVerifiedBadge } from '@/components/ui/IdentityBadges';

export function PersonalVerificationPanel({
  initialState,
}: {
  initialState: OwnPersonalVerificationState;
}) {
  const router = useRouter();
  const [refreshing, startTransition] = useTransition();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const app = initialState.application;
  const [legalName, setLegalName] = useState(app?.legalName || '');
  const [affiliationLabel, setAffiliationLabel] = useState(app?.affiliationLabel || '');
  const [affiliationRole, setAffiliationRole] = useState(app?.affiliationRole || '');
  const [evidenceSummary, setEvidenceSummary] = useState(app?.evidenceSummary || '');
  const [files, setFiles] = useState<File[]>([]);

  const canSubmit = !app || app.status === 'NEEDS_INFO' || app.status === 'REJECTED';

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || refreshing || !canSubmit) return;
    setError('');
    setMessage('');

    if (files.length < 1 || files.length > 3) {
      setError('Attach between 1 and 3 private evidence documents (PDF, PNG, JPEG, or WebP).');
      return;
    }

    const body = new FormData();
    body.set('legalName', legalName);
    body.set('affiliationLabel', affiliationLabel);
    body.set('affiliationRole', affiliationRole);
    body.set('evidenceSummary', evidenceSummary);
    for (const file of files) {
      body.append('documents', file);
    }

    setPending(true);
    try {
      const response = await fetch('/api/personal-verification', {
        method: 'POST',
        body,
      });
      const result = await response.json();
      if (!response.ok || !result.application?.id) {
        throw new Error(result.error?.message || 'Verification submission could not be saved.');
      }
      setFiles([]);
      setMessage('Private identity and affiliation evidence submitted for platform administrator review.');
      startTransition(() => router.refresh());
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Unable to submit verification.');
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[rgba(4,57,39,0.14)] bg-white p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-[#0C1712]">Verification status</h2>
              <PersonalVerifiedBadge verified={initialState.isPersonalVerified} showDescription />
            </div>
            <p className="text-sm text-[#4B5E54]">
              Current state:{' '}
              <strong className="font-semibold text-[#0C1712]">
                {personalVerificationStatusLabel(app?.status)}
              </strong>
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(4,57,39,0.16)] bg-[#FAFBF8] px-3 py-1 text-xs font-semibold text-[#043927]">
            <Lock className="size-3.5" aria-hidden="true" />
            <span>Private evidence only</span>
          </span>
        </div>

        <p className="text-sm text-[#4B5E54]">
          Personal identity verification is independent from organization representation verification. Uploaded evidence documents are never published on your profile, indexed in search, or exposed to other organizations. Only explicitly assigned platform administrators can review submissions.
        </p>

        {app?.reviewerNotes && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-1">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-950">
              Reviewer note
            </p>
            <p className="text-sm text-amber-950 whitespace-pre-wrap break-words">{app.reviewerNotes}</p>
          </div>
        )}

        {initialState.documents.length > 0 && (
          <div className="space-y-2 border-t border-[rgba(4,57,39,0.12)] pt-4">
            <h3 className="text-sm font-bold text-[#0C1712]">Your uploaded private documents</h3>
            <ul className="space-y-2">
              {initialState.documents.map((doc) => (
                <li
                  key={doc.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] px-3.5 py-2.5 text-sm"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <FileText className="size-4 shrink-0 text-[#043927]" aria-hidden="true" />
                    <span className="truncate font-medium text-[#0C1712]">{doc.fileName}</span>
                    <span className="text-xs text-[#4B5E54]">
                      ({Math.max(1, Math.round(doc.sizeBytes / 1024))} KB)
                    </span>
                  </span>
                  <a
                    href={`/api/personal-verification/documents/${doc.id}`}
                    className="inline-flex min-h-11 items-center rounded-lg border border-[rgba(4,57,39,0.2)] bg-white px-3 py-1.5 text-xs font-semibold text-[#043927] hover:bg-[#EBF0EC]"
                  >
                    Download private file
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {canSubmit ? (
        <form
          onSubmit={submit}
          aria-labelledby="personal-verification-form-heading"
          className="rounded-2xl border border-[rgba(4,57,39,0.14)] bg-white p-5 sm:p-6 space-y-4"
        >
          <div className="space-y-1">
            <h2
              id="personal-verification-form-heading"
              className="flex items-center gap-2 text-lg font-bold text-[#0C1712]"
            >
              <ShieldCheck className="size-5 text-[#043927]" aria-hidden="true" />
              <span>
                {app?.status === 'NEEDS_INFO'
                  ? 'Provide requested verification evidence'
                  : app?.status === 'REJECTED'
                  ? 'Submit a new verification application'
                  : 'Submit personal identity & affiliation evidence'}
              </span>
            </h2>
            <p className="text-sm text-[#4B5E54]">
              Attach 1 to 3 private documents (PDF, PNG, JPEG, or WebP, up to 2 MB each) confirming your identity and campus or community affiliation.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="pv-legal-name" className="block text-sm font-semibold text-[#0C1712]">
                Legal full name
              </label>
              <input
                id="pv-legal-name"
                required
                minLength={2}
                maxLength={120}
                value={legalName}
                onChange={(event) => setLegalName(event.target.value)}
                className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="pv-affiliation" className="block text-sm font-semibold text-[#0C1712]">
                Institution or organization affiliation
              </label>
              <input
                id="pv-affiliation"
                required
                minLength={2}
                maxLength={150}
                value={affiliationLabel}
                onChange={(event) => setAffiliationLabel(event.target.value)}
                placeholder="Universitas Indonesia / Civic Collective"
                className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="pv-role" className="block text-sm font-semibold text-[#0C1712]">
              Affiliation role or title
            </label>
            <input
              id="pv-role"
              required
              minLength={2}
              maxLength={100}
              value={affiliationRole}
              onChange={(event) => setAffiliationRole(event.target.value)}
              placeholder="Student coordinator / Community organizer"
              className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="pv-summary" className="block text-sm font-semibold text-[#0C1712]">
              Context for reviewer (optional)
            </label>
            <textarea
              id="pv-summary"
              rows={3}
              maxLength={1500}
              value={evidenceSummary}
              onChange={(event) => setEvidenceSummary(event.target.value)}
              placeholder="Describe the attached document(s), such as student card, appointment letter, or official ID."
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="pv-documents" className="block text-sm font-semibold text-[#0C1712]">
              Private evidence documents (1 to 3 files)
            </label>
            <div className="mt-1.5 rounded-xl border border-dashed border-[rgba(4,57,39,0.28)] bg-[#FAFBF8] p-4">
              <input
                id="pv-documents"
                type="file"
                multiple
                accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp"
                onChange={(event) => setFiles(Array.from(event.target.files || []))}
                className="block w-full text-sm text-[#0C1712] file:mr-4 file:min-h-11 file:rounded-lg file:border file:border-[rgba(4,57,39,0.24)] file:bg-white file:px-4 file:py-2 file:text-sm file:font-semibold file:text-[#043927]"
              />
              {files.length > 0 && (
                <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-[#043927]">
                  <Upload className="size-3.5" aria-hidden="true" />
                  <span>{files.length} file(s) selected for private upload</span>
                </p>
              )}
            </div>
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

          <button
            type="submit"
            disabled={pending || refreshing}
            className="btn-tactile min-h-11 rounded-xl bg-[#043927] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#064E3B] disabled:opacity-50"
          >
            {pending ? 'Uploading private evidence...' : 'Submit verification application'}
          </button>
        </form>
      ) : (
        <section className="rounded-2xl border border-[rgba(4,57,39,0.14)] bg-white p-5 text-sm text-[#4B5E54]">
          {app?.status === 'VERIFIED'
            ? 'Your personal identity verification is approved. A green verified check appears beside your name across OrgaNice.'
            : 'Your application is currently pending review by an assigned platform administrator.'}
        </section>
      )}

      <section
        aria-labelledby="pv-history-heading"
        className="rounded-2xl border border-[rgba(4,57,39,0.14)] bg-white p-5 sm:p-6 space-y-3"
      >
        <h2 id="pv-history-heading" className="text-lg font-bold text-[#0C1712]">
          Auditable Decision History
        </h2>
        {initialState.history.length === 0 ? (
          <p className="text-sm text-[#4B5E54]">No verification events recorded yet.</p>
        ) : (
          <ol className="space-y-2.5">
            {initialState.history.map((entry) => (
              <li
                key={entry.id}
                className="rounded-xl border border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] p-3.5 text-sm space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[#0C1712]">
                    {entry.previousStatus} to {entry.status}
                  </span>
                  <span className="text-xs text-[#4B5E54]">{entry.reviewerLabel}</span>
                </div>
                <p className="text-[#4B5E54] whitespace-pre-wrap break-words">{entry.notes}</p>
                <time dateTime={entry.createdAt} className="block font-mono text-xs text-[#4B5E54]">
                  {entry.createdAt}
                </time>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
