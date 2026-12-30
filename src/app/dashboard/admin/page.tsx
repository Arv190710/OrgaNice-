import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { getPublicSupabaseConfig } from '@/lib/auth/config';
import { getVerifiedIdentity } from '@/lib/auth/identity';
import { getPlatformAdminOverview } from '@/lib/server/platform-admin';
import { listVisibleArchiveDocuments } from '@/lib/server/archives';
import { listPlatformPersonalVerificationQueue } from '@/lib/server/personal-verification';
import { PlatformAdminConsole } from '@/components/admin/PlatformAdminConsole';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Website Admin Console',
  robots: { index: false, follow: false },
};

export default async function PlatformAdminPage() {
  if (!getPublicSupabaseConfig()) {
    return <p className="p-8 text-sm text-slate-600">Admin console is not configured.</p>;
  }
  const identity = await getVerifiedIdentity();
  if (!identity) redirect('/login?next=%2Fdashboard%2Fadmin');
  if (identity.profile.role !== 'PLATFORM_ADMIN') {
    notFound();
  }

  const [overview, archiveDocuments, personalVerifications] = await Promise.all([
    getPlatformAdminOverview(identity.client),
    listVisibleArchiveDocuments({ includePending: true, pageSize: 60 }).catch(() => []),
    listPlatformPersonalVerificationQueue(identity.client, 'ALL').catch(() => []),
  ]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <header className="rounded-2xl border border-[#DFE7E0] bg-white p-5 shadow-[var(--shadow-card)] sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#047857]">
              Platform Governance
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-[#0F1F18] sm:text-3xl">
              Website Admin Console
            </h1>
            <p className="max-w-2xl text-sm text-[#475B50]">
              Approve organization verification applications, document archives, and personal identity evidence, and assign Organization Leader (`ORG_OWNER`) or Promoter roles across accounts.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/identity/review"
              className="inline-flex min-h-11 items-center rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] px-4 text-xs font-semibold text-[#064E3B] hover:bg-[#EEF5F0]"
            >
              Identity review page
            </Link>
            <Link
              href="/archives"
              className="inline-flex min-h-11 items-center rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] px-4 text-xs font-semibold text-[#064E3B] hover:bg-[#EEF5F0]"
            >
              Archives hub
            </Link>
          </div>
        </div>
      </header>

      <PlatformAdminConsole
        overview={overview}
        archiveDocuments={archiveDocuments}
        personalVerifications={personalVerifications}
        currentUserId={identity.userId}
      />
    </div>
  );
}
