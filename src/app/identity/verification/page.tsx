import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getPublicSupabaseConfig } from '@/lib/auth/config';
import { getVerifiedIdentity } from '@/lib/auth/identity';
import { getOwnPersonalVerification } from '@/lib/server/personal-verification';
import { PersonalVerificationPanel } from '@/components/verification/PersonalVerificationPanel';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Personal Identity Verification',
  robots: { index: false, follow: false },
};

export default async function PersonalVerificationPage() {
  if (!getPublicSupabaseConfig()) {
    return <p className="p-8 text-sm text-slate-600">Verification service is not configured.</p>;
  }
  const identity = await getVerifiedIdentity();
  if (!identity) redirect('/login?next=%2Fidentity%2Fverification');

  const state = await getOwnPersonalVerification(identity.client);

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-[#0F1F18]">Personal Identity Verification</h1>
          <p className="text-sm text-[#475B50]">
            Verify your personal identity and affiliation with private evidence documents.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {identity.profile.role === 'PLATFORM_ADMIN' && (
            <Link
              href="/identity/review"
              className="btn-tactile inline-flex min-h-11 items-center rounded-xl bg-[#064E3B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#043927]"
            >
              Open admin review queue
            </Link>
          )}
          <Link
            href="/account"
            className="inline-flex min-h-11 items-center rounded-xl border border-[#CFE0D4] bg-white px-4 py-2 text-sm font-semibold text-[#064E3B] hover:bg-[#EEF5F0]"
          >
            Back to account
          </Link>
        </div>
      </div>

      <PersonalVerificationPanel initialState={state} />
    </div>
  );
}
