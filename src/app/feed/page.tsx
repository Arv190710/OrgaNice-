import Link from 'next/link';
import { Compass, MapPin, Tag } from 'lucide-react';
import { getPublicSupabaseConfig } from '@/lib/auth/config';
import { getVerifiedIdentity } from '@/lib/auth/identity';
import { communityFiltersSchema } from '@/lib/community';
import { eventTagSlugs, scoreEventForViewer, type DiscoverySort, type DiscoveryTab } from '@/lib/discovery';
import type { VisibleEvent } from '@/lib/events';
import { decodeCommunityCursor, getCommunityHype, listCommunityPosts } from '@/lib/server/community';
import { getGeneralUserDiscovery } from '@/lib/server/discovery';
import type { HypeSlideItem } from '@/lib/ranking/hype';
import { normalizeTag } from '@/lib/tags';
import { translate } from '@/lib/translations';
import { getServerLocale } from '@/lib/server/locale';
import { DocumentTitle } from '@/components/layout/DocumentTitle';
import { LocalizedEventCategory } from '@/components/ui/LocalizedLabels';
import { CommunityPostCard } from '@/components/feed/CommunityPostCard';
import { FeedComposerToggle } from '@/components/feed/FeedComposerToggle';
import { FeedDiscoveryControls } from '@/components/feed/FeedDiscoveryControls';
import { FeedSplitLayout } from '@/components/feed/FeedSplitLayout';
import { FeedText } from '@/components/feed/FeedText';
import { HypePreview } from '@/components/feed/HypePreview';
import { InformationFirstEventCard } from '@/components/events/InformationFirstEventCard';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { OrganizationVerifiedBadge, PersonalVerifiedBadge, PromoterOrgTag } from '@/components/ui/IdentityBadges';
import { MediaImage } from '@/components/ui/MediaImage';

export const dynamic = 'force-dynamic';

function formatDateTile(dateString: string, locale: 'en' | 'id') {
  const parsed = new Date(`${dateString}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return { month: 'TBD', day: '--' };
  return {
    month: parsed
      .toLocaleString(locale === 'id' ? 'id-ID' : 'en-US', { month: 'short', timeZone: 'UTC' })
      .toUpperCase(),
    day: String(parsed.getUTCDate()).padStart(2, '0'),
  };
}

function getJakartaGreeting(): string {
  const hourStr = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    hour12: false,
    timeZone: 'Asia/Jakarta',
  }).format(new Date());
  const hour = Number(hourStr);
  if (!Number.isNaN(hour) && hour < 12) return 'feed.greeting.morning';
  if (!Number.isNaN(hour) && hour < 17) return 'feed.greeting.afternoon';
  return 'feed.greeting.evening';
}

function parseTab(raw: unknown, view: string): DiscoveryTab {
  if (view === 'FOLLOWING') return 'FOLLOWING';
  const val = typeof raw === 'string' ? raw.toUpperCase() : '';
  if (val === 'TRENDING' || val === 'FOLLOWING' || val === 'LATEST' || val === 'FOR_YOU') {
    return val;
  }
  return 'FOR_YOU';
}

function parseSort(raw: unknown): DiscoverySort {
  const val = typeof raw === 'string' ? raw.toUpperCase() : '';
  if (val === 'TRENDING' || val === 'NEWEST' || val === 'UPCOMING') return val;
  return 'RELEVANCE';
}

function filterAndSortEvents(
  events: VisibleEvent[],
  options: {
    eq: string;
    selectedTags: string[];
    location: string;
    tab: DiscoveryTab;
    sort: DiscoverySort;
    followedOrgIds: Set<string>;
    interests: string[];
    interestPriorities: Record<string, 'PRIMARY' | 'SECONDARY'>;
  }
) {
  const q = options.eq.trim().toLowerCase();
  const loc = options.location.trim().toLowerCase();

  let filtered = events.filter((event) => !event.cancelled_at);

  if (options.tab === 'FOLLOWING') {
    filtered = filtered.filter((event) => options.followedOrgIds.has(event.organization_id));
  }
  if (q) {
    filtered = filtered.filter((event) => {
      const tagSlugs = eventTagSlugs(event);
      const haystack = `${event.title} ${event.description} ${event.organization_name} ${event.location} ${event.category} ${tagSlugs.join(' ')}`.toLowerCase();
      return haystack.includes(q);
    });
  }
  if (options.selectedTags.length > 0) {
    filtered = filtered.filter((event) => {
      const slugs = eventTagSlugs(event);
      return options.selectedTags.some((tag) => slugs.includes(tag));
    });
  }
  if (loc) {
    filtered = filtered.filter((event) =>
      loc === 'online'
        ? Boolean(event.is_online)
        : event.location.toLowerCase().includes(loc) || event.organization_name.toLowerCase().includes(loc)
    );
  }

  const scored = filtered.map((event) =>
    scoreEventForViewer(event, {
      interests: options.interests,
      interestPriorities: options.interestPriorities,
      preferredLocation: options.location,
      followedOrgIds: options.followedOrgIds,
    })
  );

  scored.sort((a, b) => {
    if (options.sort === 'TRENDING' || options.tab === 'TRENDING') {
      return b.popularitySignal - a.popularitySignal || a.event.event_date.localeCompare(b.event.event_date);
    }
    if (options.sort === 'NEWEST' || options.tab === 'LATEST') {
      return b.event.revision - a.event.revision || b.event.event_date.localeCompare(a.event.event_date);
    }
    if (options.sort === 'UPCOMING') {
      return a.event.event_date.localeCompare(b.event.event_date) || a.event.event_time.localeCompare(b.event.event_time);
    }
    return b.score - a.score || a.event.event_date.localeCompare(b.event.event_date);
  });

  return scored;
}

export default async function FeedPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!getPublicSupabaseConfig()) {
    return (
      <p className="p-8">
        <FeedText k="feedExtra.feedUnconfigured" />{' '}
        <Link href="/login" className="underline">
          <FeedText k="nav.signIn" />
        </Link>
      </p>
    );
  }

  const locale = await getServerLocale();
  const rawParams = await searchParams;
  const parsed = communityFiltersSchema.safeParse({
    view: rawParams.view,
    tag: rawParams.tag,
    cursor: rawParams.cursor,
  });

  try {
    if (!parsed.success) throw new Error('Invalid');
    decodeCommunityCursor(parsed.data.cursor);
  } catch {
    return (
      <div className="p-8">
        <h1 className="text-2xl font-bold">
          <FeedText k="feedExtra.invalidFilters" />
        </h1>
        <Link href="/feed" className="inline-flex min-h-11 items-center text-emerald-800 underline">
          <FeedText k="feedExtra.resetFilters" />
        </Link>
      </div>
    );
  }

  const filters = parsed.data;
  const eqParam = typeof rawParams.eq === 'string' ? rawParams.eq.slice(0, 80) : '';
  const locParam = typeof rawParams.loc === 'string' ? rawParams.loc.slice(0, 80) : '';
  const rawTagsList = typeof rawParams.tags === 'string'
    ? rawParams.tags.split(',').map((item) => normalizeTag(item)).filter(Boolean).slice(0, 6)
    : [];
  const discoveryTab = parseTab(rawParams.tab, filters.view);
  const discoverySort = parseSort(rawParams.sort);

  const identity = await getVerifiedIdentity();
  const [page, hype, discovery] = await Promise.all([
    listCommunityPosts(filters),
    getCommunityHype(),
    getGeneralUserDiscovery(identity?.client || null, identity?.userId || null, locParam),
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
    badgeLabel:
      item.kind === 'EVENT'
        ? translate(locale, 'labels.postType.EVENT')
        : translate(locale, 'labels.postType.GENERAL'),
  }));

  const allowedPublishOrgs = discovery.accountOrganizations.filter(
    (org) =>
      org.membershipStatus === 'ACTIVE' &&
      (org.permissions?.publishEventsAndPosts ??
        ['ORG_OWNER', 'ORG_ADMIN', 'EVENT_MANAGER'].includes(org.membershipRole))
  );

  const activePromotionOrg = identity?.profile.promotion_org_id
    ? discovery.accountOrganizations.find(
        (org) =>
          org.id === identity.profile.promotion_org_id && org.membershipStatus === 'ACTIVE'
      ) || null
    : null;

  const followedOrgIds = new Set(discovery.followedOrganizations.map((org) => org.id));
  const interests = discovery.profile?.eventPreferences || [];
  const activeLocation = locParam || discovery.profile?.preferredLocation || '';

  const hasExplicitEventFilter = Boolean(
    eqParam.trim() ||
      rawTagsList.length > 0 ||
      locParam.trim() ||
      discoveryTab !== 'FOR_YOU' ||
      discoverySort !== 'RELEVANCE'
  );

  const filteredEvents = hasExplicitEventFilter
    ? filterAndSortEvents(discovery.events, {
        eq: eqParam,
        selectedTags: rawTagsList,
        location: activeLocation,
        tab: discoveryTab,
        sort: discoverySort,
        followedOrgIds,
        interests,
        interestPriorities: discovery.profile?.interestPriorities || {},
      })
    : [];

  const greeting = getJakartaGreeting();
  const displayName = identity?.profile.full_name || 'Explorer';

  const href = (view: string, cursor?: string) =>
    `/feed?${new URLSearchParams({
      view,
      ...(filters.tag ? { tag: filters.tag } : {}),
      ...(cursor ? { cursor } : {}),
    })}`;

  const trendingToRender = discovery.recommendations.trendingForYou.slice(0, 3);
  const shownTrendingIds = new Set(trendingToRender.map((item) => item.event.id));
  const dedupedUpcoming = discovery.recommendations.upcomingNearYou.filter(
    (item) => !shownTrendingIds.has(item.event.id)
  );
  const upcomingToRender = (
    dedupedUpcoming.length > 0 ? dedupedUpcoming : discovery.recommendations.upcomingNearYou
  ).slice(0, 2);
  const shownIds = new Set([
    ...shownTrendingIds,
    ...upcomingToRender.map((item) => item.event.id),
  ]);
  const dedupedRecent = discovery.recommendations.recentlyAdded.filter(
    (item) => !shownIds.has(item.event.id)
  );
  const recentToRender = (
    dedupedRecent.length > 0 ? dedupedRecent : discovery.recommendations.recentlyAdded
  ).slice(0, 2);

  const greetingBanner = (
    <div className="space-y-4">
      {/* Personalized Greeting & Contextual Multi-Role Identity */}
      <header className="space-y-3 rounded-2xl border border-[#DFE7E0] bg-white p-4 shadow-[var(--shadow-card)] sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#0F1F18] sm:text-[26px]">
              <FeedText k={greeting} />, {displayName}
            </h1>
            <p className="mt-1 text-sm text-[#475B50]">
              <FeedText k="feed.greeting.eventsSubtitle" />
            </p>
          </div>
          {identity && (identity.profile.is_personal_verified || identity.profile.is_promoter) && (
            <div className="flex flex-wrap items-center gap-1.5">
              <PersonalVerifiedBadge verified={identity.profile.is_personal_verified} />
              <PromoterOrgTag
                isPromoter={identity.profile.is_promoter}
                organizationName={activePromotionOrg?.name}
                organizationSlug={activePromotionOrg?.slug}
              />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#DFE7E0]/70 pt-3">
          {identity ? (
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#475B50]">
                <Tag className="size-3.5 text-[#047857]" aria-hidden="true" />
                <span><FeedText k="feed.greeting.interestsLabel" /></span>
              </span>
              {interests.length > 0 ? (
                interests.slice(0, 6).map((item) => {
                  const slug = normalizeTag(item);
                  return (
                    <Link
                      key={item}
                      href={slug ? `/topics/${slug}` : '/topics'}
                      className="inline-flex items-center rounded-md border border-[#DFE7E0] bg-[#EEF5F0] px-2 py-0.5 text-xs font-medium text-[#064E3B] hover:border-[#047857]"
                    >
                      #{item.replace(/^#+/, '')}
                    </Link>
                  );
                })
              ) : (
                <span className="text-xs text-[#475B50]"><FeedText k="feed.greeting.noneSelectedYet" /></span>
              )}
            </div>
          ) : (
            <div />
          )}
          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
            {activeLocation && (
              <span className="inline-flex items-center gap-1 text-[#475B50]">
                <MapPin className="size-3.5 text-[#047857]" aria-hidden="true" />
                <span>{activeLocation}</span>
              </span>
            )}
            <a href="#community-activity-heading" className="text-[#064E3B] hover:underline">
              <FeedText k="feedExtra.jumpToCommunity" />
            </a>
            {identity && (
              <>
                <Link href="/saved" className="text-[#064E3B] hover:underline">
                  <FeedText k="feedExtra.viewSaved" />
                </Link>
                <Link href="/settings?section=interests#profile-topics-heading" className="text-[#064E3B] hover:underline">
                  <FeedText k="feed.greeting.customizeInterests" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Community Hype Dashboard directly below greeting */}
      <HypePreview slides={slides} live compact />

      {/* Compact Event Discovery Tabs & Filter Drawer (without duplicate search box) */}
      <FeedDiscoveryControls
        initialTab={discoveryTab}
        initialSort={discoverySort}
        initialQuery={eqParam}
        initialLocation={activeLocation}
        initialTags={rawTagsList}
        savedView={filters.view}
        topicTag={filters.tag}
        availableTags={discovery.availableTags}
      />
    </div>
  );

  const centerDiscoveryAndPosts = (
    <div className="space-y-6">
        {hasExplicitEventFilter ? (
          <section aria-labelledby="filtered-events-heading" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="filtered-events-heading" className="text-lg font-bold text-[#0F1F18]">
                {discoveryTab === 'FOLLOWING'
                  ? <FeedText k="feed.discovery.followingEventsHeading" />
                  : discoveryTab === 'TRENDING'
                    ? <FeedText k="feedExtra.trendingEventsHeading" />
                    : discoveryTab === 'LATEST'
                      ? <FeedText k="feedExtra.latestEventsHeading" />
                      : <FeedText k="feedExtra.filteredEventsHeading" />}
              </h2>
              <span className="text-xs font-medium text-[#475B50]">
                {filteredEvents.length}{' '}
                <FeedText k={filteredEvents.length === 1 ? 'feed.discovery.eventCountOne' : 'feed.discovery.eventCountMany'} />
              </span>
            </div>

            {filteredEvents.length > 0 ? (
              <div className="space-y-3">
                {filteredEvents.slice(0, 10).map((item) => (
                  <InformationFirstEventCard
                    key={item.event.id}
                    event={item.event}
                    isAuthenticated={Boolean(identity)}
                    reason={item.reason}
                    isOutsideInterests={item.isOutsideInterests}
                    isTrending={discoveryTab === 'TRENDING'}
                  />
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-[#DFE7E0] bg-white p-5 space-y-2">
                <p className="text-sm font-semibold text-[#0F1F18]">
                  <FeedText k="feed.discovery.noEventsMatchFilters" />
                </p>
                <p className="text-xs text-[#475B50]">
                  <FeedText k="feed.discovery.clearDiscoveryFiltersHint" />
                </p>
                <Link href="/feed" className="inline-flex min-h-9 items-center text-xs font-semibold text-[#064E3B] underline">
                  <FeedText k="feed.discovery.resetDiscoveryFilters" />
                </Link>
              </div>
            )}
          </section>
        ) : discovery.events.length > 0 ? (
          <div className="space-y-7">
            {/* A. Trending for You */}
            <section aria-labelledby="trending-for-you-heading" className="space-y-3">
              <div className="flex items-end justify-between gap-2">
                <div>
                  <h2 id="trending-for-you-heading" className="text-lg font-bold tracking-tight text-[#0F1F18]">
                    <FeedText k="feed.trending.heading" />
                  </h2>
                  <p className="text-xs text-[#475B50]">
                    <FeedText k="feed.trending.subtitle" />
                  </p>
                </div>
                <Link href="/feed?tab=TRENDING" className="text-xs font-semibold text-[#064E3B] hover:underline">
                  <FeedText k="feed.trending.seeTrending" />
                </Link>
              </div>
              <div className="space-y-3">
                {trendingToRender.map((item) => (
                  <InformationFirstEventCard
                    key={item.event.id}
                    event={item.event}
                    isAuthenticated={Boolean(identity)}
                    reason={item.reason}
                    isTrending
                    isOutsideInterests={item.isOutsideInterests}
                  />
                ))}
              </div>
            </section>

            {/* B. Popular in Your Interests */}
            <section aria-labelledby="popular-interests-heading" className="space-y-3">
              <div className="flex items-end justify-between gap-2">
                <div>
                  <h2 id="popular-interests-heading" className="text-lg font-bold tracking-tight text-[#0F1F18]">
                    <FeedText k="feed.popularInterests.heading" />
                  </h2>
                  <p className="text-xs text-[#475B50]">
                    <FeedText k="feed.popularInterests.subtitle" />
                  </p>
                </div>
                <Link href="/settings#profile-topics-heading" className="text-xs font-semibold text-[#064E3B] hover:underline">
                  <FeedText k="settings.editInterests" />
                </Link>
              </div>

              {discovery.recommendations.popularInInterests.length > 0 ? (
                <div className="space-y-3">
                  {discovery.recommendations.popularInInterests.slice(0, 3).map((item) => (
                    <InformationFirstEventCard
                      key={`int-${item.event.id}`}
                      event={item.event}
                      isAuthenticated={Boolean(identity)}
                      reason={item.reason}
                    />
                  ))}
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DFE7E0] bg-white p-4">
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-[#0F1F18]">
                      <FeedText
                        k={
                          interests.length > 0
                            ? 'feed.popularInterests.emptyWithInterests'
                            : 'feed.popularInterests.emptyNoInterests'
                        }
                      />
                    </p>
                    <p className="text-xs text-[#475B50]">
                      <FeedText k="feed.popularInterests.emptyDesc" />
                    </p>
                  </div>
                  <Link
                    href="/settings#profile-topics-heading"
                    className="inline-flex min-h-10 items-center rounded-lg border border-[#047857] bg-[#EEF5F0] px-3.5 text-xs font-semibold text-[#064E3B] hover:bg-[#E1EDE4]"
                  >
                    <FeedText k="feed.greeting.customizeInterests" />
                  </Link>
                </div>
              )}
            </section>

            {/* C. Upcoming in Your Area */}
            {(activeLocation || discovery.recommendations.upcomingNearYou.length > 0) && (
              <section aria-labelledby="upcoming-area-heading" className="space-y-3">
                <div className="flex items-end justify-between gap-2">
                  <div>
                    <h2 id="upcoming-area-heading" className="text-lg font-bold tracking-tight text-[#0F1F18]">
                      <FeedText k="feed.upcomingArea.heading" />{activeLocation ? ` · ${activeLocation}` : ''}
                    </h2>
                    <p className="text-xs text-[#475B50]">
                      <FeedText k="feed.upcomingArea.subtitle" />
                    </p>
                  </div>
                  <Link href="/settings#profile-basics-heading" className="text-xs font-semibold text-[#064E3B] hover:underline">
                    <FeedText k="feed.upcomingArea.changeLocation" />
                  </Link>
                </div>
                {upcomingToRender.length > 0 ? (
                  <div className="space-y-3">
                    {upcomingToRender.map((item) => (
                      <InformationFirstEventCard
                        key={`loc-${item.event.id}`}
                        event={item.event}
                        isAuthenticated={Boolean(identity)}
                        reason={item.reason}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="rounded-xl border border-[#DFE7E0] bg-white px-4 py-3 text-xs text-[#475B50]">
                    <FeedText k="feed.upcomingArea.emptyPrefix" /> &ldquo;{activeLocation}&rdquo;.
                  </p>
                )}
              </section>
            )}

            {/* D. Recently Added & E. Discover Something New */}
            {recentToRender.length > 0 && (
              <section aria-labelledby="recently-added-heading" className="space-y-3">
                <div className="flex items-end justify-between gap-2">
                  <div>
                    <h2 id="recently-added-heading" className="text-lg font-bold tracking-tight text-[#0F1F18]">
                      <FeedText k="feed.recentlyAdded.heading" />
                    </h2>
                    <p className="text-xs text-[#475B50]"><FeedText k="feed.recentlyAdded.subtitle" /></p>
                  </div>
                  <Link href="/feed?tab=LATEST" className="text-xs font-semibold text-[#064E3B] hover:underline">
                    <FeedText k="feed.recentlyAdded.viewLatest" />
                  </Link>
                </div>
                <div className="space-y-3">
                  {recentToRender.map((item) => (
                    <InformationFirstEventCard
                      key={`rec-${item.event.id}`}
                      event={item.event}
                      isAuthenticated={Boolean(identity)}
                      reason={item.reason}
                    />
                  ))}
                </div>
              </section>
            )}

            {discovery.recommendations.discoverSomethingNew.length > 0 && (
              <section aria-labelledby="discover-new-heading" className="space-y-3">
                <div className="flex items-end justify-between gap-2">
                  <div>
                    <h2 id="discover-new-heading" className="inline-flex items-center gap-1.5 text-lg font-bold tracking-tight text-[#0F1F18]">
                      <Compass className="size-4 text-[#047857]" aria-hidden="true" />
                      <span><FeedText k="feed.discoverNew.heading" /></span>
                    </h2>
                    <p className="text-xs text-[#475B50]">
                      <FeedText k="feed.discoverNew.subtitle" />
                    </p>
                  </div>
                  <Link href="/topics" className="text-xs font-semibold text-[#064E3B] hover:underline">
                    <FeedText k="feed.discoverNew.browseAllTags" />
                  </Link>
                </div>
                <div className="space-y-3">
                  {discovery.recommendations.discoverSomethingNew.slice(0, 2).map((item) => (
                    <InformationFirstEventCard
                      key={`new-${item.event.id}`}
                      event={item.event}
                      isAuthenticated={Boolean(identity)}
                      reason={item.reason}
                      isOutsideInterests
                    />
                  ))}
                </div>
              </section>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DFE7E0] bg-white p-4">
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-[#0F1F18]"><FeedText k="feed.noEvents.heading" /></p>
              <p className="text-xs text-[#475B50]">
                <FeedText k="feed.noEvents.subtitle" />
              </p>
            </div>
            <Link
              href="/settings#profile-topics-heading"
              className="inline-flex min-h-10 items-center rounded-lg border border-[#047857] bg-[#EEF5F0] px-3.5 text-xs font-semibold text-[#064E3B] hover:bg-[#E1EDE4]"
            >
              <FeedText k="settings.editInterests" />
            </Link>
          </div>
        )}

        {/* Secondary Social Companion Stream (visually subordinate to event discovery) */}
        <section aria-labelledby="community-activity-heading" className="space-y-4 border-t border-[#DFE7E0] pt-6">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 id="community-activity-heading" className="text-lg font-bold tracking-tight text-[#0F1F18]">
                <FeedText k="feed.activity.heading" />
              </h2>
              <p className="text-xs text-[#475B50]">
                <FeedText k="feed.activity.subtitle" />
              </p>
            </div>
            <Link href="/archives" className="text-xs font-semibold text-[#064E3B] hover:underline">
              Announcements &amp; Document Archive
            </Link>
          </div>

          {identity ? (
            <FeedComposerToggle
              key={identity.userId}
              viewerId={identity.userId}
              viewerName={identity.profile.full_name}
              viewerAvatar={identity.profile.avatar_url}
              organizations={allowedPublishOrgs}
              events={discovery.events}
            />
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DFE7E0] bg-white p-4">
              <p className="text-sm text-[#475B50]">
                <FeedText k="feed.activity.signInPrompt" />
              </p>
              <Link
                href="/login?next=%2Ffeed%23compose"
                className="btn-tactile inline-flex min-h-11 items-center rounded-xl bg-[#064E3B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#043927]"
              >
                <FeedText k="feed.activity.signInToPost" />
              </Link>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <nav aria-label="Feed views" className="flex flex-wrap gap-1.5">
              {[
                ['FOR_YOU', 'feed.discovery.forYou'],
                ['FOLLOWING', 'feed.discovery.following'],
                ['SAVED', 'feed.views.savedPosts'],
              ].map(([value, labelKey]) => (
                <Link
                  key={value}
                  href={href(value)}
                  aria-current={filters.view === value ? 'page' : undefined}
                  className={`inline-flex min-h-10 items-center rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    filters.view === value
                      ? 'border-[#064E3B] bg-[#064E3B] text-white'
                      : 'border-[#DFE7E0] bg-white text-[#0F1F18] hover:bg-[#EEF5F0]'
                  }`}
                >
                  <FeedText k={labelKey} />
                </Link>
              ))}
            </nav>

            <form
              action="/feed"
              aria-label="Filter feed by topic"
              className="relative flex flex-wrap items-center gap-2"
            >
              <input type="hidden" name="view" value={filters.view} />
              <label htmlFor="feed-topic-tag" className="sr-only">
                <FeedText k="feedExtra.topicTagSrOnly" />
              </label>
              <input
                id="feed-topic-tag"
                name="tag"
                defaultValue={filters.tag}
                maxLength={100}
                placeholder={translate(locale, 'feedExtra.filterTopicPlaceholder')}
                className="min-h-10 w-36 rounded-lg border border-[#DFE7E0] bg-white px-3 text-xs text-[#0F1F18] placeholder-[#475B50] focus:border-[#064E3B] focus-visible:outline-none sm:w-44"
              />
              <button
                type="submit"
                className="btn-tactile min-h-10 rounded-lg border border-[#CFE0D4] bg-white px-3.5 text-xs font-semibold text-[#064E3B] hover:bg-[#EEF5F0]"
              >
                <FeedText k="feedExtra.filterTopicBtn" />
              </button>
              {filters.tag && (
                <Link
                  href={`/feed?view=${filters.view}`}
                  className="inline-flex min-h-10 items-center text-xs font-semibold text-[#064E3B] underline"
                >
                  <FeedText k="feedExtra.clearTopic" />
                </Link>
              )}
            </form>
          </div>

          {filters.view === 'FOR_YOU' && (
            <details className="text-sm text-[#475B50]">
              <summary className="flex min-h-10 cursor-pointer items-center font-medium">
                <FeedText k="feed.ranking.summary" />
              </summary>
              <p className="mt-1 text-xs leading-relaxed">
                <FeedText k="feed.ranking.description" />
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
                  ? <FeedText k="feed.views.noFollowingUpdatesTitle" />
                  : filters.view === 'SAVED'
                    ? <FeedText k="feed.views.noSavedPostsTitle" />
                    : <FeedText k="feedExtra.noCommunityUpdates" />}
              </h2>
              <p className="text-sm text-[#475B50]">
                {filters.view === 'FOLLOWING'
                  ? <FeedText k="feed.views.noFollowingUpdatesDesc" />
                  : filters.view === 'SAVED'
                    ? <FeedText k="feed.views.noSavedPostsDesc" />
                    : <FeedText k="feedExtra.noCommunityUpdatesDesc" />}
              </p>
              <Link
                href={filters.view === 'FOLLOWING' ? '/connections' : '/feed#compose'}
                className="inline-flex min-h-10 items-center font-semibold text-[#064E3B] underline"
              >
                {filters.view === 'FOLLOWING' ? <FeedText k="feed.views.findCommunity" /> : <FeedText k="feed.views.shareAnUpdate" />}
              </Link>
              {!identity && (
                <Link
                  href="/login?next=%2Ffeed"
                  className="ml-4 inline-flex min-h-10 items-center font-semibold text-[#064E3B] underline"
                >
                  <FeedText k="nav.signIn" />
                </Link>
              )}
            </div>
          )}

          {page.nextCursor && (
            <Link
              href={href(filters.view, page.nextCursor)}
              className="inline-flex min-h-11 items-center font-semibold text-[#064E3B] underline"
            >
              <FeedText k="feedExtra.morePosts" />
            </Link>
          )}
        </section>
            </div>
          );

          const rightRailBody = (
            <div className="space-y-3">
              {/* 1. Upcoming events */}
              <section aria-labelledby="live-upcoming" className="editorial-surface rounded-2xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h2 id="live-upcoming" className="text-sm font-bold text-[#0F1F18]">
                    <FeedText k="feed.sidebar.upcomingEvents" />
                  </h2>
                  <Link href="/events" className="text-xs font-semibold text-[#064E3B] hover:underline">
                    <FeedText k="feed.sidebar.seeAll" />
                  </Link>
                </div>
                {discovery.events.filter((e) => !e.cancelled_at).length > 0 ? (
                  <ul className="space-y-2">
                    {discovery.events
                      .filter((event) => !event.cancelled_at)
                      .slice(0, 2)
                      .map((event) => {
                        const tile = formatDateTile(event.event_date, locale);
                        const thumb = event.poster_url || '/images/ui/event-thumb-community.jpg';
                        return (
                          <li
                            key={event.id}
                            className="flex items-center gap-2.5 rounded-xl border border-[#DFE7E0]/80 bg-[#F9FAF8] p-2 transition-colors hover:border-[#047857]/40 hover:bg-white"
                          >
                            <div className="relative size-10 shrink-0 overflow-hidden rounded-lg border border-[#DFE7E0] bg-[#EEF5F0]">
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
                              <p className="truncate text-[11px] text-[#475B50]">
                                {tile.month} {tile.day} · {event.organization_name}
                              </p>
                            </div>
                          </li>
                        );
                      })}
                  </ul>
                ) : (
                  <p className="text-xs text-[#475B50]"><FeedText k="feed.sidebar.noUpcomingEvents" /></p>
                )}
              </section>

              {/* 2. Organizations You Follow */}
              {identity && (
                <section aria-labelledby="followed-orgs-heading" className="editorial-surface rounded-2xl p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h2 id="followed-orgs-heading" className="text-sm font-bold text-[#0F1F18]">
                      <FeedText k="feed.sidebar.orgsYouFollow" />
                    </h2>
                    <Link href="/connections?mode=ORGANIZATIONS&following=FOLLOWING" className="text-xs font-semibold text-[#064E3B] hover:underline">
                      <FeedText k="feed.sidebar.manage" />
                    </Link>
                  </div>
                  {discovery.followedOrganizations.length > 0 ? (
                    <ul className="space-y-1.5">
                      {discovery.followedOrganizations.slice(0, 2).map((org) => (
                        <li
                          key={org.id}
                          className="flex items-center gap-2 rounded-xl border border-[#DFE7E0]/80 bg-[#F9FAF8] p-2 hover:bg-white"
                        >
                          <AvatarBadge src={org.logoUrl} name={org.name} className="size-8 shrink-0 text-xs" />
                          <div className="min-w-0 flex-1">
                            <Link href={`/org/${org.slug}`} className="block truncate text-xs font-bold text-[#0F1F18] hover:text-[#064E3B]">
                              {org.name}
                            </Link>
                            <p className="truncate text-[11px] text-[#475B50]">
                              <LocalizedEventCategory category={org.category} />
                            </p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-[#475B50]">
                      <FeedText k="feed.sidebar.followedOrgsEmpty" />
                    </p>
                  )}
                </section>
              )}

              {/* 3. Suggested Organizations */}
              <section aria-labelledby="live-recommended" className="editorial-surface rounded-2xl p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h2 id="live-recommended" className="text-sm font-bold text-[#0F1F18]">
                    <FeedText k="feed.sidebar.suggestedOrgs" />
                  </h2>
                  <Link href="/organizations" className="text-xs font-semibold text-[#064E3B] hover:underline">
                    <FeedText k="feed.sidebar.seeAll" />
                  </Link>
                </div>
                {discovery.suggestedOrganizations.length > 0 ? (
                  <ul className="space-y-1.5">
                    {discovery.suggestedOrganizations.slice(0, 2).map((org) => (
                      <li
                        key={org.id}
                        className="flex items-center gap-2 rounded-xl border border-[#DFE7E0]/80 bg-[#F9FAF8] p-2 transition-colors hover:border-[#047857]/40 hover:bg-white"
                      >
                        <AvatarBadge src={org.logoUrl || null} name={org.name} className="size-8 shrink-0 text-xs" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1">
                            <Link
                              href={`/org/${org.slug}`}
                              className="block truncate text-xs font-bold text-[#0F1F18] hover:text-[#064E3B] hover:underline"
                            >
                              {org.name}
                            </Link>
                            <OrganizationVerifiedBadge verified={org.verifiedStatus === 'VERIFIED'} compact />
                          </div>
                          <p className="truncate text-[11px] text-[#475B50]">
                            <LocalizedEventCategory category={org.category} /> ·{' '}
                            <FeedText
                              k="feedExtra.memberCount"
                              values={{
                                count: org.memberCount,
                                word: translate(
                                  locale,
                                  org.memberCount === 1 ? 'feedExtra.memberOne' : 'feedExtra.memberMany'
                                ),
                              }}
                            />
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-[#475B50]">
                    <FeedText k="feedExtra.noSuggestions" />
                  </p>
                )}
              </section>
            </div>
          );

  return (
    <>
      <DocumentTitle k="nav.home" />
      <FeedSplitLayout
        centerTopBar={greetingBanner}
        centerBody={centerDiscoveryAndPosts}
        rightRailBody={rightRailBody}
      />
    </>
  );
}
