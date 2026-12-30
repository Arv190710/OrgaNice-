'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';
import type { VerificationStatus } from '@/lib/types';

const control =
  'mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900';

export function OrganizationVerificationForm({
  organizationId,
  organizationName,
  verifiedStatus,
}: {
  organizationId: string;
  organizationName: string;
  verifiedStatus: VerificationStatus;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [representativeName, setRepresentativeName] = useState('');
  const [representativeRole, setRepresentativeRole] = useState('President / Ketua');
  const [officialEmail, setOfficialEmail] = useState('');
  const [officialPhone, setOfficialPhone] = useState('');
  const [letterheadDocumentUrl, setLetterheadDocumentUrl] = useState('');
  const [letterheadFileName, setLetterheadFileName] = useState('letterhead.pdf');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    setPending(true);
    setError('');
    setMessage('');
    try {
      const response = await fetch(`/api/organizations/${organizationId}/verification`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          representativeName,
          representativeRole,
          officialEmail,
          officialPhone,
          letterheadDocumentUrl,
          letterheadFileName,
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.application?.id) {
        setError(result.error?.message || 'Verification application could not be submitted.');
        return;
      }
      setMessage('Organization verification submitted for Website Admin review.');
      startTransition(() => router.refresh());
    } catch {
      setError('Verification submission service is unavailable.');
    } finally {
      setPending(false);
    }
  }

  return (
    <section
      aria-labelledby="org-verification-submit-heading"
      className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="size-5 text-[#064E3B]" aria-hidden="true" />
          <h2 id="org-verification-submit-heading" className="text-lg font-bold text-[#0C1712]">
            Organization Representation Verification
          </h2>
        </div>
        <span className="rounded-full border border-[#DFE7E0] bg-[#FAFBF8] px-3 py-1 text-xs font-semibold text-[#064E3B]">
          Status: {verifiedStatus}
        </span>
      </div>

      {verifiedStatus === 'VERIFIED' ? (
        <p className="text-sm text-emerald-900">
          {organizationName} has verified institutional representation.
        </p>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <p className="text-sm text-slate-600">
            Submit official representative contact info and a letterhead/appointment document URL for Website Admin approval.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-slate-700">
              Representative name
              <input
                required
                minLength={2}
                maxLength={120}
                value={representativeName}
                onChange={(e) => setRepresentativeName(e.target.value)}
                className={control}
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Representative role
              <input
                required
                minLength={2}
                maxLength={100}
                value={representativeRole}
                onChange={(e) => setRepresentativeRole(e.target.value)}
                className={control}
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Official email
              <input
                required
                type="email"
                maxLength={180}
                value={officialEmail}
                onChange={(e) => setOfficialEmail(e.target.value)}
                className={control}
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Official phone
              <input
                required
                minLength={5}
                maxLength={40}
                value={officialPhone}
                onChange={(e) => setOfficialPhone(e.target.value)}
                className={control}
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700 sm:col-span-2">
              Letterhead / SK document URL (HTTPS)
              <input
                required
                type="url"
                maxLength={1000}
                placeholder="https://..."
                value={letterheadDocumentUrl}
                onChange={(e) => setLetterheadDocumentUrl(e.target.value)}
                className={control}
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700 sm:col-span-2">
              Document filename label
              <input
                required
                minLength={1}
                maxLength={150}
                value={letterheadFileName}
                onChange={(e) => setLetterheadFileName(e.target.value)}
                className={control}
              />
            </label>
          </div>
          {error && (
            <p role="alert" className="text-sm text-rose-800">
              {error}
            </p>
          )}
          {message && (
            <p role="status" className="text-sm text-emerald-900">
              {message}
            </p>
          )}
          <button
            type="submit"
            disabled={pending}
            className="min-h-11 rounded-lg bg-[#064E3B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#043927] disabled:opacity-50"
          >
            {pending ? 'Submitting…' : 'Submit verification request'}
          </button>
        </form>
      )}
    </section>
  );
}
