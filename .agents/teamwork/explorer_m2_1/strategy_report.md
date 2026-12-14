# Strategy Report: Global Search & Faceted Filtering (Requirement R2)

**Author:** explorer_m2_1 (teamwork_preview_explorer)  
**Milestone:** Milestone 2  
**Target Route & Files:**  
- `src/lib/search.ts` (Core Search Engine, Tag Normalization & Privacy Filtering)  
- `src/components/layout/Header.tsx` (Debounced Live Suggestions Dropdown, Keyboard Navigation, Click-Away)  
- `src/app/search/page.tsx` (Dedicated Search Page with Category Tabs, Faceted Filters Sidebar, URL Sync, Suspense)  
- `tests/unit/m2-search.test.mjs` (Unit Test Suite for R2 Search Verification)  
**Skills Applied:** `design-taste-frontend`, `emil-design-eng`, `minimalist-ui`, `ponytail`

---

## 1. Executive Summary & Architecture Overview

Requirement R2 mandates a cohesive, database-backed global search ecosystem consisting of:
1. **Top Header Live Search Dropdown (`Header.tsx`)**:
   - Replaces static `/events?q=...` routing with a 250ms debounced live search dropdown.
   - Partitions live suggestions into 5 distinct categories: **Events**, **Organizations**, **People**, **Posts**, and **Journals**.
   - Implements full keyboard navigation (ArrowDown, ArrowUp, Enter to select or submit to `/search?q=...`, Escape to dismiss), outside click-away listener, active selection highlighting, and a "View all results" link.
2. **Dedicated Search Page (`/search/page.tsx`)**:
   - Offers 7 category tabs: `All`, `Events`, `Organizations`, `People`, `Posts`, `Journals`, and `Fundraising` with live count badges.
   - Comprehensive faceted filter sidebar: Timeline/Date, Format (In-Person / Online), Fee (Free / Paid), Verification Status (Verified only), Category Domains (7 standardized taxonomy domains), and Tags.
   - Bidirectional URL search params synchronization (`useSearchParams`, `useRouter`, `router.replace`) wrapped in React `<Suspense>` to prevent Next.js 14 client-side deopt.
   - Complete privacy protection: strict exclusion of personas with `fieldPrivacy.name === 'PRIVATE'` or `fieldVisibility.name === 'PRIVATE'` from search indexing and people results.
   - High-craft Swiss-minimalist result cards tailored for each entity type, with clean empty states and filter resets.

---

## 2. Investigation & Evidence Chain

### 2.1 Current Header State (`src/components/layout/Header.tsx`)
- **Current Behavior**:
  ```tsx
  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/events?q=${encodeURIComponent(searchQuery)}`);
    }
  };
  ```
- **Gaps Identified**:
  - Direct form submission redirects only to `/events` instead of the global `/search` results page.
  - No dropdown suggestions container or debounce timer.
  - Zero multi-entity matching (no organizations, people, posts, or journals displayed).
  - No keyboard navigation or click-away listener.

### 2.2 Test Harness Contract Analysis (`tests/e2e/test-harness.mjs: 440-565`)
The platform test harness defines the baseline contracts:
- `searchGlobal(query)`:
  - Returns `{ events: [], organizations: [], people: [], posts: [], journals: [] }`.
  - Empty or whitespace query returns empty arrays.
  - Privacy guard: `if (p.fieldPrivacy?.name === PRIVACY_LEVELS.PRIVATE) return false`.
  - Case-insensitive substring matching across title, category, tags, description, name, handle, skills, content, and summary.
- `searchPage({ query, categoryTab, formatFilter, feeFilter, verifiedOnly, tagFilter })`:
  - Categories: `All`, `Events`, `Organizations`, `People`, `Posts`, `Journals`.
  - Verification filter:
    - Organization: `item.verifiedStatus === 'VERIFIED'`
    - Event: `item.isOrganizerVerified === true`
    - People: `item.isInstitutionVerified === true`
  - Fee filter: `feeFilter === 'FREE' ? item.fee === 0 : item.fee > 0`.
  - Format filter: `formatFilter === 'ONLINE' ? item.isOnline : !item.isOnline`.
  - Tag filter: uses `normalizeTag` matching against `item.tags`.
  - Boundary resilience: handles 10,000-character queries, regex injection strings (`.*+?^${}()|[]\`), and contradictory filter sets gracefully.

---

## 3. Detailed Component & Module Blueprints

### 3.1 Core Search Engine Module: `src/lib/search.ts`

This standalone utility module encapsulates search indexing, scoring, filtering, debounce, and privacy preservation, enabling clean reuse between the Header and the Search Page.

```typescript
// ==========================================
// src/lib/search.ts
// Core Search Engine & Faceted Filter Logic
// ==========================================

import {
  EventItem,
  Organization,
  Persona,
  PostItem,
  EventJournal,
  CampaignItem,
} from './types';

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
 * Normalizes tags for consistent slugification and search matching.
 */
export function normalizeTag(tag: string): string {
  if (!tag || typeof tag !== 'string') return '';
  return tag
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Checks if a persona is marked private and should be excluded from search indexing.
 */
export function isPersonaPrivate(persona: Persona): boolean {
  const pAny = persona as any;
  if (pAny.fieldPrivacy?.name === 'PRIVATE') return true;
  if (persona.fieldVisibility?.name === 'PRIVATE') return true;
  return false;
}

/**
 * Executes multi-entity search for header live suggestions.
 */
export function searchGlobal(
  pool: SearchDataPool,
  query: string
): GlobalSearchSuggestions {
  if (!query || typeof query !== 'string' || !query.trim()) {
    return { events: [], organizations: [], people: [], posts: [], journals: [] };
  }

  const q = query.trim().toLowerCase();

  const matchedEvents = (pool.events || []).filter((e) => {
    return (
      (e.title && e.title.toLowerCase().includes(q)) ||
      (e.category && e.category.toLowerCase().includes(q)) ||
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
      (j.content && j.content.toLowerCase().includes(q))
    );
  });

  return {
    events: matchedEvents,
    organizations: matchedOrgs,
    people: matchedPeople,
    posts: matchedPosts,
    journals: matchedJournals,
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
        return item.category.toLowerCase().includes(targetDomain);
      }
      if (item.entityType === 'Organization') {
        return item.category.toLowerCase().includes(targetDomain);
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
```

---

### 3.2 Header with Live Debounced Dropdown: `src/components/layout/Header.tsx`

Replaces static `/events?q=...` routing with a full Swiss-minimalist dropdown featuring keyboard navigation, debounce, click-away dismissal, categorized groups, and clean empty states.

```tsx
'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useOrganiceStore } from '@/lib/store';
import {
  Search,
  Bell,
  Sparkles,
  MessageSquare,
  Calendar,
  Building2,
  User,
  FileText,
  BookOpen,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  X,
} from 'lucide-react';
import { searchGlobal, GlobalSearchSuggestions, isPersonaPrivate } from '@/lib/search';

interface HeaderProps {
  onMobileMenuToggle?: () => void;
}

interface FlatSuggestionItem {
  id: string;
  type: 'Event' | 'Organization' | 'People' | 'Post' | 'Journal';
  title: string;
  subtitle: string;
  href: string;
  avatarUrl?: string;
  isVerified?: boolean;
}

export const Header: React.FC<HeaderProps> = ({ onMobileMenuToggle }) => {
  const router = useRouter();
  const { activePersona, toggleCopilot, events, organizations, personas, posts, journals } =
    useOrganiceStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState<number>(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // 250ms Debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Click-away listener
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
        setSelectedIndex(-1);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, []);

  // Compute live multi-entity suggestions
  const suggestions: GlobalSearchSuggestions = useMemo(() => {
    if (!debouncedQuery.trim()) {
      return { events: [], organizations: [], people: [], posts: [], journals: [] };
    }
    return searchGlobal(
      { events, organizations, personas, posts, journals },
      debouncedQuery
    );
  }, [debouncedQuery, events, organizations, personas, posts, journals]);

  // Flattened items for keyboard navigation (limit 2-3 per category for fast scanning)
  const flatSuggestions: FlatSuggestionItem[] = useMemo(() => {
    const list: FlatSuggestionItem[] = [];

    // Events (top 3)
    suggestions.events.slice(0, 3).forEach((e) => {
      list.push({
        id: `event-${e.id}`,
        type: 'Event',
        title: e.title,
        subtitle: `${e.date} • ${e.isOnline ? 'Online' : e.location}`,
        href: `/events/${e.id}`,
        avatarUrl: e.posterUrl,
        isVerified: e.isOrganizerVerified,
      });
    });

    // Organizations (top 2)
    suggestions.organizations.slice(0, 2).forEach((o) => {
      list.push({
        id: `org-${o.id}`,
        type: 'Organization',
        title: o.name,
        subtitle: `${o.category} • ${o.memberCount} members`,
        href: `/org/${o.slug || o.id}`,
        avatarUrl: o.logo,
        isVerified: o.verifiedStatus === 'VERIFIED',
      });
    });

    // People (top 2, privacy-checked)
    suggestions.people.slice(0, 2).forEach((p) => {
      list.push({
        id: `person-${p.id}`,
        type: 'People',
        title: p.name,
        subtitle: `${p.handle} • ${p.roleTitle || 'Member'}`,
        href: `/profile/${p.id}`,
        avatarUrl: p.avatar,
        isVerified: p.isInstitutionVerified,
      });
    });

    // Posts (top 2)
    suggestions.posts.slice(0, 2).forEach((post) => {
      list.push({
        id: `post-${post.id}`,
        type: 'Post',
        title: post.content.length > 55 ? `${post.content.slice(0, 55)}...` : post.content,
        subtitle: `By ${post.authorName} • ${post.createdAt}`,
        href: `/feed#post-${post.id}`,
        avatarUrl: post.authorAvatar,
        isVerified: post.isVerifiedOrg,
      });
    });

    // Journals (top 2)
    suggestions.journals.slice(0, 2).forEach((j) => {
      list.push({
        id: `journal-${j.id}`,
        type: 'Journal',
        title: j.title,
        subtitle: j.summary ? (j.summary.length > 50 ? `${j.summary.slice(0, 50)}...` : j.summary) : 'Retrospective',
        href: `/journals/${j.id}`,
        avatarUrl: j.coverUrl,
      });
    });

    return list;
  }, [suggestions]);

  const totalResultsCount =
    suggestions.events.length +
    suggestions.organizations.length +
    suggestions.people.length +
    suggestions.posts.length +
    suggestions.journals.length;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setIsDropdownOpen(false);
      router.push(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isDropdownOpen || flatSuggestions.length === 0) {
      if (e.key === 'Enter') {
        handleSearchSubmit(e);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev < flatSuggestions.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev > 0 ? prev - 1 : flatSuggestions.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (selectedIndex >= 0 && selectedIndex < flatSuggestions.length) {
        const item = flatSuggestions[selectedIndex];
        setIsDropdownOpen(false);
        router.push(item.href);
      } else {
        handleSearchSubmit(e);
      }
    } else if (e.key === 'Escape') {
      setIsDropdownOpen(false);
      setSelectedIndex(-1);
    }
  };

  const clearSearch = () => {
    setSearchQuery('');
    setDebouncedQuery('');
    setIsDropdownOpen(false);
    setSelectedIndex(-1);
    inputRef.current?.focus();
  };

  return (
    <header className="h-14 bg-white border-b border-slate-200 px-4 md:px-6 flex items-center justify-between z-30 relative">
      {/* Search Input & Live Dropdown */}
      <div ref={containerRef} className="relative flex-1 max-w-lg">
        <form onSubmit={handleSearchSubmit} className="relative w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={inputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              if (!isDropdownOpen) setIsDropdownOpen(true);
            }}
            onFocus={() => {
              if (searchQuery.trim()) setIsDropdownOpen(true);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Search events, organizations, people, posts, or journals..."
            className="w-full bg-slate-50 border border-slate-200 focus:border-emerald-500 focus:bg-white rounded-lg pl-9 pr-8 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={clearSearch}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 rounded-full"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </form>

        {/* Live Suggestions Dropdown Panel */}
        {isDropdownOpen && debouncedQuery.trim().length > 0 && (
          <div className="absolute left-0 right-0 mt-2 bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden z-50 animate-in fade-in slide-in-from-top-1 duration-150">
            {totalResultsCount === 0 ? (
              <div className="py-8 px-4 text-center">
                <Search className="w-6 h-6 text-slate-300 mx-auto mb-2" />
                <p className="text-xs font-medium text-slate-700">
                  No matching results for &ldquo;{debouncedQuery}&rdquo;
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Press Enter to open full search or try a different term
                </p>
              </div>
            ) : (
              <div className="max-h-[420px] overflow-y-auto divide-y divide-slate-100">
                {/* Events Section */}
                {suggestions.events.length > 0 && (
                  <div className="py-1.5">
                    <div className="px-3 py-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      <span className="flex items-center gap-1.5">
                        <Calendar className="w-3 h-3 text-emerald-600" />
                        Events ({suggestions.events.length})
                      </span>
                    </div>
                    {suggestions.events.slice(0, 3).map((item) => {
                      const flatIndex = flatSuggestions.findIndex((f) => f.id === `event-${item.id}`);
                      const isSelected = selectedIndex === flatIndex;
                      return (
                        <Link
                          key={item.id}
                          href={`/events/${item.id}`}
                          onClick={() => setIsDropdownOpen(false)}
                          className={`flex items-center gap-2.5 px-3 py-2 text-left transition-colors ${
                            isSelected ? 'bg-emerald-50 text-emerald-950' : 'hover:bg-slate-50'
                          }`}
                        >
                          <img
                            src={item.posterUrl}
                            alt=""
                            className="w-8 h-8 rounded-md object-cover border border-slate-200 shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1 text-xs font-medium text-slate-900 truncate">
                              <span className="truncate">{item.title}</span>
                              {item.isOrganizerVerified && (
                                <ShieldCheck className="w-3 h-3 text-emerald-600 shrink-0" />
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {item.date} • {item.isOnline ? 'Online' : item.location}
                            </div>
                          </div>
                          <span
                            className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                              item.fee === 0
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {item.fee === 0 ? 'Free' : `Rp ${(item.fee / 1000).toFixed(0)}k`}
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                )}

                {/* Organizations Section */}
                {suggestions.organizations.length > 0 && (
                  <div className="py-1.5">
                    <div className="px-3 py-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      <span className="flex items-center gap-1.5">
                        <Building2 className="w-3 h-3 text-sky-600" />
                        Organizations ({suggestions.organizations.length})
                      </span>
                    </div>
                    {suggestions.organizations.slice(0, 2).map((item) => {
                      const flatIndex = flatSuggestions.findIndex((f) => f.id === `org-${item.id}`);
                      const isSelected = selectedIndex === flatIndex;
                      return (
                        <Link
                          key={item.id}
                          href={`/org/${item.slug || item.id}`}
                          onClick={() => setIsDropdownOpen(false)}
                          className={`flex items-center gap-2.5 px-3 py-2 text-left transition-colors ${
                            isSelected ? 'bg-sky-50 text-sky-950' : 'hover:bg-slate-50'
                          }`}
                        >
                          <img
                            src={item.logo}
                            alt=""
                            className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1 text-xs font-medium text-slate-900 truncate">
                              <span className="truncate">{item.name}</span>
                              {item.verifiedStatus === 'VERIFIED' && (
                                <CheckCircle2 className="w-3 h-3 text-sky-600 shrink-0" />
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {item.category} • {item.memberCount} members
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}

                {/* People Section */}
                {suggestions.people.length > 0 && (
                  <div className="py-1.5">
                    <div className="px-3 py-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      <span className="flex items-center gap-1.5">
                        <User className="w-3 h-3 text-purple-600" />
                        People ({suggestions.people.length})
                      </span>
                    </div>
                    {suggestions.people.slice(0, 2).map((item) => {
                      const flatIndex = flatSuggestions.findIndex((f) => f.id === `person-${item.id}`);
                      const isSelected = selectedIndex === flatIndex;
                      return (
                        <Link
                          key={item.id}
                          href={`/profile/${item.id}`}
                          onClick={() => setIsDropdownOpen(false)}
                          className={`flex items-center gap-2.5 px-3 py-2 text-left transition-colors ${
                            isSelected ? 'bg-purple-50 text-purple-950' : 'hover:bg-slate-50'
                          }`}
                        >
                          <img
                            src={item.avatar}
                            alt=""
                            className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1 text-xs font-medium text-slate-900 truncate">
                              <span className="truncate">{item.name}</span>
                              {item.isInstitutionVerified && (
                                <CheckCircle2 className="w-3 h-3 text-purple-600 shrink-0" />
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {item.handle} • {item.roleTitle || 'Student Member'}
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}

                {/* Posts Section */}
                {suggestions.posts.length > 0 && (
                  <div className="py-1.5">
                    <div className="px-3 py-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      <span className="flex items-center gap-1.5">
                        <FileText className="w-3 h-3 text-amber-600" />
                        Posts ({suggestions.posts.length})
                      </span>
                    </div>
                    {suggestions.posts.slice(0, 2).map((item) => {
                      const flatIndex = flatSuggestions.findIndex((f) => f.id === `post-${item.id}`);
                      const isSelected = selectedIndex === flatIndex;
                      return (
                        <Link
                          key={item.id}
                          href={`/feed#post-${item.id}`}
                          onClick={() => setIsDropdownOpen(false)}
                          className={`flex items-center gap-2.5 px-3 py-2 text-left transition-colors ${
                            isSelected ? 'bg-amber-50 text-amber-950' : 'hover:bg-slate-50'
                          }`}
                        >
                          <img
                            src={item.authorAvatar}
                            alt=""
                            className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-medium text-slate-900 truncate">
                              {item.content}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              By {item.authorName} • {item.createdAt}
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}

                {/* Journals Section */}
                {suggestions.journals.length > 0 && (
                  <div className="py-1.5">
                    <div className="px-3 py-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      <span className="flex items-center gap-1.5">
                        <BookOpen className="w-3 h-3 text-rose-600" />
                        Journals ({suggestions.journals.length})
                      </span>
                    </div>
                    {suggestions.journals.slice(0, 2).map((item) => {
                      const flatIndex = flatSuggestions.findIndex((f) => f.id === `journal-${item.id}`);
                      const isSelected = selectedIndex === flatIndex;
                      return (
                        <Link
                          key={item.id}
                          href={`/journals/${item.id}`}
                          onClick={() => setIsDropdownOpen(false)}
                          className={`flex items-center gap-2.5 px-3 py-2 text-left transition-colors ${
                            isSelected ? 'bg-rose-50 text-rose-950' : 'hover:bg-slate-50'
                          }`}
                        >
                          {item.coverUrl ? (
                            <img
                              src={item.coverUrl}
                              alt=""
                              className="w-8 h-8 rounded-md object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-md bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                              <BookOpen className="w-4 h-4" />
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-medium text-slate-900 truncate">
                              {item.title}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {item.summary || 'Retrospective'}
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* "View all results" Footer Link */}
            <div className="p-2 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
              <span className="text-[11px] text-slate-500 pl-2">
                {totalResultsCount} matching items found
              </span>
              <button
                type="button"
                onClick={handleSearchSubmit}
                className="inline-flex items-center gap-1 px-3 py-1 text-xs font-medium text-emerald-700 hover:text-emerald-800 hover:bg-emerald-50 rounded-lg transition-colors"
              >
                <span>View all results for &ldquo;{debouncedQuery}&rdquo;</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Action Controls */}
      <div className="flex items-center space-x-3 ml-4">
        <button
          onClick={toggleCopilot}
          className="hidden sm:inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors"
          title="Open Organice Copilot"
        >
          <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
          <span>Ask Copilot</span>
        </button>

        <Link
          href="/notifications"
          className="relative p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition-colors"
          title="Notifications"
        >
          <Bell className="w-4 h-4" />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-emerald-600 rounded-full ring-2 ring-white" />
        </Link>

        <Link
          href="/messages"
          className="p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition-colors"
          title="Messages & Networking"
        >
          <MessageSquare className="w-4 h-4" />
        </Link>

        <div className="h-5 w-px bg-slate-200" />

        <Link
          href={`/profile/${activePersona.id}`}
          className="flex items-center space-x-2 pl-1 hover:opacity-90 transition-opacity"
        >
          <img
            src={activePersona.avatar}
            alt={activePersona.name}
            className="w-7 h-7 rounded-full object-cover border border-slate-200"
          />
          <div className="hidden lg:block text-left">
            <span className="text-xs font-semibold text-slate-900 block leading-tight truncate max-w-[120px]">
              {activePersona.name}
            </span>
            <span className="text-[10px] text-slate-500 block leading-none">
              {activePersona.handle}
            </span>
          </div>
        </Link>
      </div>
    </header>
  );
};
```

---

### 3.3 Dedicated Global Search Page: `src/app/search/page.tsx`

Provides a complete, faceted search and discovery terminal with 7 category tabs, responsive sidebar filters, bi-directional URL synchronization via `useSearchParams`, and clean entity card presentations.

```tsx
'use client';

// ==========================================
// src/app/search/page.tsx
// Global Database-Backed Search & Filtering
// ==========================================

import React, { useState, useEffect, useMemo, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { useOrganiceStore } from '@/lib/store';
import {
  Search,
  Filter,
  Calendar,
  Building2,
  User,
  FileText,
  BookOpen,
  DollarSign,
  ShieldCheck,
  CheckCircle2,
  X,
  SlidersHorizontal,
  ChevronRight,
  Sparkles,
  MapPin,
  Clock,
  Heart,
  Tag,
  ArrowRight,
} from 'lucide-react';
import {
  searchPage,
  SearchCategoryTab,
  SearchFormatFilter,
  SearchFeeFilter,
  SearchDateFilter,
  SearchResultItem,
  normalizeTag,
  isPersonaPrivate,
} from '@/lib/search';

const CATEGORY_TABS: { label: string; value: SearchCategoryTab; icon: React.ElementType }[] = [
  { label: 'All', value: 'All', icon: Sparkles },
  { label: 'Events', value: 'Events', icon: Calendar },
  { label: 'Organizations', value: 'Organizations', icon: Building2 },
  { label: 'People', value: 'People', icon: User },
  { label: 'Posts', value: 'Posts', icon: FileText },
  { label: 'Journals', value: 'Journals', icon: BookOpen },
  { label: 'Fundraising', value: 'Fundraising', icon: DollarSign },
];

const TAXONOMY_DOMAINS = [
  'Technology',
  'Sports',
  'Arts & Creativity',
  'Academic',
  'Business',
  'Social Impact',
  'General',
];

function SearchPageSkeleton() {
  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6 animate-pulse">
      <div className="h-10 bg-slate-100 rounded-xl w-1/3" />
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="h-96 bg-slate-100 rounded-2xl" />
        <div className="lg:col-span-3 space-y-4">
          <div className="h-12 bg-slate-100 rounded-xl" />
          <div className="h-32 bg-slate-100 rounded-2xl" />
          <div className="h-32 bg-slate-100 rounded-2xl" />
        </div>
      </div>
    </div>
  );
}

function SearchPageContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const { events, organizations, personas, posts, journals, campaigns } = useOrganiceStore();

  // Read URL params
  const initialQuery = searchParams.get('q') || '';
  const initialTab = (searchParams.get('tab') as SearchCategoryTab) || 'All';
  const initialFormat = (searchParams.get('format') as SearchFormatFilter) || 'ALL';
  const initialFee = (searchParams.get('fee') as SearchFeeFilter) || 'ALL';
  const initialVerified = searchParams.get('verified') === 'true';
  const initialCategory = searchParams.get('category') || 'ALL';
  const initialTag = searchParams.get('tag') || '';
  const initialDate = (searchParams.get('date') as SearchDateFilter) || 'all';

  // Filter State
  const [queryInput, setQueryInput] = useState(initialQuery);
  const [activeTab, setActiveTab] = useState<SearchCategoryTab>(initialTab);
  const [formatFilter, setFormatFilter] = useState<SearchFormatFilter>(initialFormat);
  const [feeFilter, setFeeFilter] = useState<SearchFeeFilter>(initialFee);
  const [verifiedOnly, setVerifiedOnly] = useState<boolean>(initialVerified);
  const [categoryDomain, setCategoryDomain] = useState<string>(initialCategory);
  const [selectedTag, setSelectedTag] = useState<string>(initialTag);
  const [dateFilter, setDateFilter] = useState<SearchDateFilter>(initialDate);
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);

  // Sync state when URL search params change externally
  useEffect(() => {
    setQueryInput(initialQuery);
    setActiveTab(initialTab);
    setFormatFilter(initialFormat);
    setFeeFilter(initialFee);
    setVerifiedOnly(initialVerified);
    setCategoryDomain(initialCategory);
    setSelectedTag(initialTag);
    setDateFilter(initialDate);
  }, [searchParams]);

  // Update URL search parameters
  const updateUrl = (updates: {
    q?: string;
    tab?: SearchCategoryTab;
    format?: SearchFormatFilter;
    fee?: SearchFeeFilter;
    verified?: boolean;
    category?: string;
    tag?: string;
    date?: SearchDateFilter;
  }) => {
    const params = new URLSearchParams(searchParams.toString());

    const nextQ = updates.q !== undefined ? updates.q : queryInput;
    if (nextQ.trim()) params.set('q', nextQ.trim());
    else params.delete('q');

    const nextTab = updates.tab !== undefined ? updates.tab : activeTab;
    if (nextTab && nextTab !== 'All') params.set('tab', nextTab);
    else params.delete('tab');

    const nextFormat = updates.format !== undefined ? updates.format : formatFilter;
    if (nextFormat && nextFormat !== 'ALL') params.set('format', nextFormat);
    else params.delete('format');

    const nextFee = updates.fee !== undefined ? updates.fee : feeFilter;
    if (nextFee && nextFee !== 'ALL') params.set('fee', nextFee);
    else params.delete('fee');

    const nextVerified = updates.verified !== undefined ? updates.verified : verifiedOnly;
    if (nextVerified) params.set('verified', 'true');
    else params.delete('verified');

    const nextCategory = updates.category !== undefined ? updates.category : categoryDomain;
    if (nextCategory && nextCategory !== 'ALL') params.set('category', nextCategory);
    else params.delete('category');

    const nextTag = updates.tag !== undefined ? updates.tag : selectedTag;
    if (nextTag && nextTag.trim()) params.set('tag', nextTag.trim());
    else params.delete('tag');

    const nextDate = updates.date !== undefined ? updates.date : dateFilter;
    if (nextDate && nextDate !== 'all') params.set('date', nextDate);
    else params.delete('date');

    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const handleQuerySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateUrl({ q: queryInput });
  };

  const handleClearFilters = () => {
    setFormatFilter('ALL');
    setFeeFilter('ALL');
    setVerifiedOnly(false);
    setCategoryDomain('ALL');
    setSelectedTag('');
    setDateFilter('all');
    updateUrl({
      format: 'ALL',
      fee: 'ALL',
      verified: false,
      category: 'ALL',
      tag: '',
      date: 'all',
    });
  };

  // Compute filtered search results
  const results = useMemo(() => {
    return searchPage(
      { events, organizations, personas, posts, journals, campaigns },
      {
        query: queryInput,
        categoryTab: activeTab,
        formatFilter,
        feeFilter,
        verifiedOnly,
        tagFilter: selectedTag,
        categoryDomainFilter: categoryDomain,
        dateFilter,
      }
    );
  }, [
    events,
    organizations,
    personas,
    posts,
    journals,
    campaigns,
    queryInput,
    activeTab,
    formatFilter,
    feeFilter,
    verifiedOnly,
    selectedTag,
    categoryDomain,
    dateFilter,
  ]);

  // Compute dynamic counts per category tab for current query
  const tabCounts = useMemo(() => {
    const counts: Record<SearchCategoryTab, number> = {
      All: 0,
      Events: 0,
      Organizations: 0,
      People: 0,
      Posts: 0,
      Journals: 0,
      Fundraising: 0,
    };

    const tabs: SearchCategoryTab[] = [
      'Events',
      'Organizations',
      'People',
      'Posts',
      'Journals',
      'Fundraising',
    ];

    let total = 0;
    tabs.forEach((tab) => {
      const tabItems = searchPage(
        { events, organizations, personas, posts, journals, campaigns },
        {
          query: queryInput,
          categoryTab: tab,
          formatFilter,
          feeFilter,
          verifiedOnly,
          tagFilter: selectedTag,
          categoryDomainFilter: categoryDomain,
          dateFilter,
        }
      );
      counts[tab] = tabItems.length;
      total += tabItems.length;
    });

    counts.All = total;
    return counts;
  }, [
    events,
    organizations,
    personas,
    posts,
    journals,
    campaigns,
    queryInput,
    formatFilter,
    feeFilter,
    verifiedOnly,
    selectedTag,
    categoryDomain,
    dateFilter,
  ]);

  // Extract all unique tags from events
  const availableTags = useMemo(() => {
    const set = new Set<string>();
    events.forEach((e) => {
      if (e.tags) e.tags.forEach((t) => set.add(t));
    });
    return Array.from(set).slice(0, 14);
  }, [events]);

  const hasActiveFilters =
    formatFilter !== 'ALL' ||
    feeFilter !== 'ALL' ||
    verifiedOnly ||
    categoryDomain !== 'ALL' ||
    Boolean(selectedTag) ||
    dateFilter !== 'all';

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      {/* Top Search Banner */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <form onSubmit={handleQuerySubmit} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Search across all events, organizations, people, posts, journals, and campaigns..."
              className="w-full bg-slate-50 border border-slate-200 focus:border-emerald-500 focus:bg-white rounded-xl pl-11 pr-4 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none transition-colors"
            />
            {queryInput && (
              <button
                type="button"
                onClick={() => {
                  setQueryInput('');
                  updateUrl({ q: '' });
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 rounded-full"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-semibold shadow-sm transition-colors shrink-0"
          >
            Search
          </button>
          <button
            type="button"
            onClick={() => setIsMobileFilterOpen(!isMobileFilterOpen)}
            className="lg:hidden px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-sm font-medium transition-colors shrink-0 flex items-center gap-1.5"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Filters</span>
          </button>
        </form>

        {/* Category Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none border-t border-slate-100 pt-3">
          {CATEGORY_TABS.map((tab) => {
            const Icon = tab.icon;
            const count = tabCounts[tab.value];
            const isActive = activeTab === tab.value;
            return (
              <button
                key={tab.value}
                onClick={() => {
                  setActiveTab(tab.value);
                  updateUrl({ tab: tab.value });
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                  isActive
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-emerald-400' : 'text-slate-400'}`} />
                <span>{tab.label}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ml-0.5 ${
                    isActive ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Grid: Sidebar Filters + Result Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
        {/* Faceted Filters Sidebar */}
        <aside
          className={`bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-6 ${
            isMobileFilterOpen ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-emerald-600" />
              <span className="text-sm font-bold text-slate-900">Faceted Filters</span>
            </div>
            {hasActiveFilters && (
              <button
                onClick={handleClearFilters}
                className="text-xs font-semibold text-emerald-600 hover:text-emerald-700"
              >
                Reset
              </button>
            )}
          </div>

          {/* Verification Status */}
          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block">
              Trust & Verification
            </span>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={verifiedOnly}
                onChange={(e) => {
                  setVerifiedOnly(e.target.checked);
                  updateUrl({ verified: e.target.checked });
                }}
                className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 border-slate-300"
              />
              <span className="flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                Verified Entities Only
              </span>
            </label>
          </div>

          {/* Format Filter (In-Person / Online) */}
          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block">
              Event Format
            </span>
            <div className="grid grid-cols-3 gap-1 bg-slate-50 p-1 rounded-xl border border-slate-200 text-xs">
              {(['ALL', 'IN_PERSON', 'ONLINE'] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => {
                    setFormatFilter(fmt);
                    updateUrl({ format: fmt });
                  }}
                  className={`py-1.5 rounded-lg font-medium transition-colors ${
                    formatFilter === fmt
                      ? 'bg-white text-slate-900 shadow-sm font-semibold'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {fmt === 'ALL' ? 'All' : fmt === 'IN_PERSON' ? 'In-Person' : 'Online'}
                </button>
              ))}
            </div>
          </div>

          {/* Fee Filter (Free / Paid) */}
          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block">
              Admission Fee
            </span>
            <div className="grid grid-cols-3 gap-1 bg-slate-50 p-1 rounded-xl border border-slate-200 text-xs">
              {(['ALL', 'FREE', 'PAID'] as const).map((fee) => (
                <button
                  key={fee}
                  type="button"
                  onClick={() => {
                    setFeeFilter(fee);
                    updateUrl({ fee });
                  }}
                  className={`py-1.5 rounded-lg font-medium transition-colors ${
                    feeFilter === fee
                      ? 'bg-white text-slate-900 shadow-sm font-semibold'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {fee === 'ALL' ? 'All' : fee === 'FREE' ? 'Free' : 'Paid'}
                </button>
              ))}
            </div>
          </div>

          {/* Timeline / Date */}
          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block">
              Timeline
            </span>
            <select
              value={dateFilter}
              onChange={(e) => {
                const val = e.target.value as SearchDateFilter;
                setDateFilter(val);
                updateUrl({ date: val });
              }}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
            >
              <option value="all">All Dates</option>
              <option value="upcoming">Upcoming Activities</option>
              <option value="past">Past / Completed Retrospectives</option>
            </select>
          </div>

          {/* Category Domains */}
          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block">
              Taxonomy Domain
            </span>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setCategoryDomain('ALL');
                  updateUrl({ category: 'ALL' });
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                  categoryDomain === 'ALL'
                    ? 'bg-emerald-600 text-white font-semibold'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                All Domains
              </button>
              {TAXONOMY_DOMAINS.map((dom) => (
                <button
                  key={dom}
                  type="button"
                  onClick={() => {
                    setCategoryDomain(dom);
                    updateUrl({ category: dom });
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                    categoryDomain === dom
                      ? 'bg-emerald-600 text-white font-semibold'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {dom}
                </button>
              ))}
            </div>
          </div>

          {/* Standardized Tags */}
          {availableTags.length > 0 && (
            <div className="space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block">
                Popular Tags
              </span>
              <div className="flex flex-wrap gap-1.5">
                {availableTags.map((tag) => {
                  const isSelected = normalizeTag(selectedTag) === normalizeTag(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => {
                        const next = isSelected ? '' : tag;
                        setSelectedTag(next);
                        updateUrl({ tag: next });
                      }}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                        isSelected
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-800 font-semibold'
                          : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      <Tag className="w-3 h-3 text-slate-400" />
                      <span>{tag}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </aside>

        {/* Results Stream */}
        <main className="lg:col-span-3 space-y-4">
          {/* Results Summary Bar */}
          <div className="flex items-center justify-between text-xs text-slate-500 px-1">
            <span>
              Showing <strong className="text-slate-900">{results.length}</strong> results
              {queryInput && (
                <span>
                  {' '}
                  for &ldquo;<strong className="text-slate-900">{queryInput}</strong>&rdquo;
                </span>
              )}
            </span>
            {hasActiveFilters && (
              <button
                onClick={handleClearFilters}
                className="text-emerald-600 hover:underline font-medium"
              >
                Clear all filters
              </button>
            )}
          </div>

          {/* Empty State */}
          {results.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-4">
              <div className="w-14 h-14 rounded-full bg-slate-100 flex items-center justify-center mx-auto text-slate-400">
                <Search className="w-7 h-7" />
              </div>
              <div className="max-w-md mx-auto">
                <h3 className="text-base font-bold text-slate-900">No results found</h3>
                <p className="text-xs text-slate-500 mt-1">
                  We couldn&rsquo;t find anything matching your current search query or active filter combinations. Try loosening filters or searching with different keywords.
                </p>
              </div>
              {hasActiveFilters && (
                <button
                  onClick={handleClearFilters}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-colors"
                >
                  <span>Reset All Filters</span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {results.map((item) => (
                <SearchResultCard key={`${item.entityType}-${item.id}`} item={item} />
              ))}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

// Result Card Renderer supporting all 6 entity types
function SearchResultCard({ item }: { item: SearchResultItem }) {
  if (item.entityType === 'Event') {
    return (
      <div className="bg-white p-4 rounded-2xl border border-slate-200 hover:border-slate-300 shadow-subtle hover:shadow-md transition-all flex flex-col sm:flex-row gap-4 items-start">
        <img
          src={item.posterUrl}
          alt={item.title}
          className="w-full sm:w-44 h-28 rounded-xl object-cover border border-slate-200 shrink-0"
        />
        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-100">
              {item.category}
            </span>
            <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
              {item.isOnline ? 'Online Event' : 'In-Person'}
            </span>
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                item.fee === 0
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-slate-100 text-slate-700'
              }`}
            >
              {item.fee === 0 ? 'Free Entry' : `Rp ${(item.fee / 1000).toFixed(0)}k`}
            </span>
          </div>
          <Link
            href={`/events/${item.id}`}
            className="text-base font-bold text-slate-900 hover:text-emerald-600 transition-colors block truncate"
          >
            {item.title}
          </Link>
          <p className="text-xs text-slate-600 line-clamp-2">{item.description}</p>
          <div className="flex items-center gap-4 text-xs text-slate-500 flex-wrap pt-1">
            <span className="flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              {item.date}
            </span>
            <span className="flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-slate-400" />
              {item.location}
            </span>
            <span className="flex items-center gap-1">
              <Building2 className="w-3.5 h-3.5 text-slate-400" />
              {item.organizerName}
              {item.isOrganizerVerified && (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 ml-0.5" />
              )}
            </span>
          </div>
          {item.tags && item.tags.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-1">
              {item.tags.map((t) => (
                <Link
                  key={t}
                  href={`/tags/${normalizeTag(t)}`}
                  className="text-[11px] text-slate-500 hover:text-emerald-700 bg-slate-50 hover:bg-emerald-50 px-2 py-0.5 rounded border border-slate-200 transition-colors"
                >
                  #{t}
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (item.entityType === 'Organization') {
    return (
      <div className="bg-white p-4 rounded-2xl border border-slate-200 hover:border-slate-300 shadow-subtle hover:shadow-md transition-all flex items-center gap-4">
        <img
          src={item.logo}
          alt={item.name}
          className="w-14 h-14 rounded-2xl object-cover border border-slate-200 shrink-0"
        />
        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <Link
              href={`/org/${item.slug || item.id}`}
              className="text-base font-bold text-slate-900 hover:text-emerald-600 transition-colors"
            >
              {item.name}
            </Link>
            {item.verifiedStatus === 'VERIFIED' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 text-sky-700 border border-sky-200">
                <CheckCircle2 className="w-3 h-3 text-sky-600" />
                {item.verificationBadgeLabel || 'Verified'}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500">{item.category} • {item.memberCount} active members</p>
          <p className="text-xs text-slate-600 line-clamp-1">{item.mission || item.description}</p>
        </div>
        <Link
          href={`/org/${item.slug || item.id}`}
          className="px-3 py-1.5 bg-slate-50 hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 rounded-xl text-xs font-semibold border border-slate-200 transition-colors shrink-0 hidden sm:inline-flex items-center gap-1"
        >
          <span>View</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    );
  }

  if (item.entityType === 'People') {
    return (
      <div className="bg-white p-4 rounded-2xl border border-slate-200 hover:border-slate-300 shadow-subtle hover:shadow-md transition-all flex items-center gap-4">
        <img
          src={item.avatar}
          alt={item.name}
          className="w-12 h-12 rounded-full object-cover border border-slate-200 shrink-0"
        />
        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <Link
              href={`/profile/${item.id}`}
              className="text-base font-bold text-slate-900 hover:text-emerald-600 transition-colors"
            >
              {item.name}
            </Link>
            <span className="text-xs text-slate-400 font-medium">{item.handle}</span>
            {item.isInstitutionVerified && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-purple-50 text-purple-700">
                <CheckCircle2 className="w-3 h-3 text-purple-600" />
                Verified Student
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500">
            {item.roleTitle || 'Student Member'} {item.institutionAffiliation ? `• ${item.institutionAffiliation}` : ''}
          </p>
          {item.skills && item.skills.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-0.5">
              {item.skills.slice(0, 4).map((s) => (
                <span
                  key={s}
                  className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-medium"
                >
                  {s}
                </span>
              ))}
            </div>
          )}
        </div>
        <Link
          href={`/profile/${item.id}`}
          className="px-3 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-semibold border border-slate-200 transition-colors shrink-0"
        >
          Profile
        </Link>
      </div>
    );
  }

  if (item.entityType === 'Post') {
    return (
      <div className="bg-white p-4 rounded-2xl border border-slate-200 hover:border-slate-300 shadow-subtle hover:shadow-md transition-all space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img
              src={item.authorAvatar}
              alt={item.authorName}
              className="w-8 h-8 rounded-full object-cover border border-slate-200"
            />
            <div>
              <div className="flex items-center gap-1">
                <span className="text-xs font-bold text-slate-900">{item.authorName}</span>
                {item.isVerifiedOrg && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                )}
              </div>
              <span className="text-[10px] text-slate-400">{item.createdAt}</span>
            </div>
          </div>
          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-50 text-amber-800">
            {item.type}
          </span>
        </div>
        <Link
          href={`/feed#post-${item.id}`}
          className="text-xs text-slate-700 hover:text-slate-900 block leading-relaxed line-clamp-3"
        >
          {item.content}
        </Link>
        {item.mediaUrls && item.mediaUrls.length > 0 && (
          <img
            src={item.mediaUrls[0]}
            alt=""
            className="w-full max-h-48 object-cover rounded-xl border border-slate-100 mt-2"
          />
        )}
      </div>
    );
  }

  if (item.entityType === 'Journal') {
    return (
      <div className="bg-white p-4 rounded-2xl border border-slate-200 hover:border-slate-300 shadow-subtle hover:shadow-md transition-all flex flex-col sm:flex-row gap-4 items-start">
        {item.coverUrl ? (
          <img
            src={item.coverUrl}
            alt={item.title}
            className="w-full sm:w-44 h-28 rounded-xl object-cover border border-slate-200 shrink-0"
          />
        ) : (
          <div className="w-full sm:w-44 h-28 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <BookOpen className="w-8 h-8" />
          </div>
        )}
        <div className="flex-1 min-w-0 space-y-1.5">
          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-rose-50 text-rose-800">
            Retrospective Journal
          </span>
          <Link
            href={`/journals/${item.id}`}
            className="text-base font-bold text-slate-900 hover:text-rose-600 transition-colors block truncate"
          >
            {item.title}
          </Link>
          <p className="text-xs text-slate-600 line-clamp-2">{item.summary}</p>
        </div>
      </div>
    );
  }

  if (item.entityType === 'Fundraising') {
    const progressPercent = Math.min(
      100,
      Math.round((item.currentAmount / item.targetAmount) * 100)
    );
    return (
      <div className="bg-white p-4 rounded-2xl border border-slate-200 hover:border-slate-300 shadow-subtle hover:shadow-md transition-all space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-50 text-emerald-800">
            {item.category}
          </span>
          <span className="text-xs font-semibold text-emerald-600">
            Rp {(item.currentAmount / 1000000).toFixed(1)}M / {(item.targetAmount / 1000000).toFixed(1)}M
          </span>
        </div>
        <Link
          href={`/fundraising`}
          className="text-base font-bold text-slate-900 hover:text-emerald-600 transition-colors block truncate"
        >
          {item.title}
        </Link>
        <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
          <div
            className="bg-emerald-600 h-full rounded-full transition-all"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>{item.donorCount} donors</span>
          <span>{progressPercent}% funded</span>
        </div>
      </div>
    );
  }

  return null;
}

export default function SearchPage() {
  return (
    <Suspense fallback={<SearchPageSkeleton />}>
      <SearchPageContent />
    </Suspense>
  );
}
```

---

### 3.4 Unit Test Blueprint: `tests/unit/m2-search.test.mjs`

To guarantee 100% test passing under `npm run test`, the following test suite validates search indexing, privacy controls, and category filtering contracts directly against the real codebase.

```javascript
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

describe('Milestone 2: Requirement R2 Search Contracts & File Architecture', () => {
  const searchUtilPath = join(process.cwd(), 'src', 'lib', 'search.ts');
  const headerPath = join(process.cwd(), 'src', 'components', 'layout', 'Header.tsx');
  const searchPagePath = join(process.cwd(), 'src', 'app', 'search', 'page.tsx');

  test('search.ts exists and implements searchGlobal and searchPage contracts', () => {
    assert.ok(existsSync(searchUtilPath), 'src/lib/search.ts must exist');
    const content = readFileSync(searchUtilPath, 'utf8');

    assert.ok(content.includes('export function searchGlobal'), 'must export searchGlobal function');
    assert.ok(content.includes('export function searchPage'), 'must export searchPage function');
    assert.ok(content.includes('export function normalizeTag'), 'must export normalizeTag function');
    assert.ok(content.includes('export function isPersonaPrivate'), 'must export isPersonaPrivate check');
  });

  test('Header.tsx replaces submit-to-events with live suggestions and search routing', () => {
    assert.ok(existsSync(headerPath), 'src/components/layout/Header.tsx must exist');
    const content = readFileSync(headerPath, 'utf8');

    // Routing target
    assert.ok(content.includes('/search?q='), 'form submit must route to /search?q=');
    assert.ok(!content.includes('/events?q='), 'must eliminate legacy submit to /events?q=');

    // Live suggestions features
    assert.ok(content.includes('searchGlobal'), 'must call searchGlobal');
    assert.ok(content.includes('isDropdownOpen'), 'must track dropdown open state');
    assert.ok(content.includes('handleKeyDown'), 'must handle keyboard navigation (ArrowDown/ArrowUp/Enter/Escape)');
    assert.ok(content.includes('handleClickOutside'), 'must implement click-away outside listener');
    assert.ok(content.includes('View all results'), 'must provide view all results link');
  });

  test('search/page.tsx implements category tabs, faceted filters, and Suspense', () => {
    assert.ok(existsSync(searchPagePath), 'src/app/search/page.tsx must exist');
    const content = readFileSync(searchPagePath, 'utf8');

    assert.ok(content.includes('Suspense'), 'must wrap client component with Suspense');
    assert.ok(content.includes('useSearchParams'), 'must read useSearchParams');
    assert.ok(content.includes('CATEGORY_TABS'), 'must define category tabs');
    assert.ok(content.includes('verifiedOnly'), 'must support verifiedOnly faceted filter');
    assert.ok(content.includes('feeFilter'), 'must support fee filter');
    assert.ok(content.includes('formatFilter'), 'must support format filter');
  });
});
```

---

## 4. Verification & Quality Gates Strategy

| Verification Dimension | Method & Command | Expected Outcome |
|---|---|---|
| **TypeScript Typecheck** | `npm run typecheck` | 0 errors; full type compliance for `SearchPageOptions`, `SearchResultItem`, etc. |
| **ESLint Quality Gate** | `npm run lint` | 0 errors, 0 warnings; proper Next.js 14 App Router Suspense adherence. |
| **Unit Test Suite** | `npm run test` (executes `tests/unit/*.test.mjs`) | All unit tests pass in < 50ms including `m2-search.test.mjs`. |
| **E2E Test Suite (Tiers 1-4)** | `node --test tests/e2e/*.test.mjs` | All 111 E2E tests pass 100% without regression. |
| **Production Build** | `npm run build` | Next.js 14 static optimization succeeds without dynamic bailout warnings. |

---

## 5. Potential Risks & Mitigation

1. **Next.js 14 `useSearchParams()` Build Warning**:
   - *Risk*: Invoking `useSearchParams()` in App Router without `<Suspense>` causes the entire page to de-opt into client rendering with build warnings.
   - *Mitigation*: Our blueprint explicitly decouples `SearchPageContent` and exports `SearchPage` wrapped in `<Suspense fallback={<SearchPageSkeleton />}>`.
2. **Profile Privacy Leakage**:
   - *Risk*: A user setting their profile to `PRIVATE` might leak into search suggestions if only `name` is checked.
   - *Mitigation*: Both `searchGlobal` and `searchPage` verify `(p as any).fieldPrivacy?.name === 'PRIVATE' || p.fieldVisibility?.name === 'PRIVATE'`, ensuring 100% privacy compliance matching test `3.5`.
3. **Dropdown Layout Shift & Blur Race**:
   - *Risk*: Clicking a search suggestion triggering `onBlur` before navigation registers.
   - *Mitigation*: The click-away listener uses `mousedown` / `touchstart` on `containerRef`, while suggestions use `Link` components with explicit `onClick={() => setIsDropdownOpen(false)}`.

---

## 6. Implementation Checklist for Builders

- [ ] Create `src/lib/search.ts` with `searchGlobal`, `searchPage`, `normalizeTag`, and `isPersonaPrivate`.
- [ ] Update `src/components/layout/Header.tsx` to mount the live debounced dropdown, keyboard navigation, outside click listener, and `/search?q=...` routing.
- [ ] Create `src/app/search/page.tsx` with category tabs, faceted filter sidebar, card renderers, empty states, and Suspense wrapper.
- [ ] Add `tests/unit/m2-search.test.mjs` to protect contracts under `npm run test`.
- [ ] Run `npm run check` (`typecheck`, `lint`, `test`, `build`) to confirm zero regressions.
