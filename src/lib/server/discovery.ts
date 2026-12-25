import 'server-only';
import { getServerReadClient } from '../auth/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../auth/database';
import {
  buildDiscoveryRecommendations,
  suggestRelatedInterestTags,
  type DiscoveryRecommendations,
  type TagSummary,
} from '../discovery';
import type { VisibleEvent } from '../events';
import type { AccountOrganization, VisibleOrganization } from '../organizations';
import type { VisibleProfile } from '../profiles';
import { getCommunityHype } from './community';
import { withEventLifecycle } from './events';
import { listAccountOrganizations, listVisibleOrganizations } from './organizations';
import { getVisibleProfile } from './profiles';
import { getTrendingTags, searchTags } from './tags';

export interface PublicHomepageDiscovery {
  trendingEvents: VisibleEvent[];
  popularCommunities: VisibleOrganization[];
  trendingTags: TagSummary[];
}

export interface FollowedOrgSummary {
  id: string;
  name: string;
  slug: string;
  category: string;
  mission: string;
  logoUrl: string | null;
  verified: boolean;
}

export interface GeneralUserDiscoveryData {
  profile: VisibleProfile | null;
  events: VisibleEvent[];
  savedEvents: VisibleEvent[];
  recommendations: DiscoveryRecommendations;
  followedOrganizations: FollowedOrgSummary[];
  suggestedOrganizations: VisibleOrganization[];
  recentlyActiveCommunities: VisibleOrganization[];
  accountOrganizations: AccountOrganization[];
  trendingTags: TagSummary[];
  availableTags: TagSummary[];
  suggestedTags: { slug: string; name: string; reason: string }[];
}

async function fetchDiscoveryEventPool(limit = 36): Promise<VisibleEvent[]> {
  const client = await getServerReadClient();
  if (!client) return [];
  try {
    const upcomingRes = await client.rpc('visible_events', {
      period_filter: 'UPCOMING',
      page_size: limit,
    });
    const upcomingRaw = (!upcomingRes.error && Array.isArray(upcomingRes.data) ? upcomingRes.data : []) as VisibleEvent[];
    if (upcomingRaw.length >= 6) {
      return await withEventLifecycle(upcomingRaw, false);
    }
    const allRes = await client.rpc('visible_events', {
      period_filter: 'ALL',
      page_size: limit,
    });
    const allRaw = (!allRes.error && Array.isArray(allRes.data) ? allRes.data : upcomingRaw) as VisibleEvent[];
    return await withEventLifecycle(allRaw, false);
  } catch {
    return [];
  }
}

export async function getPublicHomepageDiscovery(): Promise<PublicHomepageDiscovery> {
  const [events, hype, orgResult, tags] = await Promise.all([
    fetchDiscoveryEventPool(18),
    getCommunityHype().catch(() => []),
    listVisibleOrganizations({ q: '', category: 'ALL', verified: 'ALL', recruitment: 'ALL' }).catch(() => ({
      organizations: [] as VisibleOrganization[],
      nextCursor: null,
      categories: [] as string[],
    })),
    getTrendingTags(10),
  ]);

  const hypeOrder = new Map(hype.filter((item) => item.kind === 'EVENT').map((item, idx) => [item.id, idx]));
  const activeEvents = events.filter((event) => !event.cancelled_at);
  const trendingEvents = [...activeEvents]
    .sort((a, b) => {
      const aHype = hypeOrder.get(a.id);
      const bHype = hypeOrder.get(b.id);
      if (aHype !== undefined && bHype !== undefined) return aHype - bHype;
      if (aHype !== undefined) return -1;
      if (bHype !== undefined) return 1;
      const bSignal = (b.registered_count || 0) * 2 + (b.bookmarkCount || 0) * 3;
      const aSignal = (a.registered_count || 0) * 2 + (a.bookmarkCount || 0) * 3;
      if (bSignal !== aSignal) return bSignal - aSignal;
      return a.event_date.localeCompare(b.event_date);
    })
    .slice(0, 6);

  const popularCommunities = [...orgResult.organizations]
    .sort((a, b) => {
      const av = a.verifiedStatus === 'VERIFIED' ? 1 : 0;
      const bv = b.verifiedStatus === 'VERIFIED' ? 1 : 0;
      if (bv !== av) return bv - av;
      return (b.memberCount || 0) - (a.memberCount || 0);
    })
    .slice(0, 6);

  return {
    trendingEvents,
    popularCommunities,
    trendingTags: tags,
  };
}

export async function getGeneralUserDiscovery(
  client: SupabaseClient<Database> | null,
  viewerId: string | null,
  fallbackLocation = ''
): Promise<GeneralUserDiscoveryData> {
  const [profile, events, hype, orgResult, followedRes, trendingTags, availableTags, accountOrganizations] = await Promise.all([
    viewerId ? getVisibleProfile(viewerId).catch(() => null) : Promise.resolve(null),
    fetchDiscoveryEventPool(36),
    getCommunityHype().catch(() => []),
    listVisibleOrganizations({ q: '', category: 'ALL', verified: 'ALL', recruitment: 'ALL' }).catch(() => ({
      organizations: [] as VisibleOrganization[],
      nextCursor: null,
      categories: [] as string[],
    })),
    client && viewerId
      ? client.rpc('network_organizations', { search_text: '', following_only: true, page_size: 12 }).then(
          (res) => (!res.error && Array.isArray(res.data) ? res.data : []),
          () => []
        )
      : Promise.resolve([]),
    getTrendingTags(12),
    searchTags('', 30),
    client && viewerId ? listAccountOrganizations(client, viewerId).catch(() => []) : Promise.resolve([]),
  ]);

  const orgSlugMap = new Map(orgResult.organizations.map((org) => [org.id, org.slug]));
  const followedOrganizations: FollowedOrgSummary[] = followedRes.map((row) => {
    const id = String(row.id || '');
    const maybeSlug = (row as Record<string, unknown>).slug;
    return {
      id,
      name: String(row.name || ''),
      slug: typeof maybeSlug === 'string' && maybeSlug ? maybeSlug : orgSlugMap.get(id) || id,
      category: String(row.category || ''),
      mission: String(row.mission || ''),
      logoUrl: (row.logoUrl ?? null) as string | null,
      verified: Boolean(row.verified),
    };
  });

  const followedOrgIds = new Set(followedOrganizations.map((org) => org.id));
  const hypeEventIds = new Set(hype.filter((item) => item.kind === 'EVENT').map((item) => item.id));
  const interests = profile?.eventPreferences || [];
  const preferredLocation = fallbackLocation || profile?.preferredLocation || '';

  const recommendations = buildDiscoveryRecommendations(events, {
    interests,
    interestPriorities: profile?.interestPriorities || {},
    preferredLocation,
    followedOrgIds,
    hypeEventIds,
  });

  const savedEvents = events.filter((event) => Boolean(event.bookmarked) && !event.cancelled_at);
  const suggestedOrganizations = orgResult.organizations
    .filter((org) => !followedOrgIds.has(org.id))
    .slice(0, 4);

  const eventActiveOrgIds = new Set(events.filter((e) => !e.cancelled_at).map((e) => e.organization_id));
  const recentlyActiveCommunities = orgResult.organizations
    .filter((org) => eventActiveOrgIds.has(org.id))
    .slice(0, 4);

  const suggestedTags = suggestRelatedInterestTags({
    savedInterests: interests,
    followedOrgCategories: followedOrganizations.map((org) => org.category),
    availableTags: trendingTags,
  });

  return {
    profile,
    events,
    savedEvents,
    recommendations,
    followedOrganizations,
    suggestedOrganizations,
    recentlyActiveCommunities: recentlyActiveCommunities.length ? recentlyActiveCommunities : orgResult.organizations.slice(0, 4),
    accountOrganizations,
    trendingTags,
    availableTags,
    suggestedTags,
  };
}
