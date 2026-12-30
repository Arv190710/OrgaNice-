import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getPublicSupabaseConfig } from '@/lib/auth/config';
import { getVerifiedIdentity } from '@/lib/auth/identity';
import { getServerSecrets } from '@/lib/server/env';
import { listAccountOrganizations } from '@/lib/server/organizations';
import { listOrganizationMeetingMinutes } from '@/lib/server/notula';
import { listVisibleEvents } from '@/lib/server/events';
import { eventFiltersSchema } from '@/lib/events';
import { NotulaWorkspace } from '@/components/notula/NotulaWorkspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'AI Meeting Minutes (Notula)',
  robots: { index: false, follow: false },
};

export default async function NotulaPage() {
  if (!getPublicSupabaseConfig()) {
    return <p className="p-8 text-sm text-slate-600">Notula workspace is not configured.</p>;
  }
  const identity = await getVerifiedIdentity();
  if (!identity) redirect('/login?next=%2Fnotula');

  const isAdmin = identity.profile.role === 'PLATFORM_ADMIN';
  const [accountOrgs, minutes, eventsResult] = await Promise.all([
    listAccountOrganizations(identity.client, identity.userId).catch(() => []),
    listOrganizationMeetingMinutes(identity.client, { pageSize: 30 }).catch(() => []),
    listVisibleEvents(eventFiltersSchema.parse({ period: 'ALL' })).catch(() => ({
      events: [],
      nextCursor: null,
    })),
  ]);

  const authorizedOrgs = accountOrgs.filter(
    (org) =>
      org.membershipStatus === 'ACTIVE' &&
      (isAdmin ||
        org.permissions?.publishEventsAndPosts ||
        org.permissions?.editOrganization ||
        ['ORG_OWNER', 'ORG_ADMIN', 'EVENT_MANAGER'].includes(org.membershipRole))
  );

  const geminiConfigured = Boolean(getServerSecrets().geminiApiKey);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <header className="rounded-2xl border border-[#DFE7E0] bg-white p-5 shadow-[var(--shadow-card)] sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#047857]">
              AI Meeting Minutes &amp; Decisions
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-[#0F1F18] sm:text-3xl">
              Ringkasan Notula (AI Drafter)
            </h1>
            <p className="max-w-2xl text-sm text-[#475B50]">
              Turn raw meeting notes into structured summaries, recorded decisions, and assigned action items, then export or publish to the Document Archive.
            </p>
          </div>
          <Link
            href="/archives"
            className="inline-flex min-h-11 items-center rounded-xl border border-[#CFE0D4] bg-white px-4 text-xs font-semibold text-[#064E3B] hover:bg-[#EEF5F0]"
          >
            View Document Archive
          </Link>
        </div>
      </header>

      {authorizedOrgs.length > 0 ? (
        <NotulaWorkspace
          organizations={authorizedOrgs}
          events={eventsResult.events}
          initialMinutes={minutes}
          geminiConfigured={geminiConfigured}
        />
      ) : (
        <section className="rounded-2xl border border-[#DFE7E0] bg-white p-8 text-center space-y-3">
          <h2 className="text-lg font-bold text-[#0F1F18]">
            Organization role required to draft meeting minutes
          </h2>
          <p className="mx-auto max-w-md text-sm text-[#475B50]">
            Active organization leaders, administrators, or event managers can create and archive meeting minutes for their organization.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-1">
            <Link
              href="/account"
              className="btn-tactile inline-flex min-h-11 items-center rounded-xl bg-[#064E3B] px-5 text-sm font-semibold text-white hover:bg-[#043927]"
            >
              Create or manage organization
            </Link>
            <Link
              href="/organizations"
              className="inline-flex min-h-11 items-center rounded-xl border border-[#DFE7E0] bg-white px-5 text-sm font-semibold text-[#064E3B] hover:bg-[#EEF5F0]"
            >
              Browse organizations
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}
