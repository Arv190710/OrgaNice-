import Link from 'next/link';
import { Lock } from 'lucide-react';
import { getPublicSupabaseConfig } from '@/lib/auth/config';
import { getVerifiedIdentity } from '@/lib/auth/identity';
import { communityFiltersSchema } from '@/lib/community';
import { decodeCommunityCursor, listCommunityPosts, getCommunityHype } from '@/lib/server/community';
import { listVisibleEvents } from '@/lib/server/events';
import { eventFiltersSchema } from '@/lib/events';
import { listAccountOrganizations, listVisibleOrganizations } from '@/lib/server/organizations';
import { organizationFiltersSchema } from '@/lib/organizations';
import { HypePreview } from '@/components/feed/HypePreview';
import { FeedComposerToggle } from '@/components/feed/FeedComposerToggle';
import { CommunityPostCard } from '@/components/feed/CommunityPostCard';
import { ContextInspector } from '@/components/layout/ContextInspector';
import { MediaImage } from '@/components/ui/MediaImage';
import { PersonalVerifiedBadge, PromoterOrgTag } from '@/components/ui/IdentityBadges';
import type { HypeSlideItem } from '@/lib/ranking/hype';

export const dynamic = 'force-dynamic';

function formatDateTile(dateString: string) {
  const parsed = new Date(`${dateString}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return { month: 'TBD', day: '--' };
  return {
    month: parsed.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' }).toUpperCase(),
    day: String(parsed.getUTCDate()).padStart(2, '0'),
  };
}

export default async function FeedPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!getPublicSupabaseConfig()) {
    return (
      <p className="p-8">
        The community workspace is not configured.{' '}
        <Link href="/login" className="underline">
          Sign in
        </Link>
      </p>
    );
  }
  const parsed = communityFiltersSchema.safeParse(await searchParams);
  try {
    if (!parsed.success) throw new Error('Invalid');
    decodeCommunityCursor(parsed.data.cursor);
  } catch {
    return (
      <div className="p-8">
        <h1 className="text-2xl font-bold">Invalid feed filters</h1>
        <Link href="/feed" className="inline-flex min-h-11 items-center text-emerald-800 underline">
          Reset feed filters
        </Link>
      </div>
    );
  }
  if (!parsed.success) return null;
  const filters = parsed.data;
  const identity = await getVerifiedIdentity();
  const [page, hype, eventPage, organizationPage, accountOrganizations] = await Promise.all([
    listCommunityPosts(filters),
    getCommunityHype(),
    listVisibleEvents(eventFiltersSchema.parse({ period: 'UPCOMING' })),
    listVisibleOrganizations(organizationFiltersSchema.parse({})),
    identity ? listAccountOrganizations(identity.client, identity.userId) : Promise.resolve([]),
  ]);

  const slides: HypeSlideItem[] = hype.map((item, index) => ({
    id: `hype-${item.kind.toLowerCase()}-${item.id}`,
    entityId: item.id,
    kind: item.kind,
    rank: index + 1,
    title: item.title,
    subtitle: '',
    organizerOrAuthor: item.name,
    avatarUrl: '',
    imageUrl: item.image || (item.kind === 'EVENT' ? '/images/ui/event-thumb-community.jpg' : ''),
    isVerified: false,
    views: item.views,
    likes: item.likes,
    commentsCount: item.comments,
    sharesCount: item.shares,
    hypeScore: item.score,
    tags: item.tags,
    href: item.href,
    badgeLabel: item.kind === 'EVENT' ? 'Event' : 'Community post',
  }));

  const allowedPublishOrgs = accountOrganizations.filter(
    (org) =>
      org.membershipStatus === 'ACTIVE' &&
      (org.permissions?.publishEventsAndPosts ??
        ['ORG_OWNER', 'ORG_ADMIN', 'EVENT_MANAGER'].includes(org.membershipRole))
  );

  const hasElevatedOrgRole = accountOrganizations.some(
    (org) =>
      org.membershipStatus === 'ACTIVE' &&
      (org.membershipRole !== 'ORG_MEMBER' ||
        Boolean(
          org.permissions?.manageMembersAndRoles ||
            org.permissions?.editOrganization ||
            org.permissions?.publishEventsAndPosts ||
            org.permissions?.viewFinance
        ))
  );

  const activePromotionOrg = identity?.profile.promotion_org_id
    ? accountOrganizations.find(
        (org) =>
          org.id === identity.profile.promotion_org_id && org.membershipStatus === 'ACTIVE'
      ) || null
    : null;

  const href = (view: string, cursor?: string) =>
    `/feed?${new URLSearchParams({
      view,
      ...(filters.tag ? { tag: filters.tag } : {}),
      ...(cursor ? { cursor } : {}),
    })}`;

  return (
    <div className="mx-auto grid w-full max-w-7xl gap-5 lg:h-full lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-0">
      <section
        aria-label="Community feed"
        tabIndex={0}
        className="min-w-0 space-y-5 p-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#064E3B] sm:p-6 lg:min-h-0 lg:overflow-y-auto"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-2xl font-bold text-[#0F1F18]">Community feed</h1>
            <p className="mt-1 text-sm text-[#475B50]">
              Shared General User updates, event calls, and organization recaps.
            </p>
          </div>
          {identity && (
            <div className="flex flex-wrap items-center gap-2">
              {!hasElevatedOrgRole && (
                <span className="inline-flex items-center rounded-full border border-[#CFE0D4] bg-[#EEF5F0] px-2.5 py-0.5 text-xs font-semibold text-[#064E3B]">
                  General User
                </span>
              )}
              <PersonalVerifiedBadge verified={identity.profile.is_personal_verified} />
              <PromoterOrgTag
                isPromoter={identity.profile.is_promoter}
                organizationName={activePromotionOrg?.name}
                organizationSlug={activePromotionOrg?.slug}
              />
            </div>
          )}
        </div>

        {identity ? (
          <FeedComposerToggle
            key={identity.userId}
            viewerId={identity.userId}
            viewerName={identity.profile.full_name}
            viewerAvatar={identity.profile.avatar_url}
            organizations={allowedPublishOrgs}
            events={eventPage.events}
          />
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DFE7E0] bg-white p-4">
            <p className="text-sm text-[#475B50]">
              Sign in as a General User to share updates, comment, and save posts.
            </p>
            <Link
              href="/login?next=%2Ffeed%23compose"
              className="btn-tactile inline-flex min-h-11 items-center rounded-xl bg-[#064E3B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#043927]"
            >
              Sign in to post
            </Link>
          </div>
        )}

        <HypePreview slides={slides} live />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav aria-label="Feed views" className="flex flex-wrap gap-1.5">
            {[
              ['FOR_YOU', 'For you'],
              ['FOLLOWING', 'Following'],
              ['SAVED', 'Saved posts'],
            ].map(([value, label]) => (
              <Link
                key={value}
                href={href(value)}
                aria-current={filters.view === value ? 'page' : undefined}
                className={`inline-flex min-h-10 items-center rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors ${
                  filters.view === value
                    ? 'border-[#064E3B] bg-[#064E3B] text-white'
                    : 'border-[#DFE7E0] bg-white text-[#0F1F18] hover:bg-[#EEF5F0]'
                }`}
              >
                {label}
              </Link>
            ))}
          </nav>

          <form
            action="/feed"
            aria-label="Filter feed by topic"
            className="flex flex-wrap items-center gap-2"
          >
            <input type="hidden" name="view" value={filters.view} />
            <label htmlFor="feed-topic-tag" className="sr-only">
              Topic tag
            </label>
            <input
              id="feed-topic-tag"
              name="tag"
              defaultValue={filters.tag}
              maxLength={100}
              placeholder="#robotics"
              className="min-h-10 w-36 rounded-full border border-[#DFE7E0] bg-white px-3.5 text-xs text-[#0F1F18] placeholder-[#475B50] focus:border-[#064E3B] focus-visible:outline-none sm:w-44"
            />
            <button
              type="submit"
              className="btn-tactile min-h-10 rounded-full border border-[#CFE0D4] bg-white px-4 text-xs font-semibold text-[#064E3B] hover:bg-[#EEF5F0]"
            >
              Filter topic
            </button>
            {filters.tag && (
              <Link
                href={`/feed?view=${filters.view}`}
                className="inline-flex min-h-10 items-center text-xs font-semibold text-[#064E3B] underline"
              >
                Clear topic
              </Link>
            )}
          </form>
        </div>

        {filters.view === 'FOR_YOU' && (
          <details className="text-sm text-[#475B50]">
            <summary className="flex min-h-11 cursor-pointer items-center font-medium">
              Why these posts appear
            </summary>
            <p>
              Audience access comes first. Ranking combines your follows, saved topics/skills, freshness, recorded engagement and institutional representation, with a penalty for opened posts. Activity can change rank between pages. Following is chronological. Representation is not a quality or finance audit.
            </p>
          </details>
        )}

        {page.posts.length ? (
          page.posts.map((post) => (
            <CommunityPostCard key={post.id} post={post} signedIn={Boolean(identity)} />
          ))
        ) : (
          <div className="space-y-3 rounded-2xl border border-[#DFE7E0] bg-white p-5">
            <h2 className="text-lg font-semibold text-[#0F1F18]">
              {filters.view === 'FOLLOWING'
                ? 'No updates from your follows yet'
                : filters.view === 'SAVED'
                ? 'No saved posts on this page'
                : 'No matching community updates yet'}
            </h2>
            <p className="text-base text-[#475B50]">
              {filters.view === 'FOLLOWING'
                ? 'Follow people or organizations from Connections, then return here.'
                : filters.view === 'SAVED'
                ? 'Save an update you can access. Saved content still follows its current audience permissions.'
                : 'Share an update or clear the topic filter to explore more.'}
            </p>
            <Link
              href={filters.view === 'FOLLOWING' ? '/connections' : '/feed#compose'}
              className="inline-flex min-h-11 items-center font-semibold text-[#064E3B] underline"
            >
              {filters.view === 'FOLLOWING' ? 'Find your community' : 'Share an update'}
            </Link>
            {!identity && (
              <Link
                href="/login?next=%2Ffeed"
                className="ml-4 inline-flex min-h-11 items-center font-semibold text-[#064E3B] underline"
              >
                Sign in
              </Link>
            )}
          </div>
        )}

        {page.nextCursor && (
          <Link
            href={href(filters.view, page.nextCursor)}
            className="inline-flex min-h-11 items-center font-semibold text-[#064E3B] underline"
          >
            More posts
          </Link>
        )}
      </section>

      {/* Right Rail matching Reference 1 & 2 */}
      <aside
        aria-label="Community opportunities"
        className="space-y-5 border-[#DFE7E0] px-4 pb-6 sm:px-6 lg:min-h-0 lg:overflow-y-auto lg:border-l lg:py-6"
      >
        <section
          aria-labelledby="live-upcoming"
          className="editorial-surface rounded-2xl p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 id="live-upcoming" className="text-sm font-bold text-[#0F1F18]">
              Upcoming Events
            </h2>
            <Link href="/events" className="text-xs font-semibold text-[#064E3B] hover:underline">
              See all
            </Link>
          </div>
          {eventPage.events.filter((e) => !e.cancelled_at).length > 0 ? (
            <ul className="space-y-2.5">
              {eventPage.events
                .filter((event) => !event.cancelled_at)
                .slice(0, 3)
                .map((event) => {
                  const tile = formatDateTile(event.event_date);
                  const thumb = event.poster_url || '/images/ui/event-thumb-community.jpg';
                  return (
                    <li
                      key={event.id}
                      className="flex items-center gap-3 rounded-xl border border-[#EDF2EE] bg-[#FAFBF8] p-2.5 transition-colors hover:border-[#CFE0D4] hover:bg-white"
                    >
                      <div className="relative size-12 shrink-0 overflow-hidden rounded-xl border border-[#CFE0D4] bg-[#EEF5F0]">
                        <MediaImage src={thumb} alt="" className="h-full w-full object-cover" />
                        <span className="sr-only">
                          {tile.month} {tile.day}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <Link
                          href={`/events/${event.id}`}
                          className="block truncate text-xs font-bold text-[#0F1F18] hover:text-[#064E3B] hover:underline"
                        >
                          {event.title}
                        </Link>
                        <p className="mt-0.5 truncate text-xs text-[#475B50]">
                          {tile.month} {tile.day} · {event.organization_name}
                        </p>
                      </div>
                    </li>
                  );
                })}
            </ul>
          ) : (
            <p className="text-xs text-[#475B50]">No upcoming events on this discovery page.</p>
          )}
        </section>

        <section
          aria-labelledby="live-recommended"
          className="editorial-surface rounded-2xl p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 id="live-recommended" className="text-sm font-bold text-[#0F1F18]">
              Popular Organizations
            </h2>
            <Link href="/organizations" className="text-xs font-semibold text-[#064E3B] hover:underline">
              See all
            </Link>
          </div>
          {organizationPage.organizations.length > 0 ? (
            <ul className="space-y-2.5">
              {organizationPage.organizations.slice(0, 3).map((org) => {
                const initials = org.name
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((w) => w[0]?.toUpperCase() || '')
                  .join('');
                return (
                  <li
                    key={org.id}
                    className="flex items-center gap-3 rounded-xl border border-[#EDF2EE] bg-[#FAFBF8] p-2.5 transition-colors hover:border-[#CFE0D4] hover:bg-white"
                  >
                    <span
                      aria-hidden="true"
                      className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#064E3B] text-xs font-bold text-white"
                    >
                      {initials || 'OR'}
                    </span>
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/org/${org.slug}`}
                        className="block truncate text-xs font-bold text-[#0F1F18] hover:text-[#064E3B] hover:underline"
                      >
                        {org.name}
                      </Link>
                      <p className="truncate text-xs text-[#475B50]">
                        {org.category} · {org.memberCount} members
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-xs text-[#475B50]">The directory has no visible suggestions yet.</p>
          )}
        </section>

        {/* Organization Role / Capability Gate Card matching Reference 2 */}
        <section
          aria-labelledby="feed-org-access-heading"
          className="rounded-2xl border border-[#CFE0D4] bg-[#EEF5F0] p-4 shadow-[var(--shadow-card)] space-y-3"
        >
          <div className="flex items-start gap-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#064E3B] border border-[#CFE0D4]">
              <Lock className="size-4" aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <h2 id="feed-org-access-heading" className="text-xs font-bold text-[#0F1F18]">
                {allowedPublishOrgs.length > 0
                  ? `Organization publishing enabled (${allowedPublishOrgs.length})`
                  : 'Organization features require an organization role'}
              </h2>
              <p className="text-xs leading-relaxed text-[#475B50]">
                {allowedPublishOrgs.length > 0
                  ? 'You can publish posts and events for your authorized organizations.'
                  : 'General User access is active. Join or create an organization to unlock leader and publishing controls.'}
              </p>
            </div>
          </div>
          <Link
            href={allowedPublishOrgs.length > 0 ? '/dashboard/org' : '/organizations'}
            className="btn-tactile inline-flex min-h-10 w-full items-center justify-center rounded-full bg-[#064E3B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#043927]"
          >
            {allowedPublishOrgs.length > 0 ? 'Open organization workspace' : 'Join or create organization'}
          </Link>
        </section>

        <ContextInspector mode="ranking" embedded />
      </aside>
    </div>
  );
}
