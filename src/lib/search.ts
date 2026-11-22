// ==========================================
// src/lib/search.ts
// Global Multi-Entity Search Engine & Faceted Filter Logic
// ==========================================

import {
  EventItem,
  Organization,
  Persona,
  PostItem,
  EventJournal,
  CampaignItem,
} from './types';
import { normalizeTag, extractHashtags } from './tags';

export type SearchEntityType =
  | 'Event'
  | 'Organization'
  | 'People'
  | 'Post'
  | 'Journal'
  | 'Fundraising';

export type SearchCategoryTab =
  | 'All'
  | 'Events'
  | 'Organizations'
  | 'People'
  | 'Posts'
  | 'Journals'
  | 'Fundraising';

export type SearchFormatFilter = 'ALL' | 'ONLINE' | 'IN_PERSON';
export type SearchFeeFilter = 'ALL' | 'FREE' | 'PAID';
export type SearchDateFilter = 'all' | 'upcoming' | 'this_week' | 'this_month' | 'past';

export interface GlobalSearchSuggestions {
  events: EventItem[];
  organizations: Organization[];
  people: Persona[];
  posts: PostItem[];
  journals: EventJournal[];
  campaigns: CampaignItem[];
  tags?: string[];
}

export interface SearchPageOptions {
  query?: string;
  categoryTab?: SearchCategoryTab;
  formatFilter?: SearchFormatFilter;
  feeFilter?: SearchFeeFilter;
  verifiedOnly?: boolean;
  tagFilter?: string;
  categoryDomainFilter?: string;
  dateFilter?: SearchDateFilter;
}

export type SearchResultItem =
  | (EventItem & { entityType: 'Event' })
  | (Organization & { entityType: 'Organization' })
  | (Persona & { entityType: 'People' })
  | (PostItem & { entityType: 'Post' })
  | (EventJournal & { entityType: 'Journal' })
  | (CampaignItem & { entityType: 'Fundraising' });

export interface SearchDataPool {
  events: EventItem[];
  organizations: Organization[];
  personas: Persona[];
  posts: PostItem[];
  journals: EventJournal[];
  campaigns?: CampaignItem[];
  customTags?: string[];
}

/** Only public fields and public posts can contribute discoverable topic names. */
function buildTopicIndex(pool: SearchDataPool) {
  const index = new Map<string, string[]>();
  const put = (kind: SearchEntityType, id: string, values: string[]) => {
    index.set(`${kind}:${id}`, Array.from(new Set(values.map(normalizeTag).filter(Boolean))));
  };
  for (const event of pool.events || []) put('Event', event.id, [...(event.tags || []), event.category]);
  const publicPosts = (pool.posts || []).filter(post => !post.audience || post.audience === 'CAMPUS');
  for (const post of publicPosts) put('Post', post.id, [...(post.tags || []), ...extractHashtags(post.content || '')]);
  for (const org of pool.organizations || []) put('Organization', org.id, [org.category,
    ...(pool.events || []).filter(event => event.organizerId === org.id).flatMap(event => index.get(`Event:${event.id}`) || []),
    ...publicPosts.filter(post => post.organizationId === org.id || (post.authorType === 'ORGANIZATION' && post.authorId === org.id)).flatMap(post => index.get(`Post:${post.id}`) || []),
  ]);
  for (const person of pool.personas || []) {
    if (isPersonaPrivate(person)) continue;
    put('People', person.id, [
      ...((person.fieldVisibility?.skills ?? 'PUBLIC') === 'PUBLIC' ? person.skills || [] : []),
      ...((person.fieldVisibility?.eventPreferences ?? 'PUBLIC') === 'PUBLIC' ? person.eventPreferences || [] : []),
    ]);
  }
  for (const journal of pool.journals || []) if (journal.status === 'PUBLISHED') put('Journal', journal.id, [...(journal.tags || []), ...(index.get(`Event:${journal.eventId}`) || [])]);
  for (const campaign of pool.campaigns || []) put('Fundraising', campaign.id, [campaign.category]);
  return index;
}

/**
 * Checks if a persona is marked private and should be strictly excluded from search indexing and people results.
 */
export function isPersonaPrivate(persona: Persona): boolean {
  if (!persona) return false;
  const pAny = persona as any;
  if (pAny.fieldPrivacy?.name === 'PRIVATE') return true;
  if (pAny.fieldPrivacy === 'PRIVATE') return true;
  if (pAny.fieldVisibility?.name === 'PRIVATE') return true;
  if (pAny.is_private === true) return true;
  return false;
}

/**
 * Executes multi-entity search for header live suggestions.
 * Excludes private profiles and handles extreme inputs (10k chars, regex chars) safely.
 */
export function searchGlobal(
  pool: SearchDataPool,
  query: string
): GlobalSearchSuggestions {
  if (!query || typeof query !== 'string' || !query.trim()) {
    return { events: [], organizations: [], people: [], posts: [], journals: [], campaigns: [], tags: [] };
  }

  const rawTrimmed = query.trim();
  const q = rawTrimmed.replace(/^#+/, '').trim().toLowerCase();
  const rawLower = rawTrimmed.toLowerCase();
  const normTag = rawTrimmed.length <= 120 ? normalizeTag(rawTrimmed) : '';
  const topicIndex = buildTopicIndex(pool);

  const matchesTagString = (tagValue: string): boolean => {
    if (!tagValue) return false;
    const lower = tagValue.toLowerCase();
    if (q && lower.includes(q)) return true;
    if (lower.includes(rawLower)) return true;
    if (normTag && normalizeTag(tagValue).includes(normTag)) return true;
    return false;
  };

  const matchedEvents = (pool.events || []).filter((e) => {
    return (
      (q && e.title && e.title.toLowerCase().includes(q)) ||
      (q && e.category && e.category.toLowerCase().includes(q)) ||
      (q && (e as any).subCategory && (e as any).subCategory.toLowerCase().includes(q)) ||
      (q && e.description && e.description.toLowerCase().includes(q)) ||
      (q && e.organizerName && e.organizerName.toLowerCase().includes(q)) ||
      (e.tags && e.tags.some((t) => matchesTagString(t)))
    );
  });

  const matchedOrgs = (pool.organizations || []).filter((o) => {
    return (
      (topicIndex.get(`Organization:${o.id}`) || []).some(matchesTagString) ||
      (q && o.name && o.name.toLowerCase().includes(q)) ||
      (q && o.category && o.category.toLowerCase().includes(q)) ||
      (normTag && o.category && normalizeTag(o.category).includes(normTag)) ||
      (q && o.mission && o.mission.toLowerCase().includes(q)) ||
      (q && o.description && o.description.toLowerCase().includes(q)) ||
      (q && o.institutionAffiliation && o.institutionAffiliation.toLowerCase().includes(q))
    );
  });

  const matchedPeople = (pool.personas || []).filter((p) => {
    if (isPersonaPrivate(p)) return false;
    const canSearchInst = (p.fieldVisibility?.institutionAffiliation ?? 'PUBLIC') === 'PUBLIC';
    const canSearchSkills = (p.fieldVisibility?.skills ?? 'PUBLIC') === 'PUBLIC';
    const canSearchPrefs = (p.fieldVisibility?.eventPreferences ?? 'PUBLIC') === 'PUBLIC';
    return (
      (q && p.name && p.name.toLowerCase().includes(q)) ||
      (q && p.handle && p.handle.toLowerCase().includes(q)) ||
      (q && p.roleTitle && p.roleTitle.toLowerCase().includes(q)) ||
      (q && canSearchInst && p.institutionAffiliation && p.institutionAffiliation.toLowerCase().includes(q)) ||
      (canSearchSkills && p.skills && p.skills.some((s) => matchesTagString(s))) ||
      (canSearchPrefs && p.eventPreferences && p.eventPreferences.some((pref) => matchesTagString(pref)))
    );
  });

  const matchedPosts = (pool.posts || []).filter((p) => {
    if (p.audience && p.audience !== 'CAMPUS') return false;
    const hashtags = p.content ? extractHashtags(p.content) : [];
    return (
      (q && p.content && p.content.toLowerCase().includes(q)) ||
      (q && p.authorName && p.authorName.toLowerCase().includes(q)) ||
      (q && p.authorHandle && p.authorHandle.toLowerCase().includes(q)) ||
      (p.tags && p.tags.some((t) => matchesTagString(t))) ||
      hashtags.some((h) => matchesTagString(h))
    );
  });

  const matchedJournals = (pool.journals || []).filter((j) => {
    if (j.status !== 'PUBLISHED') return false;
    return (
      (topicIndex.get(`Journal:${j.id}`) || []).some(matchesTagString) ||
      (q && j.title && j.title.toLowerCase().includes(q)) ||
      (q && j.summary && j.summary.toLowerCase().includes(q)) ||
      (q && (j as any).content && (j as any).content.toLowerCase().includes(q))
    );
  });

  const matchedCampaigns = (pool.campaigns || []).filter((c) => {
    return (
      (q && c.title && c.title.toLowerCase().includes(q)) ||
      (q && c.description && c.description.toLowerCase().includes(q)) ||
      (q && c.category && c.category.toLowerCase().includes(q)) ||
      (normTag && c.category && normalizeTag(c.category).includes(normTag)) ||
      (q && c.organizationName && c.organizationName.toLowerCase().includes(q))
    );
  });

  // Collect matching canonical tags across events, posts, customTags, and skills
  const tagPool = new Set<string>();
  for (const tags of topicIndex.values()) for (const tag of tags) tagPool.add(tag);
  (pool.customTags || []).forEach((t) => {
    const n = normalizeTag(t);
    if (n && Array.from(topicIndex.values()).some(tags => tags.includes(n))) tagPool.add(n);
  });
  (pool.events || []).forEach((e) => {
    (e.tags || []).forEach((t) => {
      const n = normalizeTag(t);
      if (n) tagPool.add(n);
    });
  });
  (pool.posts || []).forEach((p) => {
    if (p.audience && p.audience !== 'CAMPUS') return;
    (p.tags || []).forEach((t) => {
      const n = normalizeTag(t);
      if (n) tagPool.add(n);
    });
    if (p.content) {
      extractHashtags(p.content).forEach((t) => {
        const n = normalizeTag(t);
        if (n) tagPool.add(n);
      });
    }
  });
  const matchedTags = normTag
    ? Array.from(tagPool).filter((slug) => slug.includes(normTag) || (q && slug.includes(q)))
    : [];

  return {
    events: matchedEvents,
    organizations: matchedOrgs,
    people: matchedPeople,
    posts: matchedPosts,
    journals: matchedJournals,
    campaigns: matchedCampaigns,
    tags: matchedTags,
  };
}

/**
 * Executes faceted search across category tabs with query and multi-filter synchronization.
 */
export function searchPage(
  pool: SearchDataPool,
  options: SearchPageOptions
): SearchResultItem[] {
  const {
    query = '',
    categoryTab = 'All',
    formatFilter,
    feeFilter,
    verifiedOnly = false,
    tagFilter,
    categoryDomainFilter,
    dateFilter,
  } = options;

  let eventsPool = pool.events || [];
  let orgsPool = pool.organizations || [];
  let peoplePool = (pool.personas || []).filter((p) => !isPersonaPrivate(p));
  let postsPool = (pool.posts || []).filter((post) => !post.audience || post.audience === 'CAMPUS');
  let journalsPool = (pool.journals || []).filter((journal) => journal.status === 'PUBLISHED');
  let campaignsPool = pool.campaigns || [];

  if (query && query.trim()) {
    const globalMatches = searchGlobal(pool, query);
    eventsPool = globalMatches.events;
    orgsPool = globalMatches.organizations;
    peoplePool = globalMatches.people;
    postsPool = globalMatches.posts;
    journalsPool = globalMatches.journals;
    campaignsPool = globalMatches.campaigns;
  }

  let results: SearchResultItem[] = [];

  if (categoryTab === 'All') {
    results = [
      ...eventsPool.map((item) => ({ ...item, entityType: 'Event' as const })),
      ...orgsPool.map((item) => ({ ...item, entityType: 'Organization' as const })),
      ...peoplePool.map((item) => ({ ...item, entityType: 'People' as const })),
      ...postsPool.map((item) => ({ ...item, entityType: 'Post' as const })),
      ...journalsPool.map((item) => ({ ...item, entityType: 'Journal' as const })),
      ...campaignsPool.map((item) => ({ ...item, entityType: 'Fundraising' as const })),
    ];
  } else if (categoryTab === 'Events') {
    results = eventsPool.map((item) => ({ ...item, entityType: 'Event' as const }));
  } else if (categoryTab === 'Organizations') {
    results = orgsPool.map((item) => ({ ...item, entityType: 'Organization' as const }));
  } else if (categoryTab === 'People') {
    results = peoplePool.map((item) => ({ ...item, entityType: 'People' as const }));
  } else if (categoryTab === 'Posts') {
    results = postsPool.map((item) => ({ ...item, entityType: 'Post' as const }));
  } else if (categoryTab === 'Journals') {
    results = journalsPool.map((item) => ({ ...item, entityType: 'Journal' as const }));
  } else if (categoryTab === 'Fundraising') {
    results = campaignsPool.map((item) => ({ ...item, entityType: 'Fundraising' as const }));
  }

  // 1. Verification Filter
  if (verifiedOnly) {
    results = results.filter((item) => {
      if (item.entityType === 'Organization') return item.verifiedStatus === 'VERIFIED';
      if (item.entityType === 'Event') return item.isOrganizerVerified === true;
      if (item.entityType === 'People') return item.isInstitutionVerified === true;
      if (item.entityType === 'Post') return item.isVerifiedOrg === true;
      if (item.entityType === 'Fundraising') return item.isOrganizerVerified === true;
      if (item.entityType === 'Journal') return true;
      return true;
    });
  }

  // 2. Fee Filter
  if (feeFilter !== undefined && feeFilter !== 'ALL') {
    results = results.filter((item) => {
      if (item.entityType === 'Event') {
        if (feeFilter === 'FREE') return item.fee === 0;
        if (feeFilter === 'PAID') return item.fee > 0;
      }
      return true;
    });
  }

  // 3. Format Filter
  if (formatFilter && formatFilter !== 'ALL') {
    results = results.filter((item) => {
      if (item.entityType === 'Event') {
        if (formatFilter === 'ONLINE') return item.isOnline === true;
        if (formatFilter === 'IN_PERSON') return item.isOnline === false;
      }
      return true;
    });
  }

  // 4. Tag Filter (cross-entity support for Events, Posts, Orgs, People, Journals, Fundraising)
  if (tagFilter && tagFilter.trim() && tagFilter !== 'ALL') {
    const norm = normalizeTag(tagFilter);
    const spaced = norm.replace(/-/g, ' ');
    const topicIndex = buildTopicIndex(pool);
    results = results.filter((item) => {
      if (!norm) return true;
      if ((topicIndex.get(`${item.entityType}:${item.id}`) || []).includes(norm)) return true;
      if (item.entityType === 'Event') {
        const tagMatches = Array.isArray(item.tags) && item.tags.some((t) => normalizeTag(t).includes(norm));
        const catMatches = Boolean(item.category && normalizeTag(item.category).includes(norm));
        return tagMatches || catMatches;
      }
      if (item.entityType === 'Post') {
        const explicitMatch = Array.isArray(item.tags) && item.tags.some((t) => normalizeTag(t).includes(norm));
        const hashtagMatch = Boolean(item.content && extractHashtags(item.content).some((h) => normalizeTag(h).includes(norm)));
        const textMatch = Boolean(item.content && item.content.toLowerCase().includes(spaced));
        return explicitMatch || hashtagMatch || textMatch;
      }
      if (item.entityType === 'Organization') {
        return (
          Boolean(item.category && normalizeTag(item.category).includes(norm)) ||
          Boolean(item.mission && item.mission.toLowerCase().includes(spaced)) ||
          Boolean(item.description && item.description.toLowerCase().includes(spaced))
        );
      }
      if (item.entityType === 'People') {
        const canSkills = (item.fieldVisibility?.skills ?? 'PUBLIC') === 'PUBLIC';
        const canPrefs = (item.fieldVisibility?.eventPreferences ?? 'PUBLIC') === 'PUBLIC';
        return (
          (canSkills && Array.isArray(item.skills) && item.skills.some((s) => normalizeTag(s).includes(norm))) ||
          (canPrefs && Array.isArray(item.eventPreferences) && item.eventPreferences.some((p) => normalizeTag(p).includes(norm)))
        );
      }
      if (item.entityType === 'Journal') {
        return (
          Boolean(item.title && item.title.toLowerCase().includes(spaced)) ||
          Boolean(item.summary && item.summary.toLowerCase().includes(spaced))
        );
      }
      if (item.entityType === 'Fundraising') {
        return (
          Boolean(item.category && normalizeTag(item.category).includes(norm)) ||
          Boolean(item.title && item.title.toLowerCase().includes(spaced))
        );
      }
      return true;
    });
  }

  // 5. Category Domain Filter
  if (categoryDomainFilter && categoryDomainFilter !== 'ALL') {
    const targetDomain = categoryDomainFilter.toLowerCase();
    results = results.filter((item) => {
      if (item.entityType === 'Event') {
        const cat = item.category ? item.category.toLowerCase() : '';
        const sub = (item as any).subCategory ? (item as any).subCategory.toLowerCase() : '';
        return cat.includes(targetDomain) || sub.includes(targetDomain);
      }
      if (item.entityType === 'Organization') {
        return item.category ? item.category.toLowerCase().includes(targetDomain) : false;
      }
      return true;
    });
  }

  // 6. Date / Timeline Filter
  if (dateFilter && dateFilter !== 'all') {
    const today = new Date().toISOString().split('T')[0];
    results = results.filter((item) => {
      if (item.entityType === 'Event' && item.date) {
        if (dateFilter === 'upcoming') return item.date >= today;
        if (dateFilter === 'past') return item.date < today;
      }
      return true;
    });
  }

  return results;
}
