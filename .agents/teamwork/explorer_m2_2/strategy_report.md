# Strategy Report: Hierarchical Categories, Standardized Tags & Tag Hubs (Requirement R5)

**Agent**: `explorer_m2_2` (teamwork_preview_explorer)  
**Milestone**: Milestone 2 (Search, Taxonomy & Tag Hubs)  
**Target Output**: `c:\Users\LENOVO\Downloads\Organice\.agents\teamwork\explorer_m2_2\strategy_report.md`  
**Applicable Skills Used**: `minimalist-ui`, `emil-design-eng`, `ui-styling`  

---

## Executive Summary

Requirement **R5** upgrades the Organice platform from flat, fragmented, and ad-hoc category labels into a unified, multi-level hierarchical taxonomy across 7 canonical domains, paired with resilient custom tag normalization, case-insensitive duplicate proposal detection, and a dedicated, responsive **Topic Hub** (`/tags/[slug]`). The Topic Hub connects all four major platform entities: **Upcoming Events**, **Past Retrospective Journals**, **Organizations**, and **Social Posts**.

This report documents our empirical investigation of the existing codebase, traces the exact behavioral contracts required by the automated E2E test harness (`tests/e2e/*.test.mjs`), and delivers a drop-in code blueprint for the builder agent.

---

## 1. Investigation Findings & Current State Analysis

### 1.1 Existing Category Taxonomy Deficiencies
- **Fragmented Definitions**:
  - `src/lib/types.ts` defines `CategoryDomain` (7 domains) and `CategoryDefinition`, but `EventItem.category` is constrained to legacy `EventCategory` (`'COMPETITION' | 'CONCERT' | 'ACADEMIC' | 'SPORTS' | 'VOLUNTEER' | 'WORKSHOP' | 'COMMUNITY' | 'RECRUITMENT'`), lacking a `subCategory?: string` field.
  - `src/lib/data.ts` does not export `STANDARDIZED_CATEGORIES` or `CATEGORY_DEFINITIONS`.
  - `src/app/events/page.tsx` hardcodes 5 legacy category pills (`COMPETITION`, `ACADEMIC`, `VOLUNTEER`, `CONCERT`).
  - `src/app/organizations/page.tsx` hardcodes arbitrary category strings (`'Technology & Engineering'`, `'Student Government & Council'`, etc.) without hierarchical subcategory grouping.
- **E2E Contract Alignment**:
  - The E2E test harness (`tests/e2e/test-harness.mjs: 6-14` and `tests/e2e/tier1-features.test.mjs: 391-404`) expects the canonical 7-domain map:
    ```typescript
    export const STANDARDIZED_CATEGORIES = {
      Technology: ['Artificial Intelligence', 'Web Development', 'Robotics', 'Cybersecurity', 'Mobile Apps', 'Data Science'],
      Sports: ['Football', 'Basketball', 'Badminton', 'Esports', 'Athletics', 'Martial Arts'],
      'Arts & Creativity': ['Photography', 'Music & Band', 'Digital Art', 'Theater & Dance', 'Film & Media', 'Design'],
      Academic: ['Research Symposium', 'Physics & Math', 'Language & Debate', 'Business Case', 'Economics'],
      Business: ['Startup Pitch', 'Investment & Finance', 'Marketing', 'Leadership & Management'],
      'Social Impact': ['Community Service', 'Environmental Sustainability', 'Education Outreach', 'Charity Fundraiser'],
      General: ['Campus Orientation', 'Networking', 'Cultural Festival', 'Student Union']
    };
    ```

### 1.2 Tag Normalization & Duplicate Detection
- **Current Store Implementation (`src/lib/store.ts: 746-758`)**:
  ```typescript
  addCustomTag: (tag: string) => {
    const normalized = tag.trim().toLowerCase().replace(/^#+/, '');
    if (!normalized) return;
    set((state) => {
      if (state.customTags.includes(normalized)) return state;
      return { customTags: [...state.customTags, normalized] };
    });
  }
  ```
  - **Issues**:
    1. Does not perform slugification (leaves symbols, spaces, and punctuation intact, violating tests `5.2`, `5.5`, and boundary test `5.1`).
    2. Does not throw `InvalidTag` for empty or punctuation-only proposals as required by `tier2-boundaries.test.mjs: 286-295`.
    3. Does not return `{ tag: string, isNew: boolean }` as required by `tier1-features.test.mjs: 413-423` and `tier3-combinations.test.mjs: 98`.
    4. Only takes `tag: string`, but callers and tests may invoke `addCustomTag(orgId, rawTag)`.
- **E2E Contract Specifications**:
  - `normalizeTag` must collapse symbols, emojis, and consecutive hyphens into a single hyphen, strip leading/trailing hyphens, and convert to lowercase:
    - `'Machine Learning & AI'` -> `'machine-learning-ai'`
    - `'  Next.JS 14!  '` -> `'next-js-14'`
    - `'WEB3---DEFI'` -> `'web3-defi'`
    - `'🚀 AI & Cloud!! -- 2026'` -> `'ai-cloud-2026'`
    - `'---deep---learning---'` -> `'deep-learning'`
    - `'Web Development / Front-end'` -> `'web-development-front-end'`
    - `''` -> `''`
  - Empty or punctuation-only strings like `'   !@#$%^&*()   '` evaluate to `''` and throw `InvalidTag: Tag cannot be empty or solely special characters`.

### 1.3 Topic Hub Page Missing (`src/app/tags/[slug]/page.tsx`)
- Currently, `src/app/tags/` does not exist.
- When users click tag chips or navigate to `/tags/ai`, the application returns a 404.
- Test contracts (`tier1-features.test.mjs: 425-434`, `tier3-combinations.test.mjs: 94-121, 229-256`, `tier4-scenarios.test.mjs: 178-215`) require an aggregate topic hub that gathers:
  - **Events**: where `e.tags && e.tags.map(normalizeTag).includes(norm)`
  - **Retrospective Journals**: where `j.title` or `j.summary` or `j.content` matches `norm`
  - **Organizations**: where `o.category` or `o.name` matches `norm`
  - **Posts**: where `p.content` matches `norm` or `#${norm}`
  - Total count: sum of all matched entities.

---

## 2. Architectural Blueprint

### 2.1 File Map & Responsibilities

| File Path | Role | Action |
|---|---|---|
| `src/lib/tags.ts` | Canonical normalization, validation, domain mappings, duplicate detection, and aggregation helper | **New File** |
| `src/lib/types.ts` | Enhanced `CategoryDomain`, `SubcategoryDefinition`, `CategoryDefinition`, `EventItem` with `subCategory` | **Modify** |
| `src/lib/data.ts` | Seed taxonomy data (`STANDARDIZED_CATEGORIES`, `CATEGORY_DEFINITIONS`) and event subcategories | **Modify** |
| `src/lib/utils.ts` | Re-exports `normalizeTag` and tag helpers, plus general utilities | **New File** |
| `src/lib/store.ts` | Robust `addCustomTag` implementation supporting dual-arity `(orgId, tag)` and `(tag)` with `{ tag, isNew }` return | **Modify** |
| `src/app/tags/[slug]/page.tsx` | Next.js 14 App Router Dynamic Route topic hub page with multi-entity tabs, header actions, and Swiss-minimalist aesthetic | **New File** |
| `src/app/events/page.tsx` | Upgrade category filters to 7 Standardized Domains + interactive subcategory pills | **Modify** |
| `src/app/organizations/page.tsx` | Standardized category filter pills aligned with canonical domains | **Modify** |
| `src/components/ui/TagChip.tsx` | Cross-module contract coordination with `explorer_m2_3` | **Contract Specification** |

---

## 3. Detailed Code Blueprint

### 3.1 Tag Normalization & Taxonomy Utility: `src/lib/tags.ts`

```typescript
import { CategoryDomain, CategoryDefinition, EventItem, EventJournal, Organization, PostItem } from './types';

/**
 * Standardized 7 Primary Domains and their canonical subcategories.
 * Exactly matches E2E test harness requirements.
 */
export const STANDARDIZED_CATEGORIES: Record<CategoryDomain, string[]> = {
  Technology: [
    'Artificial Intelligence',
    'Web Development',
    'Robotics',
    'Cybersecurity',
    'Mobile Apps',
    'Data Science',
  ],
  Sports: [
    'Football',
    'Basketball',
    'Badminton',
    'Esports',
    'Athletics',
    'Martial Arts',
  ],
  'Arts & Creativity': [
    'Photography',
    'Music & Band',
    'Digital Art',
    'Theater & Dance',
    'Film & Media',
    'Design',
  ],
  Academic: [
    'Research Symposium',
    'Physics & Math',
    'Language & Debate',
    'Business Case',
    'Economics',
  ],
  Business: [
    'Startup Pitch',
    'Investment & Finance',
    'Marketing',
    'Leadership & Management',
  ],
  'Social Impact': [
    'Community Service',
    'Environmental Sustainability',
    'Education Outreach',
    'Charity Fundraiser',
  ],
  General: [
    'Campus Orientation',
    'Networking',
    'Cultural Festival',
    'Student Union',
  ],
};

export const CATEGORY_DOMAINS: CategoryDomain[] = [
  'Technology',
  'Sports',
  'Arts & Creativity',
  'Academic',
  'Business',
  'Social Impact',
  'General',
];

/**
 * Normalizes tags according to R5 specifications:
 * Lowercased, alphanumeric and single hyphens, stripped whitespace, deduplicated.
 */
export function normalizeTag(tag: string | null | undefined): string {
  if (!tag || typeof tag !== 'string') return '';
  return tag
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Validates whether a tag proposal has valid alphanumeric content after normalization.
 */
export function isValidTag(rawTag: string): boolean {
  return normalizeTag(rawTag).length > 0;
}

/**
 * Detects duplicate tag proposals case-insensitively and at slug level.
 */
export function checkDuplicateTag(
  rawTag: string,
  existingTags: string[]
): { isDuplicate: boolean; normalized: string } {
  const norm = normalizeTag(rawTag);
  if (!norm) {
    throw new Error('InvalidTag: Tag cannot be empty or solely special characters');
  }
  const isDuplicate = existingTags.some((t) => normalizeTag(t) === norm);
  return { isDuplicate, normalized: norm };
}

/**
 * Finds the parent domain for a given subcategory.
 */
export function findDomainForSubcategory(subcategory: string): CategoryDomain | null {
  for (const [domain, subcategories] of Object.entries(STANDARDIZED_CATEGORIES)) {
    if (subcategories.some((sub) => sub.toLowerCase() === subcategory.toLowerCase())) {
      return domain as CategoryDomain;
    }
  }
  return null;
}

/**
 * Formats a slugified tag for human-readable display.
 * E.g. 'machine-learning-ai' -> 'Machine Learning AI'
 */
export function formatTagDisplay(slug: string): string {
  if (!slug) return '';
  const acronyms = new Set(['ai', 'ml', 'ui', 'ux', 'api', 'iot', 'slam', 'ros', 'web3', 'defi', 'cs']);
  return slug
    .split('-')
    .map((word) => {
      const lower = word.toLowerCase();
      if (acronyms.has(lower)) return lower.toUpperCase();
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
}

export interface TagHubAggregation {
  slug: string;
  displayName: string;
  domain?: CategoryDomain | null;
  count: number;
  events: EventItem[];
  journals: EventJournal[];
  organizations: Organization[];
  posts: PostItem[];
}

/**
 * Aggregates platform content across Events, Journals, Organizations, and Posts for a normalized tag.
 */
export function getTagHubContent(
  slug: string,
  state: {
    events: EventItem[];
    journals: EventJournal[];
    organizations: Organization[];
    posts: PostItem[];
  }
): TagHubAggregation {
  const norm = normalizeTag(slug);
  if (!norm) {
    throw new Error('InvalidSlug: Tag slug must be non-empty and contain alphanumeric characters');
  }

  // 1. Matched Events
  const matchedEvents = state.events.filter((e) => {
    if (e.tags && e.tags.some((t) => normalizeTag(t) === norm)) return true;
    if (e.subCategory && normalizeTag(e.subCategory) === norm) return true;
    if (e.category && normalizeTag(e.category) === norm) return true;
    return false;
  });

  // 2. Matched Journals
  const matchedJournals = state.journals.filter((j) => {
    const titleMatch = j.title.toLowerCase().includes(norm);
    const summaryMatch = j.summary.toLowerCase().includes(norm);
    const contentMatch = j.content ? j.content.toLowerCase().includes(norm) : false;
    return titleMatch || summaryMatch || contentMatch;
  });

  // 3. Matched Organizations
  const matchedOrgs = state.organizations.filter((o) => {
    const catMatch = o.category.toLowerCase().includes(norm);
    const nameMatch = o.name.toLowerCase().includes(norm);
    return catMatch || nameMatch;
  });

  // 4. Matched Posts
  const matchedPosts = state.posts.filter((p) => {
    return p.content.toLowerCase().includes(norm);
  });

  const totalCount =
    matchedEvents.length + matchedJournals.length + matchedOrgs.length + matchedPosts.length;

  return {
    slug: norm,
    displayName: formatTagDisplay(norm),
    domain: findDomainForSubcategory(norm) || (STANDARDIZED_CATEGORIES[norm as CategoryDomain] ? (norm as CategoryDomain) : null),
    count: totalCount,
    events: matchedEvents,
    journals: matchedJournals,
    organizations: matchedOrgs,
    posts: matchedPosts,
  };
}
```

---

### 3.2 Utilities Re-Export: `src/lib/utils.ts`

```typescript
import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Re-export tag normalization and taxonomy helpers for clean global imports
export {
  normalizeTag,
  isValidTag,
  checkDuplicateTag,
  formatTagDisplay,
  STANDARDIZED_CATEGORIES,
  CATEGORY_DOMAINS,
  findDomainForSubcategory,
  getTagHubContent,
} from './tags';
```

---

### 3.3 Enhanced Data Models: `src/lib/types.ts`

```typescript
// Ensure EventItem supports both legacy categories and canonical CategoryDomain, plus subCategory:
export interface EventItem {
  id: string;
  title: string;
  slug: string;
  posterUrl: string;
  organizerId: string;
  organizerName: string;
  organizerLogo: string;
  isOrganizerVerified: boolean;
  category: EventCategory | CategoryDomain | string;
  subCategory?: string; // Standardized subcategory
  description: string;
  date: string;
  time: string;
  location: string;
  isOnline: boolean;
  onlineLink?: string;
  registrationDeadline: string;
  fee: number; // 0 = free
  maxParticipants: number;
  registeredCount: number;
  registeredUserIds: string[];
  tags: string[];
  journalId?: string;
  promoterInvitations?: PromoterInvitation[];
}
```

---

### 3.4 Seed Data Taxonomy Additions: `src/lib/data.ts`

In `src/lib/data.ts`:
```typescript
import { CategoryDefinition, CategoryDomain } from './types';
import { STANDARDIZED_CATEGORIES } from './tags';

export { STANDARDIZED_CATEGORIES };

export const CATEGORY_DEFINITIONS: CategoryDefinition[] = [
  {
    id: 'cat-tech',
    name: 'Technology',
    slug: 'technology',
    domain: 'Technology',
    description: 'Software engineering, AI, robotics, cybersecurity, and open-source systems.',
    icon: 'Cpu',
    subcategories: STANDARDIZED_CATEGORIES.Technology.map((sub) => ({
      id: `sub-${sub.toLowerCase().replace(/\s+/g, '-')}`,
      name: sub,
      slug: sub.toLowerCase().replace(/\s+/g, '-'),
    })),
  },
  {
    id: 'cat-sports',
    name: 'Sports',
    slug: 'sports',
    domain: 'Sports',
    description: 'Collegiate tournaments, athletic leagues, martial arts, and esports championships.',
    icon: 'Trophy',
    subcategories: STANDARDIZED_CATEGORIES.Sports.map((sub) => ({
      id: `sub-${sub.toLowerCase().replace(/\s+/g, '-')}`,
      name: sub,
      slug: sub.toLowerCase().replace(/\s+/g, '-'),
    })),
  },
  {
    id: 'cat-arts',
    name: 'Arts & Creativity',
    slug: 'arts-creativity',
    domain: 'Arts & Creativity',
    description: 'Visual arts, photography, indie bands, design, theater, and creative media.',
    icon: 'Palette',
    subcategories: STANDARDIZED_CATEGORIES['Arts & Creativity'].map((sub) => ({
      id: `sub-${sub.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      name: sub,
      slug: sub.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    })),
  },
  {
    id: 'cat-academic',
    name: 'Academic',
    slug: 'academic',
    domain: 'Academic',
    description: 'Scientific symposia, mathematics competitions, debates, and business case challenges.',
    icon: 'BookOpen',
    subcategories: STANDARDIZED_CATEGORIES.Academic.map((sub) => ({
      id: `sub-${sub.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      name: sub,
      slug: sub.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    })),
  },
  {
    id: 'cat-business',
    name: 'Business',
    slug: 'business',
    domain: 'Business',
    description: 'Venture pitch days, capital investment, marketing summits, and leadership forums.',
    icon: 'Briefcase',
    subcategories: STANDARDIZED_CATEGORIES.Business.map((sub) => ({
      id: `sub-${sub.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      name: sub,
      slug: sub.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    })),
  },
  {
    id: 'cat-social-impact',
    name: 'Social Impact',
    slug: 'social-impact',
    domain: 'Social Impact',
    description: 'Environmental initiatives, beach cleanups, education outreach, and charity drives.',
    icon: 'HeartHandshake',
    subcategories: STANDARDIZED_CATEGORIES['Social Impact'].map((sub) => ({
      id: `sub-${sub.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      name: sub,
      slug: sub.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    })),
  },
  {
    id: 'cat-general',
    name: 'General',
    slug: 'general',
    domain: 'General',
    description: 'Campus orientation, networking mixers, cultural galas, and student assemblies.',
    icon: 'Compass',
    subcategories: STANDARDIZED_CATEGORIES.General.map((sub) => ({
      id: `sub-${sub.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      name: sub,
      slug: sub.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    })),
  },
];
```

Also, update `INITIAL_EVENTS` in `src/lib/data.ts` to include canonical `subCategory`:
- `evt-hackathon-2026`: `category: 'Technology'`, `subCategory: 'Artificial Intelligence'`, `tags: ['ai', 'hackathon', 'cloud', 'nextjs']`
- `evt-olympiad-math`: `category: 'Academic'`, `subCategory: 'Business Case'`, `tags: ['data-science', 'machine-learning', 'olympiad']`
- `evt-green-mangrove`: `category: 'Social Impact'`, `subCategory: 'Environmental Sustainability'`, `tags: ['volunteering', 'ecology', 'sustainability']`
- `evt-campus-fest`: `category: 'Arts & Creativity'`, `subCategory: 'Music & Band'`, `tags: ['concert', 'music', 'festival']`

---

### 3.5 Zustand Store Integration: `src/lib/store.ts`

Update `addCustomTag` in `src/lib/store.ts` to support arity overloading, normalize, validate, and return `{ tag: string, isNew: boolean }`:

```typescript
// In OrganiceStore interface:
export interface OrganiceStore {
  // ... existing slices
  customTags: string[];
  
  // Updated addCustomTag supporting both (tag: string) and (orgId: string, tag: string):
  addCustomTag: (
    tagOrOrgId: string,
    maybeTag?: string
  ) => { tag: string; isNew: boolean };
}
```

Implementation in create store:
```typescript
      // --- Taxonomy & Tag Actions ---
      addCustomTag: (tagOrOrgId: string, maybeTag?: string) => {
        const rawTag = maybeTag !== undefined ? maybeTag : tagOrOrgId;
        const normalized = normalizeTag(rawTag);
        if (!normalized) {
          throw new Error('InvalidTag: Tag cannot be empty or solely special characters');
        }

        const currentTags = get().customTags;
        const isDuplicate = currentTags.some((t) => normalizeTag(t) === normalized);

        if (!isDuplicate) {
          set((state) => ({
            customTags: [...state.customTags, normalized],
          }));
          return { tag: normalized, isNew: true };
        }

        return { tag: normalized, isNew: false };
      },
```

---

### 3.6 Dedicated Topic Hub Page: `src/app/tags/[slug]/page.tsx`

This page fulfills all presentation, navigation, aggregation, and action requirements:

```tsx
'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useOrganiceStore } from '@/lib/store';
import { normalizeTag, formatTagDisplay, getTagHubContent } from '@/lib/tags';
import {
  Tag,
  Calendar,
  BookOpen,
  Building2,
  MessageSquare,
  Sparkles,
  ArrowRight,
  Plus,
  Compass,
  MapPin,
  ExternalLink,
  ShieldCheck,
  ChevronRight,
  TrendingUp,
  Share2,
} from 'lucide-react';

export default function TagHubPage() {
  const params = useParams();
  const router = useRouter();
  const rawSlug = (params?.slug as string) || '';
  const decodedSlug = decodeURIComponent(rawSlug);
  const normalizedSlug = normalizeTag(decodedSlug);

  const { events, journals, organizations, posts, customTags } = useOrganiceStore();

  const [activeTab, setActiveTab] = useState<'ALL' | 'EVENTS' | 'JOURNALS' | 'ORGS' | 'POSTS'>('ALL');
  const [copiedLink, setCopiedLink] = useState(false);

  // Compute aggregation
  const hubData = useMemo(() => {
    if (!normalizedSlug) return null;
    try {
      return getTagHubContent(normalizedSlug, { events, journals, organizations, posts });
    } catch {
      return null;
    }
  }, [normalizedSlug, events, journals, organizations, posts]);

  // Related tags suggestion
  const relatedTags = useMemo(() => {
    return customTags
      .filter((t) => normalizeTag(t) !== normalizedSlug)
      .slice(0, 8);
  }, [customTags, normalizedSlug]);

  const handleShare = () => {
    if (typeof window !== 'undefined') {
      navigator.clipboard?.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  if (!normalizedSlug || !hubData) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto text-slate-500">
          <Tag className="w-6 h-6" />
        </div>
        <h1 className="text-xl font-bold text-slate-900">Topic Not Found</h1>
        <p className="text-xs text-slate-500 max-w-md mx-auto">
          The tag <span className="font-mono bg-slate-100 px-1 py-0.5 rounded text-slate-700">"{decodedSlug}"</span> does not contain valid tag characters or has not been registered.
        </p>
        <Link
          href="/events"
          className="inline-flex items-center space-x-1 px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-semibold hover:bg-slate-800 transition-colors"
        >
          <Compass className="w-4 h-4 mr-1" />
          <span>Explore All Events & Tags</span>
        </Link>
      </div>
    );
  }

  const { displayName, domain, count, events: matchedEvents, journals: matchedJournals, organizations: matchedOrgs, posts: matchedPosts } = hubData;

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      {/* Breadcrumb Navigation */}
      <nav className="flex items-center space-x-2 text-xs text-slate-500">
        <Link href="/feed" className="hover:text-slate-900 transition-colors">
          Home
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
        <Link href="/events" className="hover:text-slate-900 transition-colors">
          Topics
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
        <span className="font-semibold text-slate-900">#{normalizedSlug}</span>
      </nav>

      {/* Hero Banner Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 md:p-8 shadow-subtle space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-800 border border-emerald-200">
                <Tag className="w-3 h-3 text-emerald-600" />
                <span>Topic Hub</span>
              </span>
              {domain && (
                <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                  <span>{domain}</span>
                </span>
              )}
              <span className="text-xs font-semibold text-slate-500">
                {count} {count === 1 ? 'connected item' : 'connected items'}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight flex items-center space-x-2">
              <span>#{normalizedSlug}</span>
              {displayName && displayName.toLowerCase() !== normalizedSlug && (
                <span className="text-base sm:text-lg font-medium text-slate-500">
                  ({displayName})
                </span>
              )}
            </h1>

            <p className="text-xs sm:text-sm text-slate-600 max-w-2xl leading-relaxed">
              Unified cross-platform stream aggregating upcoming collegiate hackathons, verified student organizations, retrospective journals, and discussions tagged with #{normalizedSlug}.
            </p>
          </div>

          {/* Quick Action Buttons */}
          <div className="flex flex-wrap items-center gap-2 self-start md:self-center">
            <button
              onClick={handleShare}
              className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition-colors flex items-center space-x-1.5"
              title="Share topic URL"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{copiedLink ? 'Copied Link!' : 'Share'}</span>
            </button>
            <Link
              href={`/feed?compose=true&tag=${normalizedSlug}`}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-colors flex items-center space-x-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Post with Tag</span>
            </Link>
          </div>
        </div>

        {/* Aggregate Entity Counts Bar */}
        <div className="pt-5 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <button
            onClick={() => setActiveTab('EVENTS')}
            className={`p-3 rounded-xl border text-left transition-all ${
              activeTab === 'EVENTS'
                ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                : 'bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-700'
            }`}
          >
            <div className="flex items-center justify-between">
              <Calendar className="w-4 h-4 opacity-70" />
              <span className="font-extrabold text-base">{matchedEvents.length}</span>
            </div>
            <div className="font-medium text-[11px] mt-1">Upcoming Events</div>
          </button>

          <button
            onClick={() => setActiveTab('JOURNALS')}
            className={`p-3 rounded-xl border text-left transition-all ${
              activeTab === 'JOURNALS'
                ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                : 'bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-700'
            }`}
          >
            <div className="flex items-center justify-between">
              <BookOpen className="w-4 h-4 opacity-70" />
              <span className="font-extrabold text-base">{matchedJournals.length}</span>
            </div>
            <div className="font-medium text-[11px] mt-1">Past Journals</div>
          </button>

          <button
            onClick={() => setActiveTab('ORGS')}
            className={`p-3 rounded-xl border text-left transition-all ${
              activeTab === 'ORGS'
                ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                : 'bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-700'
            }`}
          >
            <div className="flex items-center justify-between">
              <Building2 className="w-4 h-4 opacity-70" />
              <span className="font-extrabold text-base">{matchedOrgs.length}</span>
            </div>
            <div className="font-medium text-[11px] mt-1">Organizations</div>
          </button>

          <button
            onClick={() => setActiveTab('POSTS')}
            className={`p-3 rounded-xl border text-left transition-all ${
              activeTab === 'POSTS'
                ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                : 'bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-700'
            }`}
          >
            <div className="flex items-center justify-between">
              <MessageSquare className="w-4 h-4 opacity-70" />
              <span className="font-extrabold text-base">{matchedPosts.length}</span>
            </div>
            <div className="font-medium text-[11px] mt-1">Community Posts</div>
          </button>
        </div>
      </div>

      {/* Main Tabbed Layout */}
      <div className="space-y-6">
        {/* Navigation Tabs Pill Bar */}
        <div className="flex items-center space-x-1 bg-white p-1 rounded-xl border border-slate-200 w-fit">
          <button
            onClick={() => setActiveTab('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === 'ALL'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            All Content ({count})
          </button>
          <button
            onClick={() => setActiveTab('EVENTS')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === 'EVENTS'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            Events ({matchedEvents.length})
          </button>
          <button
            onClick={() => setActiveTab('JOURNALS')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === 'JOURNALS'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            Journals ({matchedJournals.length})
          </button>
          <button
            onClick={() => setActiveTab('ORGS')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === 'ORGS'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            Organizations ({matchedOrgs.length})
          </button>
          <button
            onClick={() => setActiveTab('POSTS')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === 'POSTS'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            Posts ({matchedPosts.length})
          </button>
        </div>

        {/* Tab Content Display */}
        {count === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-4">
            <div className="w-12 h-12 rounded-xl bg-slate-50 flex items-center justify-center mx-auto text-slate-400">
              <Tag className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-900">No Content Connected Yet</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Be the first to create an event or post tagged with <span className="font-semibold text-slate-700">#{normalizedSlug}</span>.
            </p>
            <div className="pt-2">
              <Link
                href="/dashboard/org"
                className="inline-flex items-center space-x-1.5 px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-semibold hover:bg-emerald-700 transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Publish Event with this Tag</span>
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-8">
            {/* Events Section */}
            {(activeTab === 'ALL' || activeTab === 'EVENTS') && matchedEvents.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900 flex items-center space-x-1.5">
                    <Calendar className="w-4 h-4 text-emerald-600" />
                    <span>Upcoming Events ({matchedEvents.length})</span>
                  </h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {matchedEvents.map((evt) => (
                    <div
                      key={evt.id}
                      className="bg-white rounded-2xl border border-slate-200 shadow-subtle hover:shadow-card transition-shadow flex flex-col overflow-hidden"
                    >
                      <div className="relative">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={evt.posterUrl}
                          alt={evt.title}
                          className="w-full h-40 object-cover"
                        />
                        <span className="absolute bottom-2.5 left-2.5 bg-slate-900/80 backdrop-blur-md text-white text-[10px] font-bold px-2 py-0.5 rounded">
                          {evt.isOnline ? 'Online' : 'In-Person'}
                        </span>
                      </div>
                      <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                        <div>
                          <div className="flex items-center justify-between text-[10px] text-slate-500 mb-1">
                            <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded uppercase">
                              {evt.category}
                            </span>
                            <span className="font-semibold text-slate-900">
                              {evt.fee === 0 ? 'FREE' : `Rp ${evt.fee.toLocaleString()}`}
                            </span>
                          </div>
                          <h3 className="text-xs font-bold text-slate-900 line-clamp-2 leading-snug">
                            {evt.title}
                          </h3>
                          <div className="mt-2 text-[11px] text-slate-500 space-y-0.5">
                            <div>{evt.date} • {evt.time}</div>
                            <div className="truncate">{evt.location}</div>
                          </div>
                        </div>

                        {/* Tag Chips */}
                        <div className="flex flex-wrap gap-1 pt-2 border-t border-slate-100">
                          {evt.tags?.map((t) => (
                            <Link
                              key={t}
                              href={`/tags/${encodeURIComponent(normalizeTag(t))}`}
                              className={`text-[10px] px-2 py-0.5 rounded-md font-medium transition-colors ${
                                normalizeTag(t) === normalizedSlug
                                  ? 'bg-slate-900 text-white'
                                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                              }`}
                            >
                              #{t}
                            </Link>
                          ))}
                        </div>

                        <div className="pt-2 flex items-center justify-between">
                          <span className="text-[10px] text-slate-400">
                            {evt.registeredCount} joined
                          </span>
                          <Link
                            href={`/events/${evt.id}`}
                            className="text-xs font-semibold text-emerald-700 hover:underline inline-flex items-center space-x-1"
                          >
                            <span>Details</span>
                            <ArrowRight className="w-3 h-3" />
                          </Link>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Retrospective Journals Section */}
            {(activeTab === 'ALL' || activeTab === 'JOURNALS') && matchedJournals.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900 flex items-center space-x-1.5">
                    <BookOpen className="w-4 h-4 text-emerald-600" />
                    <span>Past Event Retrospective Journals ({matchedJournals.length})</span>
                  </h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {matchedJournals.map((jnl) => (
                    <Link
                      key={jnl.id}
                      href={`/journals/${jnl.id}`}
                      className="bg-white p-5 rounded-2xl border border-slate-200 shadow-subtle hover:shadow-card hover:border-slate-300 transition-all flex flex-col justify-between space-y-3"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                          <span className="font-semibold text-emerald-700">Retrospective Journal</span>
                          <span>{jnl.publishedAt || 'Published'}</span>
                        </div>
                        <h3 className="text-sm font-bold text-slate-900 leading-snug">
                          {jnl.title}
                        </h3>
                        <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                          {jnl.summary}
                        </p>
                      </div>

                      <div className="pt-2 flex items-center justify-between text-xs text-slate-500 border-t border-slate-100">
                        <span className="text-[11px]">
                          By {jnl.author?.name || 'Verified Organizer'}
                        </span>
                        <span className="text-emerald-700 font-semibold inline-flex items-center space-x-1">
                          <span>Read Journal</span>
                          <ArrowRight className="w-3 h-3" />
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* Organizations Section */}
            {(activeTab === 'ALL' || activeTab === 'ORGS') && matchedOrgs.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900 flex items-center space-x-1.5">
                    <Building2 className="w-4 h-4 text-emerald-600" />
                    <span>Related Organizations ({matchedOrgs.length})</span>
                  </h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {matchedOrgs.map((org) => (
                    <Link
                      key={org.id}
                      href={`/org/${org.slug}`}
                      className="bg-white p-4 rounded-2xl border border-slate-200 shadow-subtle hover:shadow-card transition-all flex items-start space-x-3"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={org.logo}
                        alt={org.name}
                        className="w-10 h-10 rounded-xl object-cover border border-slate-200 flex-shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center space-x-1">
                          <h4 className="text-xs font-bold text-slate-900 truncate">{org.name}</h4>
                          {org.verifiedStatus === 'VERIFIED' && (
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 truncate mt-0.5">{org.category}</p>
                        <p className="text-[10px] text-slate-400 mt-1">{org.memberCount} active members</p>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* Posts Stream Section */}
            {(activeTab === 'ALL' || activeTab === 'POSTS') && matchedPosts.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900 flex items-center space-x-1.5">
                    <MessageSquare className="w-4 h-4 text-emerald-600" />
                    <span>Community Discussion ({matchedPosts.length})</span>
                  </h2>
                </div>
                <div className="space-y-3">
                  {matchedPosts.map((post) => (
                    <div
                      key={post.id}
                      className="bg-white p-5 rounded-2xl border border-slate-200 shadow-subtle space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2.5">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={post.authorAvatar}
                            alt={post.authorName}
                            className="w-8 h-8 rounded-full object-cover"
                          />
                          <div>
                            <div className="flex items-center space-x-1">
                              <span className="text-xs font-bold text-slate-900">{post.authorName}</span>
                              {post.isVerifiedOrg && (
                                <ShieldCheck className="w-3 h-3 text-emerald-600" />
                              )}
                            </div>
                            <span className="text-[10px] text-slate-400">{post.createdAt}</span>
                          </div>
                        </div>
                        <span className="text-[10px] uppercase font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                          {post.type}
                        </span>
                      </div>

                      <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                        {post.content}
                      </p>

                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                        <div className="flex items-center space-x-4 text-[11px]">
                          <span>👍 {post.likes} reactions</span>
                          <span>💬 {post.commentsCount} comments</span>
                        </div>
                        <Link
                          href="/feed"
                          className="text-[11px] font-semibold text-emerald-700 hover:underline"
                        >
                          View in Feed &rarr;
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Related Topics Cloud Section */}
      {relatedTags.length > 0 && (
        <div className="bg-slate-50 rounded-2xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-center space-x-2 text-xs font-bold text-slate-800">
            <TrendingUp className="w-4 h-4 text-emerald-600" />
            <span>Discover Related Topics</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {relatedTags.map((t) => (
              <Link
                key={t}
                href={`/tags/${encodeURIComponent(normalizeTag(t))}`}
                className="px-3 py-1 bg-white hover:bg-slate-100 border border-slate-200 rounded-full text-xs font-medium text-slate-700 transition-colors"
              >
                #{normalizeTag(t)}
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
```

---

### 3.7 Category Discovery Pills & Subcategory Filtering

#### Upgrade `src/app/events/page.tsx`:
Replace the hardcoded 5 categories with the canonical 7 domains and optional subcategory selection:

```tsx
import { STANDARDIZED_CATEGORIES, CATEGORY_DOMAINS, normalizeTag } from '@/lib/tags';

// In EventsDiscoveryPage:
const [selectedDomain, setSelectedDomain] = useState<string>('ALL');
const [selectedSubcategory, setSelectedSubcategory] = useState<string>('ALL');

// Subcategories available for active domain:
const availableSubcategories = useMemo(() => {
  if (selectedDomain === 'ALL') return [];
  return STANDARDIZED_CATEGORIES[selectedDomain as keyof typeof STANDARDIZED_CATEGORIES] || [];
}, [selectedDomain]);

// Filter predicate:
const filteredEvents = events.filter((evt) => {
  const matchesSearch =
    search === '' ||
    evt.title.toLowerCase().includes(search.toLowerCase()) ||
    evt.description.toLowerCase().includes(search.toLowerCase()) ||
    evt.organizerName.toLowerCase().includes(search.toLowerCase()) ||
    evt.tags?.some((t) => t.toLowerCase().includes(search.toLowerCase()));

  const matchesDomain =
    selectedDomain === 'ALL' ||
    evt.category === selectedDomain ||
    evt.category?.toLowerCase() === selectedDomain.toLowerCase();

  const matchesSubcategory =
    selectedSubcategory === 'ALL' ||
    evt.subCategory === selectedSubcategory ||
    evt.tags?.some((t) => normalizeTag(t) === normalizeTag(selectedSubcategory));

  const matchesFormat =
    formatFilter === 'ALL'
      ? true
      : formatFilter === 'ONLINE'
      ? evt.isOnline
      : !evt.isOnline;

  const matchesFee =
    feeFilter === 'ALL'
      ? true
      : feeFilter === 'FREE'
      ? evt.fee === 0
      : evt.fee > 0;

  return matchesSearch && matchesDomain && matchesSubcategory && matchesFormat && matchesFee;
});
```

Render category pill rows:
```tsx
{/* Primary Domain Pills */}
<div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100">
  <button
    onClick={() => {
      setSelectedDomain('ALL');
      setSelectedSubcategory('ALL');
    }}
    className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-colors ${
      selectedDomain === 'ALL'
        ? 'bg-slate-900 text-white'
        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
    }`}
  >
    All Domains
  </button>
  {CATEGORY_DOMAINS.map((domain) => (
    <button
      key={domain}
      onClick={() => {
        setSelectedDomain(domain);
        setSelectedSubcategory('ALL');
      }}
      className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-colors ${
        selectedDomain === domain
          ? 'bg-slate-900 text-white'
          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
      }`}
    >
      {domain}
    </button>
  ))}
</div>

{/* Subcategory Pills Row (revealed when a specific domain is active) */}
{availableSubcategories.length > 0 && (
  <div className="flex flex-wrap gap-1.5 pt-2 border-t border-dashed border-slate-200">
    <button
      onClick={() => setSelectedSubcategory('ALL')}
      className={`px-2.5 py-0.5 rounded-lg text-[10px] font-semibold transition-colors ${
        selectedSubcategory === 'ALL'
          ? 'bg-emerald-600 text-white'
          : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
      }`}
    >
      All {selectedDomain}
    </button>
    {availableSubcategories.map((sub) => (
      <button
        key={sub}
        onClick={() => setSelectedSubcategory(sub)}
        className={`px-2.5 py-0.5 rounded-lg text-[10px] font-medium transition-colors ${
          selectedSubcategory === sub
            ? 'bg-emerald-600 text-white'
            : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200'
        }`}
      >
        {sub}
      </button>
    ))}
  </div>
)}
```

#### Upgrade `src/app/organizations/page.tsx`:
Replace hardcoded categories with `['ALL', ...CATEGORY_DOMAINS]`, matching organizations by checking if `org.category.toLowerCase().includes(domain.toLowerCase())`.

---

## 4. Cross-Module Coordination Contract with `explorer_m2_3` (TagChip)

To ensure seamless integration with peer explorer `explorer_m2_3`:
- `src/components/ui/TagChip.tsx`:
  - Must accept `tag: string` (raw or normalized).
  - Normalizes `tag` internally using `normalizeTag(tag)` for href generation (`/tags/${encodeURIComponent(normalizeTag(tag))}`).
  - Supports `active?: boolean` (for active filter pills).
  - Supports `removable?: boolean` and `onRemove?: () => void` (for tag inputs during event creation).
  - Renders `#${normalizeTag(tag)}` or formatted text.

---

## 5. Verification & Testing Matrix

### 5.1 Test Scenarios & Invariant Verification

| Test Reference | Invariant Verified | Method |
|---|---|---|
| `tier1-features.test.mjs: 5.1` | Standardized category hierarchy defines all 7 domains with valid subcategories | `assert.equal(keys.length, 7)`, `STANDARDIZED_CATEGORIES.Technology.includes('Artificial Intelligence')` |
| `tier1-features.test.mjs: 5.2` | Tag normalization collapses symbols and spaces into lowercased hyphens | `normalizeTag('Machine Learning & AI') === 'machine-learning-ai'` |
| `tier1-features.test.mjs: 5.3` | Duplicate custom tag proposals detected case-insensitively and at slug level | `client.addCustomTag('org', '  Cloud Native  ').isNew === false` |
| `tier1-features.test.mjs: 5.4` | Dedicated topic hub `/tags/[slug]` aggregates events, posts, orgs, journals | `client.getTagHub('ai').count > 0` |
| `tier1-features.test.mjs: 5.5` | Tag navigation chips handle mixed-case and symbols safely | `normalizeTag('Robotics & Automation 2026!') === 'robotics-automation-2026'` |
| `tier2-boundaries.test.mjs: 5.1` | Tag normalization collapses emojis and consecutive hyphens | `normalizeTag('🚀 AI & Cloud!! -- 2026') === 'ai-cloud-2026'` |
| `tier2-boundaries.test.mjs: 5.2` | Empty or punctuation-only tag proposal throws `InvalidTag` | `assert.throws(() => client.addCustomTag('org', '   !@#$%   '), /InvalidTag/)` |
| `tier2-boundaries.test.mjs: 5.3` | Case-insensitive deduplication across mixed case formats | `MACHINE-LEARNING` matches existing `Machine Learning` |
| `tier2-boundaries.test.mjs: 5.4` | Tag hub query with invalid or punctuation slug throws `InvalidSlug` | `assert.throws(() => client.getTagHub(''), /InvalidSlug/)` |
| `tier2-boundaries.test.mjs: 5.5` | Canonical taxonomy domain integrity strictly enforced | `STANDARDIZED_CATEGORIES.Technology.includes('Basketball') === false` |
| `tier3-combinations.test.mjs: 3.4` | Normalized custom tags bridge global search and `/tags/[slug]` | Adding tag and event enables retrieval across search & tag hub |
| `tier3-combinations.test.mjs: 3.10` | Topic hub aggregates both upcoming events and retrospective journals | Tag hub aggregates published journals and upcoming events |
| `tier3-combinations.test.mjs: 3.11` | Posts mentioning tagged topics appear in dedicated tag hub streams | Tag hub gathers posts containing tag |
| `tier4-scenarios.test.mjs: 4.3` | Full discovery, tag hub navigation & social engagement pipeline | End-to-end tag lifecycle from proposal to hub engagement |

### 5.2 Verification Commands
To independently verify the implementation:
```bash
# 1. Run all E2E test suites (Tiers 1-4)
node --test tests/e2e/*.test.mjs

# 2. Run Tier 1 and Tier 2 category/tag suites specifically
node --test --test-reporter=spec tests/e2e/tier1-features.test.mjs
node --test --test-reporter=spec tests/e2e/tier2-boundaries.test.mjs

# 3. Verify TypeScript type safety
npm run typecheck

# 4. Verify ESLint rules
npm run lint

# 5. Verify Next.js production build
npm run build
```

---

## 6. Implementation Task List for Builder

1. **Step 1**: Create `src/lib/tags.ts` implementing `STANDARDIZED_CATEGORIES`, `CATEGORY_DOMAINS`, `normalizeTag`, `isValidTag`, `checkDuplicateTag`, `findDomainForSubcategory`, and `getTagHubContent`.
2. **Step 2**: Create `src/lib/utils.ts` re-exporting all tag functions and taxonomy constants.
3. **Step 3**: Update `src/lib/types.ts` to add `subCategory?: string;` and allow `CategoryDomain` in `EventItem.category`.
4. **Step 4**: Update `src/lib/data.ts` to export `STANDARDIZED_CATEGORIES` and `CATEGORY_DEFINITIONS`, and update initial events with canonical categories, subcategories, and normalized tags.
5. **Step 5**: Update `addCustomTag` in `src/lib/store.ts` to handle arity `(orgId, tag)` and `(tag)`, enforce `InvalidTag` validation, and return `{ tag, isNew }`.
6. **Step 6**: Create dynamic route `src/app/tags/[slug]/page.tsx` with full multi-entity aggregation, tabbed filtering, Swiss-minimalist styling, and quick action buttons.
7. **Step 7**: Update discovery filter pills in `src/app/events/page.tsx` and `src/app/organizations/page.tsx` with the 7 canonical domains and subcategory drilldown.
8. **Step 8**: Run full test and build verification suite.
