import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { getPublicSupabaseConfig } from '@/lib/auth/config';
import { getVerifiedIdentity } from '@/lib/auth/identity';
import { listPlatformPersonalVerificationQueue } from '@/lib/server/personal-verification';
import { PlatformVerificationQueue } from '@/components/verification/PlatformVerificationQueue';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Platform Verification Review',
  robots: { index: false, follow: false },
};

const VALID_FILTERS = ['ALL', 'PENDING', 'NEEDS_INFO', 'VERIFIED', 'REJECTED'] as const;
type QueueFilter = (typeof VALID_FILTERS)[number];

export default async function PlatformVerificationReviewPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  if (!getPublicSupabaseConfig()) {
    return <p className="p-8 text-sm text-slate-600">Verification service is not configured.</p>;
  }
  const identity = await getVerifiedIdentity();
  if (!identity) redirect('/login?next=%2Fidentity%2Freview');
  if (identity.profile.role !== 'PLATFORM_ADMIN') {
    notFound();
  }

  const rawStatus = (await searchParams).status;
  const statusFilter: QueueFilter = VALID_FILTERS.includes(rawStatus as QueueFilter)
    ? (rawStatus as QueueFilter)
    : 'ALL';

  const items = await listPlatformPersonalVerificationQueue(identity.client, statusFilter);

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-[#0F1F18]">
            Platform Identity Verification Review
          </h1>
          <p className="text-sm text-[#475B50]">
            Restricted to explicitly assigned platform administrators. Every decision appends to an immutable audit trail.
          </p>
        </div>
        <Link
          href="/identity/verification"
          className="inline-flex min-h-11 items-center rounded-xl border border-[#CFE0D4] bg-white px-4 py-2 text-sm font-semibold text-[#064E3B] hover:bg-[#EEF5F0]"
        >
          Your own verification
        </Link>
      </div>

      <nav aria-label="Verification status filter" className="flex flex-wrap gap-2">
        {VALID_FILTERS.map((filter) => (
          <Link
            key={filter}
            href={filter === 'ALL' ? '/identity/review' : `/identity/review?status=${filter}`}
            aria-current={statusFilter === filter ? 'page' : undefined}
            className={`inline-flex min-h-11 items-center rounded-xl border px-4 py-2 text-sm font-semibold ${
              statusFilter === filter
                ? 'border-[#064E3B] bg-[#064E3B] text-white'
                : 'border-[#CFE0D4] bg-white text-[#0F1F18] hover:bg-[#EEF5F0]'
            }`}
          >
            {filter.replaceAll('_', ' ')}
          </Link>
        ))}
      </nav>

      <PlatformVerificationQueue items={items} />
    </div>
  );
}
