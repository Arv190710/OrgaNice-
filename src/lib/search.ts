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
import { normalizeTag } from './tags';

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
    return { events: [], organizations: [], people: [], posts: [], journals: [], campaigns: [] };
  }

  const q = query.trim().toLowerCase();

  const matchedEvents = (pool.events || []).filter((e) => {
    return (
      (e.title && e.title.toLowerCase().includes(q)) ||
      (e.category && e.category.toLowerCase().includes(q)) ||
      ((e as any).subCategory && (e as any).subCategory.toLowerCase().includes(q)) ||
      (e.description && e.description.toLowerCase().includes(q)) ||
      (e.organizerName && e.organizerName.toLowerCase().includes(q)) ||
      (e.tags && e.tags.some((t) => t.toLowerCase().includes(q)))
    );
  });

  const matchedOrgs = (pool.organizations || []).filter((o) => {
    return (
      (o.name && o.name.toLowerCase().includes(q)) ||
      (o.category && o.category.toLowerCase().includes(q)) ||
      (o.mission && o.mission.toLowerCase().includes(q)) ||
      (o.description && o.description.toLowerCase().includes(q)) ||
      (o.institutionAffiliation && o.institutionAffiliation.toLowerCase().includes(q))
    );
  });

  const matchedPeople = (pool.personas || []).filter((p) => {
    if (isPersonaPrivate(p)) return false;
    return (
      (p.name && p.name.toLowerCase().includes(q)) ||
      (p.handle && p.handle.toLowerCase().includes(q)) ||
      (p.roleTitle && p.roleTitle.toLowerCase().includes(q)) ||
      (p.institutionAffiliation && p.institutionAffiliation.toLowerCase().includes(q)) ||
      (p.skills && p.skills.some((s) => s.toLowerCase().includes(q)))
    );
  });

  const matchedPosts = (pool.posts || []).filter((p) => {
    return (
      (p.content && p.content.toLowerCase().includes(q)) ||
      (p.authorName && p.authorName.toLowerCase().includes(q)) ||
      (p.authorHandle && p.authorHandle.toLowerCase().includes(q))
    );
  });

  const matchedJournals = (pool.journals || []).filter((j) => {
    return (
      (j.title && j.title.toLowerCase().includes(q)) ||
      (j.summary && j.summary.toLowerCase().includes(q)) ||
      ((j as any).content && (j as any).content.toLowerCase().includes(q))
    );
  });

  const matchedCampaigns = (pool.campaigns || []).filter((c) => {
    return (
      (c.title && c.title.toLowerCase().includes(q)) ||
      (c.description && c.description.toLowerCase().includes(q)) ||
      (c.category && c.category.toLowerCase().includes(q)) ||
      (c.organizationName && c.organizationName.toLowerCase().includes(q))
    );
  });

  return {
    events: matchedEvents,
    organizations: matchedOrgs,
    people: matchedPeople,
    posts: matchedPosts,
    journals: matchedJournals,
    campaigns: matchedCampaigns,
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
  let postsPool = pool.posts || [];
  let journalsPool = pool.journals || [];
  let campaignsPool = pool.campaigns || [];

  if (query && query.trim()) {
    const globalMatches = searchGlobal(pool, query);
    eventsPool = globalMatches.events;
    orgsPool = globalMatches.organizations;
    peoplePool = globalMatches.people;
    postsPool = globalMatches.posts;
    journalsPool = globalMatches.journals;

    const q = query.trim().toLowerCase();
    campaignsPool = (pool.campaigns || []).filter((c) => {
      return (
        (c.title && c.title.toLowerCase().includes(q)) ||
        (c.description && c.description.toLowerCase().includes(q)) ||
        (c.category && c.category.toLowerCase().includes(q)) ||
        (c.organizationName && c.organizationName.toLowerCase().includes(q))
      );
    });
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

  // 4. Tag Filter
  if (tagFilter && tagFilter.trim()) {
    const norm = normalizeTag(tagFilter);
    results = results.filter((item) => {
      if (item.entityType === 'Event' && item.tags) {
        return item.tags.map(normalizeTag).includes(norm);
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
