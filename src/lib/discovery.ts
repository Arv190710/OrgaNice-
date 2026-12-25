import { eventCategoryLabels, type EventCategory } from './event-categories';
import type { VisibleEvent } from './events';
import type { InterestPriorityLevel } from './profiles';
import { normalizeTag } from './tags';

export interface InterestCategoryDefinition {
  slug: string;
  label: string;
  subTags: string[];
}

export const INTEREST_CATALOG: InterestCategoryDefinition[] = [
  { slug: 'environment', label: 'Environment', subTags: ['Sustainability', 'Climate Action', 'Recycling', 'Urban Gardening', 'Conservation'] },
  { slug: 'education', label: 'Education', subTags: ['Literacy', 'Mentoring', 'Workshops'] },
  { slug: 'technology', label: 'Technology', subTags: ['AI', 'Programming', 'Robotics', 'Innovation', 'Startups'] },
  { slug: 'sports', label: 'Sports', subTags: ['Running'] },
  { slug: 'social-impact', label: 'Social Impact', subTags: ['Community Development', 'Volunteering'] },
  { slug: 'arts-culture', label: 'Arts & Culture', subTags: ['Music'] },
  { slug: 'volunteering', label: 'Volunteering', subTags: ['Mentoring', 'Community', 'Social Impact'] },
  { slug: 'entrepreneurship', label: 'Entrepreneurship', subTags: ['Startups', 'Innovation'] },
  { slug: 'health-wellness', label: 'Health & Wellness', subTags: ['Running'] },
  { slug: 'animal-welfare', label: 'Animal Welfare', subTags: ['Conservation'] },
  { slug: 'community-development', label: 'Community Development', subTags: ['Community', 'Urban Gardening'] },
  { slug: 'science', label: 'Science', subTags: ['Robotics', 'Climate Action'] },
  { slug: 'music', label: 'Music', subTags: ['Arts & Culture'] },
  { slug: 'gaming', label: 'Gaming', subTags: [] },
];

export interface TagSummary {
  id: string;
  slug: string;
  name: string;
  categoryDomain: string | null;
  description?: string | null;
  eventCount: number;
  orgCount: number;
  postCount: number;
  activityScore: number;
}

export type DiscoveryTab = 'FOR_YOU' | 'TRENDING' | 'FOLLOWING' | 'LATEST' | 'SAVED';
export type DiscoverySort = 'RELEVANCE' | 'TRENDING' | 'NEWEST' | 'UPCOMING';

export interface RecommendedEventItem {
  event: VisibleEvent;
  reason: string | null;
  score: number;
  matchedInterests: { slug: string; priority: InterestPriorityLevel | 'RELATED' }[];
  matchesLocation: boolean;
  isFromFollowedOrg: boolean;
  isOutsideInterests: boolean;
  popularitySignal: number;
}

export interface DiscoveryRecommendations {
  hasSavedInterests: boolean;
  trendingForYou: RecommendedEventItem[];
  popularInInterests: RecommendedEventItem[];
  upcomingNearYou: RecommendedEventItem[];
  recentlyAdded: RecommendedEventItem[];
  discoverSomethingNew: RecommendedEventItem[];
}

export function eventTagSlugs(event: VisibleEvent): string[] {
  const fromTags = (event.tags || []).map((t) => normalizeTag(t)).filter(Boolean);
  const categorySlug = normalizeTag(event.category);
  const set = new Set<string>(fromTags);
  if (categorySlug) set.add(categorySlug);
  const categoryLabel = eventCategoryLabels[event.category as EventCategory];
  if (categoryLabel) {
    const labelSlug = normalizeTag(categoryLabel);
    if (labelSlug) set.add(labelSlug);
  }
  return Array.from(set);
}

function eventDisplayTagLabel(slug: string, event: VisibleEvent): string {
  const detail = event.tagDetails?.find((item) => item.slug === slug);
  if (detail?.name) return detail.name;
  const catalogMatch = INTEREST_CATALOG.find((item) => item.slug === slug);
  if (catalogMatch) return catalogMatch.label;
  return slug
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function popularityScore(event: VisibleEvent, hypeIds?: Set<string>): number {
  const registrations = Number(event.registered_count || 0);
  const bookmarks = Number(event.bookmarkCount || 0);
  const hypeBoost = hypeIds?.has(event.id) ? 6 : 0;
  return registrations * 2 + bookmarks * 3 + hypeBoost;
}

function locationMatches(locationValue: string, event: VisibleEvent): boolean {
  const clean = locationValue.trim().toLowerCase();
  if (!clean) return false;
  if (clean === 'online') return Boolean(event.is_online);
  const tokens = clean.split(/[\s,/-]+/).filter((t) => t.length >= 3);
  const haystack = `${event.location} ${event.organization_name}`.toLowerCase();
  if (haystack.includes(clean)) return true;
  return tokens.some((token) => haystack.includes(token));
}

export function scoreEventForViewer(
  event: VisibleEvent,
  options: {
    interests: string[];
    interestPriorities?: Record<string, InterestPriorityLevel>;
    preferredLocation?: string;
    followedOrgIds?: Set<string>;
    hypeEventIds?: Set<string>;
  }
): RecommendedEventItem {
  const priorityMap = new Map<string, InterestPriorityLevel>();
  Object.entries(options.interestPriorities || {}).forEach(([rawKey, level]) => {
    const slug = normalizeTag(rawKey);
    if (slug) priorityMap.set(slug, level);
  });

  const interestSet = new Set<string>();
  const interestDisplayBySlug = new Map<string, string>();
  options.interests.forEach((raw) => {
    const slug = normalizeTag(raw);
    if (slug) {
      interestSet.add(slug);
      interestDisplayBySlug.set(slug, raw.replace(/^#+/, '').trim() || slug);
    }
  });

  const tags = eventTagSlugs(event);
  const matchedInterests: { slug: string; priority: InterestPriorityLevel | 'RELATED' }[] = [];
  let interestScore = 0;

  tags.forEach((slug) => {
    if (interestSet.has(slug)) {
      const priority = priorityMap.get(slug) || 'PRIMARY';
      matchedInterests.push({ slug, priority });
      interestScore += priority === 'PRIMARY' ? 12 : 7;
    }
  });

  // Also check sub-tag relationships inside catalog cleanly
  if (matchedInterests.length === 0 && interestSet.size > 0) {
    for (const category of INTEREST_CATALOG) {
      const subSlugs = category.subTags.map((s) => normalizeTag(s));
      const userFollowsDomain = interestSet.has(category.slug) || subSlugs.some((s) => interestSet.has(s));
      const eventMatchesDomain = tags.includes(category.slug) || subSlugs.some((s) => tags.includes(s));
      if (userFollowsDomain && eventMatchesDomain) {
        const hitSlug = tags.find((t) => t === category.slug || subSlugs.includes(t)) || category.slug;
        matchedInterests.push({ slug: hitSlug, priority: 'RELATED' });
        interestScore += 4;
        break;
      }
    }
  }

  const isFromFollowedOrg = Boolean(options.followedOrgIds?.has(event.organization_id));
  const matchesLocation = locationMatches(options.preferredLocation || '', event);
  const pop = popularityScore(event, options.hypeEventIds);
  const orgBoost = isFromFollowedOrg ? 8 : 0;
  const locBoost = matchesLocation ? 5 : 0;
  const verifiedBoost = event.organizer_verified ? 1 : 0;

  const isOutsideInterests = interestSet.size > 0 && matchedInterests.length === 0 && !isFromFollowedOrg;

  let reason: string | null = null;
  if (matchedInterests.length > 0) {
    const topMatch = [...matchedInterests].sort((a, b) => {
      const rank = (p: InterestPriorityLevel | 'RELATED') => (p === 'PRIMARY' ? 0 : p === 'SECONDARY' ? 1 : 2);
      return rank(a.priority) - rank(b.priority);
    })[0];
    const label = interestDisplayBySlug.get(topMatch.slug) || eventDisplayTagLabel(topMatch.slug, event);
    if (topMatch.priority === 'PRIMARY') {
      reason = `Because you follow #${label}`;
    } else if (topMatch.priority === 'SECONDARY') {
      reason = `Related to your interest in #${label}`;
    } else {
      reason = `Popular in #${label}`;
    }
  } else if (isFromFollowedOrg) {
    reason = 'New event from an organization you follow';
  } else if (matchesLocation && options.preferredLocation?.trim()) {
    reason = `Upcoming near ${options.preferredLocation.trim()}`;
  } else if (interestSet.size > 0) {
    reason = 'Outside your current interests';
  }

  return {
    event,
    reason,
    score: interestScore + orgBoost + locBoost + pop * 0.5 + verifiedBoost,
    matchedInterests,
    matchesLocation,
    isFromFollowedOrg,
    isOutsideInterests,
    popularitySignal: pop,
  };
}

export function buildDiscoveryRecommendations(
  events: VisibleEvent[],
  options: {
    interests: string[];
    interestPriorities?: Record<string, InterestPriorityLevel>;
    preferredLocation?: string;
    followedOrgIds?: Set<string>;
    hypeEventIds?: Set<string>;
  }
): DiscoveryRecommendations {
  const activeEvents = events.filter((event) => !event.cancelled_at);
  const hasSavedInterests = options.interests.some((item) => Boolean(normalizeTag(item)));
  const scored = activeEvents.map((event) => scoreEventForViewer(event, options));

  const compareUpcomingDate = (a: RecommendedEventItem, b: RecommendedEventItem) =>
    a.event.event_date.localeCompare(b.event.event_date) || a.event.event_time.localeCompare(b.event.event_time);

  const interestMatched = scored.filter((item) => item.matchedInterests.length > 0 || item.isFromFollowedOrg);

  // A. Trending for You: popular events prioritizing user interests
  const trendingForYou = [...(interestMatched.length > 0 ? interestMatched : scored)]
    .sort((a, b) => (b.popularitySignal + b.score) - (a.popularitySignal + a.score) || compareUpcomingDate(a, b))
    .slice(0, 6);

  // B. Popular in Your Interests: affinity-weighted match regardless of crowd size
  const popularInInterests = [...interestMatched]
    .sort((a, b) => {
      const aPrimary = a.matchedInterests.some((m) => m.priority === 'PRIMARY') ? 1 : 0;
      const bPrimary = b.matchedInterests.some((m) => m.priority === 'PRIMARY') ? 1 : 0;
      if (bPrimary !== aPrimary) return bPrimary - aPrimary;
      return b.score - a.score || compareUpcomingDate(a, b);
    })
    .slice(0, 6);

  // C. Upcoming in Your Area
  const upcomingNearYou = scored
    .filter((item) => item.matchesLocation)
    .sort(compareUpcomingDate)
    .slice(0, 6);

  // D. Recently Added (or upcoming matched sorted by freshness / soonest availability)
  const recentlyAdded = [...(interestMatched.length > 0 ? interestMatched : scored)]
    .sort((a, b) => b.event.revision - a.event.revision || compareUpcomingDate(a, b))
    .slice(0, 6);

  // E. Discover Something New: events genuinely outside current interests
  const discoverSomethingNew = scored
    .filter((item) => item.isOutsideInterests)
    .sort((a, b) => b.popularitySignal - a.popularitySignal || compareUpcomingDate(a, b))
    .slice(0, 4);

  return {
    hasSavedInterests,
    trendingForYou,
    popularInInterests,
    upcomingNearYou,
    recentlyAdded,
    discoverSomethingNew,
  };
}

export function suggestRelatedInterestTags(options: {
  savedInterests: string[];
  followedOrgCategories: string[];
  availableTags: TagSummary[];
}): { slug: string; name: string; reason: string }[] {
  const savedSet = new Set(options.savedInterests.map((item) => normalizeTag(item)).filter(Boolean));
  const suggestions = new Map<string, { slug: string; name: string; reason: string }>();

  // 1. Expand from saved interest domains cleanly
  for (const cat of INTEREST_CATALOG) {
    const catFollowed = savedSet.has(cat.slug) || cat.subTags.some((s) => savedSet.has(normalizeTag(s)));
    if (!catFollowed) continue;
    for (const sub of cat.subTags) {
      const subSlug = normalizeTag(sub);
      if (subSlug && !savedSet.has(subSlug) && !suggestions.has(subSlug)) {
        suggestions.set(subSlug, {
          slug: subSlug,
          name: sub,
          reason: `Related to ${cat.label}`,
        });
      }
    }
  }

  // 2. Suggest tags matching followed organizations
  for (const rawCategory of options.followedOrgCategories) {
    const slug = normalizeTag(rawCategory);
    if (slug && !savedSet.has(slug) && !suggestions.has(slug)) {
      const cat = INTEREST_CATALOG.find((item) => item.slug === slug);
      suggestions.set(slug, {
        slug,
        name: cat?.label || rawCategory,
        reason: 'Matches an organization you follow',
      });
    }
  }

  // 3. Suggest active platform tags not yet saved
  for (const tag of options.availableTags) {
    if (!savedSet.has(tag.slug) && !suggestions.has(tag.slug)) {
      suggestions.set(tag.slug, {
        slug: tag.slug,
        name: tag.name,
        reason: 'Active across public events',
      });
    }
  }

  return Array.from(suggestions.values()).slice(0, 8);
}
