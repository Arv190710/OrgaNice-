import type { Metadata } from 'next';
import Link from 'next/link';
import { Calendar, Handshake, MapPin, ShieldCheck, Users } from 'lucide-react';
import { getPublicSupabaseConfig } from '@/lib/auth/config';
import { getVerifiedIdentity } from '@/lib/auth/identity';
import { eventCategories, eventCategoryLabels, type EventCategory } from '@/lib/event-categories';
import { partnerHubFiltersSchema, promoterTypeLabels, type PartnerRoleType } from '@/lib/partners';
import {
  listCollaborationTargets,
  listPromoterCollaborationRequests,
  listPromotionOrganizations,
  listVisiblePartnerOpportunities,
} from '@/lib/server/partners';
import { listAccountOrganizations } from '@/lib/server/organizations';
import { MediaImage } from '@/components/ui/MediaImage';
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
        <h1 className="text-2xl font-bold text-[#0C1712]">Promoter &amp; Partner hub is unavailable</h1>
        <p className="text-sm text-[#4B5E54]">
          The event and partner service is not configured. Please contact the site operator.
        </p>
      </div>
    );
  }

  const parsed = partnerHubFiltersSchema.safeParse(await searchParams);
  if (!parsed.success) {
    return (
      <div className="mx-auto max-w-xl p-8 space-y-4">
        <h1 className="text-2xl font-bold text-[#0C1712]">Check your partner filters</h1>
        <p className="text-sm text-[#4B5E54]">{parsed.error.issues[0]?.message}</p>
        <Link href="/partners" className="inline-flex min-h-11 items-center font-semibold text-[#043927] underline">
          Clear filters
        </Link>
      </div>
    );
  }

  const filters = parsed.data;
  const identity = await getVerifiedIdentity();

  const [opportunities, promotionOrgs, accountOrganizations, targets, outgoingRequests] =
    await Promise.all([
      listVisiblePartnerOpportunities(filters),
      listPromotionOrganizations(),
      identity ? listAccountOrganizations(identity.client, identity.userId) : Promise.resolve([]),
      identity ? listCollaborationTargets(identity.client) : Promise.resolve([]),
      identity ? listPromoterCollaborationRequests(identity.client) : Promise.resolve([]),
    ]);

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#043927]">
            Promoters &amp; Event Partnerships
          </p>
          <h1 className="text-2xl font-bold text-[#0C1712] sm:text-3xl">
            Promoter workspace &amp; collaboration hub
          </h1>
          <p className="max-w-2xl text-sm text-[#4B5E54]">
            Create or join a promotion organization, send collaboration requests routed to organization leaders, and explore public events open to partners and committees.
          </p>
        </div>
        <Link
          href="/dashboard/org"
          className="btn-tactile inline-flex min-h-11 items-center rounded-xl border border-[rgba(4,57,39,0.24)] bg-white px-4 py-2 text-sm font-semibold text-[#043927] hover:bg-[#EBF0EC]"
        >
          Manage organization invitations
        </Link>
      </div>

      <PromoterWorkspace
        signedIn={Boolean(identity)}
        isPromoter={Boolean(identity?.profile.is_promoter)}
        activePromotionOrgId={identity?.profile.promotion_org_id || null}
        promotionOrgs={promotionOrgs}
        accountPromotionOrgs={accountOrganizations}
        targets={targets}
        outgoingRequests={outgoingRequests}
        opportunities={opportunities}
      />

      <section aria-labelledby="partner-opportunities-heading" className="space-y-5 border-t border-[rgba(4,57,39,0.12)] pt-8">
        <div>
          <h2 id="partner-opportunities-heading" className="text-xl font-bold text-[#0C1712]">
            Discoverable Event Opportunities
          </h2>
          <p className="mt-1 text-sm text-[#4B5E54]">
            Public upcoming events seeking promoters, sponsors, media partners, or committee contributors.
          </p>
        </div>

        <form
          key={JSON.stringify(filters)}
          action="/partners"
          aria-label="Filter partner opportunities"
          className="rounded-2xl border border-[rgba(4,57,39,0.12)] bg-white p-5 space-y-4"
        >
          <div className="grid gap-4 md:grid-cols-2">
            <label className="block text-sm font-semibold text-[#0C1712]">
              Search events or organizations
              <input
                type="search"
                name="q"
                defaultValue={filters.q}
                maxLength={100}
                placeholder="Event title, organizer, or topic"
                className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0C1712]"
              />
            </label>
            <label className="block text-sm font-semibold text-[#0C1712]">
              Category
              <select
                name="category"
                defaultValue={filters.category}
                className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0C1712]"
              >
                <option value="ALL">All categories</option>
                {eventCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {eventCategoryLabels[cat]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="inline-flex min-h-11 items-center gap-3 text-sm font-medium text-[#0C1712]">
            <input
              type="checkbox"
              name="openCommittee"
              value="OPEN"
              defaultChecked={filters.openCommittee === 'OPEN'}
              className="size-5 accent-[#043927]"
            />
            <span>Only show events recruiting Committee Members</span>
          </label>

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="submit"
              className="btn-tactile min-h-11 rounded-xl bg-[#043927] px-5 py-2 text-sm font-semibold text-white hover:bg-[#064E3B]"
            >
              Apply filters
            </button>
            <Link href="/partners" className="inline-flex min-h-11 items-center text-sm font-semibold text-[#043927] underline">
              Clear filters
            </Link>
          </div>
        </form>

        {opportunities.length > 0 ? (
          <div className="grid gap-5 md:grid-cols-2">
            {opportunities.map((item) => {
              const committeeOpen = (item.registration_roles || []).includes('COMMITTEE_MEMBER');
              return (
                <article
                  key={item.event_id}
                  className="editorial-card ui-enter flex min-w-0 flex-col justify-between gap-4 overflow-hidden rounded-2xl p-5"
                >
                  <div className="space-y-3">
                    <div className="flex items-start gap-3.5">
                      <div className="size-16 shrink-0 overflow-hidden rounded-xl border border-[#DFE7E0] bg-[#EBF0EC]">
                        <MediaImage
                          src="/images/ui/event-thumb-community.jpg"
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <h3 className="text-base font-bold text-[#0F1F18] [overflow-wrap:anywhere]">
                          <Link href={`/events/${item.event_id}`} prefetch={false} className="hover:text-[#064E3B] hover:underline">
                            {item.event_title}
                          </Link>
                        </h3>
                        <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475B50]">
                          <span>{item.organization_name}</span>
                          {item.organizer_verified && (
                            <ShieldCheck
                              className="size-4 text-[#059669]"
                              aria-label="Verified organization representation"
                            />
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                      <span className="rounded-full bg-[#EBF0EC] px-3 py-1 text-[#043927]">
                        {eventCategoryLabels[item.category as EventCategory] || item.category.replaceAll('_', ' ')}
                      </span>
                      {committeeOpen && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-emerald-900">
                          <Users className="size-3.5" aria-hidden="true" />
                          <span>Open roles</span>
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 rounded-full border border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] px-3 py-1 text-[#0C1712]">
                        <Handshake className="size-3.5 text-[#059669]" aria-hidden="true" />
                        <span>{item.confirmed_partner_count} confirmed partners</span>
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#4B5E54]">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="size-3.5" aria-hidden="true" />
                        <time dateTime={item.event_date}>{item.event_date}</time> · {item.event_time}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="size-3.5" aria-hidden="true" />
                        <span>{item.is_online ? 'Online' : item.location}</span>
                      </span>
                    </div>

                    {item.confirmed_partner_types && item.confirmed_partner_types.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {item.confirmed_partner_types.map((type) => (
                          <span
                            key={type}
                            className="rounded-lg border border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] px-2.5 py-1 text-xs text-[#0C1712]"
                          >
                            {promoterTypeLabels[type as PartnerRoleType] || type.replaceAll('_', ' ')}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[rgba(4,57,39,0.1)]">
                    <Link
                      href={`/events/${item.event_id}`}
                      prefetch={false}
                      className="btn-tactile inline-flex min-h-11 items-center rounded-full bg-[#064E3B] px-5 py-2 text-xs font-semibold text-white hover:bg-[#043927]"
                    >
                      View event &amp; roles
                    </Link>
                    <Link
                      href={`/org/${item.organization_slug}`}
                      prefetch={false}
                      className="inline-flex min-h-11 items-center rounded-full border border-[#CFE0D4] bg-white px-4 py-2 text-xs font-semibold text-[#064E3B] hover:bg-[#EEF5F0]"
                    >
                      Host organization
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="rounded-2xl border border-[rgba(4,57,39,0.12)] bg-white p-8 text-center space-y-3">
            <h3 className="text-lg font-bold text-[#0C1712]">No matching partner opportunities</h3>
            <p className="text-sm text-[#4B5E54]">
              Try clearing your filters or check back as organizations publish upcoming public events.
            </p>
            <Link href="/partners" className="inline-flex min-h-11 items-center font-semibold text-[#043927] underline">
              Show all upcoming events
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}
