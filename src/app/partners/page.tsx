import type { Metadata } from 'next';
import Link from 'next/link';
import { getPublicSupabaseConfig } from '@/lib/auth/config';
import { getVerifiedIdentity } from '@/lib/auth/identity';
import { partnerHubFiltersSchema, type PartnerHubSection } from '@/lib/partners';
import {
  listCollaborationTargets,
  listPromoterCollaborationRequests,
  listPromotionOrganizations,
  listVisiblePartnerOpportunities,
} from '@/lib/server/partners';
import { listAccountOrganizations } from '@/lib/server/organizations';
import { DocumentTitle } from '@/components/layout/DocumentTitle';
import { FeedText } from '@/components/feed/FeedText';
import { PromoterWorkspace } from '@/components/partners/PromoterWorkspace';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Promoters & Partners',
  description:
    'Manage your Promoter workspace, create or join a promotion organization, send collaboration requests, and discover event partner opportunities.',
};

export default async function PartnersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!getPublicSupabaseConfig()) {
    return (
      <div className="mx-auto max-w-xl p-8 space-y-3">
        <h1 className="text-2xl font-bold text-[#0C1712]">
          <FeedText k="partnersFlow.serviceUnavailableTitle" />
        </h1>
        <p className="text-sm text-[#4B5E54]">
          <FeedText k="partnersFlow.serviceUnavailableDesc" />
        </p>
      </div>
    );
  }

  const parsed = partnerHubFiltersSchema.safeParse(await searchParams);
  if (!parsed.success) {
    return (
      <div className="mx-auto max-w-xl p-8 space-y-4">
        <h1 className="text-2xl font-bold text-[#0C1712]">
          <FeedText k="partnersFlow.invalidFiltersTitle" />
        </h1>
        <p className="text-sm text-[#4B5E54]">{parsed.error.issues[0]?.message}</p>
        <Link href="/partners" className="inline-flex min-h-11 items-center font-semibold text-[#043927] underline">
          <FeedText k="events.clearFilters" />
        </Link>
      </div>
    );
  }

  const filters = parsed.data;
  const identity = await getVerifiedIdentity();
  const hasEventFilter = Boolean(
    filters.q || filters.category !== 'ALL' || filters.openCommittee !== 'ALL'
  );
  const initialSection: PartnerHubSection =
    filters.section ?? (hasEventFilter || !identity ? 'events' : 'orgs');

  const [opportunities, promotionOrgs, accountOrganizations, targets, outgoingRequests] =
    await Promise.all([
      listVisiblePartnerOpportunities(filters),
      listPromotionOrganizations(),
      identity ? listAccountOrganizations(identity.client, identity.userId) : Promise.resolve([]),
      identity ? listCollaborationTargets(identity.client) : Promise.resolve([]),
      identity ? listPromoterCollaborationRequests(identity.client) : Promise.resolve([]),
    ]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <DocumentTitle k="nav.promotersAndPartners" />
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#043927]">
            <FeedText k="partnersFlow.eyebrow" />
          </p>
          <h1 className="text-2xl font-bold text-[#0C1712] sm:text-3xl">
            <FeedText k="partnersFlow.title" />
          </h1>
          <p className="max-w-2xl text-sm text-[#4B5E54]">
            <FeedText k="partnersFlow.subtitle" />
          </p>
        </div>
        <Link
          href="/dashboard/org"
          className="btn-tactile inline-flex min-h-11 items-center rounded-xl border border-[rgba(4,57,39,0.24)] bg-white px-4 py-2 text-sm font-semibold text-[#043927] hover:bg-[#EBF0EC]"
        >
          <FeedText k="partnersFlow.manageInvitationsCta" />
        </Link>
      </div>

      <PromoterWorkspace
        key={initialSection}
        initialSection={initialSection}
        filters={filters}
        signedIn={Boolean(identity)}
        isPromoter={Boolean(identity?.profile.is_promoter)}
        activePromotionOrgId={identity?.profile.promotion_org_id || null}
        promotionOrgs={promotionOrgs}
        accountPromotionOrgs={accountOrganizations}
        targets={targets}
        outgoingRequests={outgoingRequests}
        opportunities={opportunities}
      />
    </div>
  );
}
