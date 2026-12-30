import type { Metadata } from 'next';
import Link from 'next/link';
import { getPublicSupabaseConfig } from '@/lib/auth/config';
import { getVerifiedIdentity } from '@/lib/auth/identity';
import { communityFiltersSchema } from '@/lib/community';
import { listCommunityPosts } from '@/lib/server/community';
import { listVisibleArchiveDocuments } from '@/lib/server/archives';
import { listAccountOrganizations } from '@/lib/server/organizations';
import { listVisibleEvents } from '@/lib/server/events';
import { eventFiltersSchema } from '@/lib/events';
import { ArchivesWorkspace } from '@/components/archives/ArchivesWorkspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Announcements & Archives',
  description: 'Official community announcements and verified organization document archives.',
};

export default async function ArchivesPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; organizationId?: string }>;
}) {
  if (!getPublicSupabaseConfig()) {
    return (
      <div className="mx-auto max-w-4xl p-8">
        <h1 className="text-2xl font-bold text-[#0F1F18]">Announcements &amp; Archives unavailable</h1>
        <p className="mt-2 text-sm text-[#475B50]">Live database configuration is required.</p>
      </div>
    );
  }

  const params = await searchParams;
  const initialTab =
    params.tab === 'announcements'
      ? 'ANNOUNCEMENTS'
      : params.tab === 'documents'
        ? 'DOCUMENTS'
        : 'ALL';

  const identity = await getVerifiedIdentity();
  const isAdmin = identity?.profile.role === 'PLATFORM_ADMIN';

  const [postsResult, documents, accountOrgs, eventsResult] = await Promise.all([
    listCommunityPosts(communityFiltersSchema.parse({ view: 'FOR_YOU' })).catch(() => ({
      posts: [],
      nextCursor: null,
    })),
    listVisibleArchiveDocuments({
      organizationId: params.organizationId || null,
      includePending: Boolean(identity),
      pageSize: 60,
    }).catch(() => []),
    identity ? listAccountOrganizations(identity.client, identity.userId).catch(() => []) : Promise.resolve([]),
    listVisibleEvents(eventFiltersSchema.parse({ period: 'ALL' })).catch(() => ({
      events: [],
      nextCursor: null,
    })),
  ]);

  const announcements = postsResult.posts.filter((post) => post.type === 'ANNOUNCEMENT');
  const publishableOrganizations = accountOrgs.filter(
    (org) =>
      org.membershipStatus === 'ACTIVE' &&
      (isAdmin ||
        org.permissions?.publishEventsAndPosts ||
        org.permissions?.editOrganization ||
        ['ORG_OWNER', 'ORG_ADMIN', 'EVENT_MANAGER'].includes(org.membershipRole))
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <header className="rounded-2xl border border-[#DFE7E0] bg-white p-5 shadow-[var(--shadow-card)] sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#047857]">
              Information &amp; Document Repository
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-[#0F1F18] sm:text-3xl">
              Announcements &amp; Document Archive
            </h1>
            <p className="max-w-2xl text-sm text-[#475B50]">
              Browse official community announcements and download verified organizational documents, meeting minutes, proposals, and guides.
            </p>
          </div>
          {isAdmin && (
            <Link
              href="/dashboard/admin"
              className="inline-flex min-h-11 items-center rounded-xl border border-[#064E3B] bg-[#EEF5F0] px-4 text-xs font-semibold text-[#064E3B] hover:bg-[#E1EDE4]"
            >
              Open Admin Approval Console
            </Link>
          )}
        </div>
      </header>

      <ArchivesWorkspace
        signedIn={Boolean(identity)}
        isPlatformAdmin={Boolean(isAdmin)}
        initialTab={initialTab}
        announcements={announcements}
        documents={documents}
        publishableOrganizations={publishableOrganizations}
        events={eventsResult.events}
      />
    </div>
  );
}
