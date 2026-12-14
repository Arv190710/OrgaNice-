# Milestone 1 Strategy & Blueprint: Route/Demo Isolation, Domain Types & Database Schema

**Author:** explorer_m1_3 (teamwork_preview_explorer)  
**Date:** 2026-10-23  
**Working Directory:** `c:\Users\LENOVO\Downloads\Organice\.agents\teamwork\explorer_m1_3`  
**Status:** Complete Strategy & Blueprint for Builder Execution

---

## 1. Executive Summary

Milestone 1 establishes the core foundational infrastructure for the Organice platform upgrade across three architectural pillars:
1. **Route & Persona Demo Isolation (R1):** Decoupling the global `<PersonaSwitcher />` and `/launch` navigation from production routes (`/feed`, `/events`, `/organizations`, `/profile`, `/verification`), ensuring a pristine production user experience while preserving rapid testing when `?demo=true` or visiting `/launch`.
2. **Domain Type Extensions (R1, R3, R4, R5, R6, R7):** Extending `src/lib/types.ts` with comprehensive models for Event Journals, Promoter Invitations, 7-Domain Category Hierarchies, Standardized Tags, Extended Personas with field privacy, and Social Posts with reactions, author types, and nested comment replies.
3. **Database Schema Migration (`20261023_000002_platform_upgrade_schema.sql`):** Implementing a robust PostgreSQL DDL migration with Row Level Security (RLS) policies for posts, comments, reactions, journals, promoter partnerships, and category/tag taxonomies, accompanied by pgTAP tests.

---

## 2. Pillar 1: Persona Demo & Route Isolation Architecture

### 2.1 Current State Audit & Problem Statement
- **Global Leakage in `src/app/layout.tsx` (Lines 34-35):**
  `<PersonaSwitcher />` is currently rendered directly inside `RootLayout` without route checks. Every visitor on `/`, `/feed`, `/events`, `/organizations`, `/profile`, and `/verification` sees the top black RBAC simulation bar.
- **Sidebar Clutter in `src/components/layout/Sidebar.tsx` (Lines 92-96):**
  `Insta Launch Preview` (`/launch`) is listed inside the standard `secondaryNav` ("Explore & Community") alongside production features like Events, Messages, and Notifications.
- **Requirement R1:** Isolate `/launch` and persona demo controls from production routes. Dev tools must not leak onto public pages.

### 2.2 Proposed Solution & Implementation Blueprint

#### A. Scoped Persona Switcher with Next.js 14 Safe Suspense
In `src/components/layout/PersonaSwitcher.tsx`, inspect `usePathname()` and `useSearchParams()` from `next/navigation`:
```tsx
'use client';

import React, { useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { useOrganiceStore } from '@/lib/store';
import { ShieldCheck, ChevronDown, Check, Building2 } from 'lucide-react';

export const PersonaSwitcher: React.FC = () => {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { activePersona, personas, setActivePersona } = useOrganiceStore();
  const [isOpen, setIsOpen] = useState(false);

  // Scoped strictly to /launch, /preview, or when explicitly requested via ?demo=true
  const isDemoRoute = pathname === '/launch' || pathname === '/preview';
  const isDemoQuery = searchParams.get('demo') === 'true';

  if (!isDemoRoute && !isDemoQuery) {
    return null;
  }

  // ... (renders RBAC bar only when on demo route or demo query is present)
```

In `src/app/layout.tsx`:
Wrap `<PersonaSwitcher />` in a React `<Suspense fallback={null}>` boundary to satisfy Next.js App Router static compilation rules for `useSearchParams()`:
```tsx
import { Suspense } from 'react';
import { PersonaSwitcher } from '@/components/layout/PersonaSwitcher';

// In RootLayout JSX:
<body className="min-h-screen bg-slate-50 flex flex-col font-sans">
  {/* Sticky Persona Switcher & RBAC Bar - Scoped to /launch or ?demo=true */}
  <Suspense fallback={null}>
    <PersonaSwitcher />
  </Suspense>
  ...
```

#### B. Sidebar Isolation & Badging
In `src/components/layout/Sidebar.tsx`:
1. Remove `{ name: 'Insta Launch Preview', href: '/launch', icon: Sparkles }` from `secondaryNav`.
2. Introduce a segregated, badged "Studio & Demo Tools" section positioned at the bottom of the navigation scrollable area (above the AI Assistant card):

```tsx
{/* Studio & Demo Tools (Isolated Section) */}
<div className="pt-2 border-t border-slate-100">
  <div className="px-3 pb-2 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
    <span>Studio & Demo</span>
    <span className="bg-amber-100 text-amber-800 px-1.5 py-0.2 rounded text-[9px] font-semibold">
      Demo
    </span>
  </div>
  <Link
    href="/launch"
    className={`flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
      pathname === '/launch'
        ? 'bg-amber-50 text-amber-900 font-semibold'
        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
    }`}
  >
    <div className="flex items-center space-x-3">
      <Sparkles className="w-4 h-4 text-amber-600 flex-shrink-0" />
      <span>Insta Launch Studio</span>
    </div>
    <span className="text-[10px] bg-slate-100 text-slate-600 border border-slate-200 px-1.5 py-0.5 rounded font-medium">
      Preview
    </span>
  </Link>
</div>
```

---

## 3. Pillar 2: Domain Type Extensions in `src/lib/types.ts`

To support all downstream milestones (M2 through M6) without breaking existing code, the domain models must be cleanly extended.

### 3.1 Verbatim TypeScript Definitions for `src/lib/types.ts`

```typescript
// ==========================================
// 1. Roles & Extended Persona
// ==========================================

export type Role =
  | 'PLATFORM_ADMIN'
  | 'INSTITUTION_ADMIN'
  | 'ORG_OWNER'
  | 'ORG_ADMIN'
  | 'TREASURER'
  | 'EVENT_MANAGER'
  | 'ORG_MEMBER'
  | 'GENERAL_USER';

export type PrivacyVisibility = 'PUBLIC' | 'CONNECTIONS_ONLY' | 'PRIVATE';

export interface PersonaFieldVisibility {
  email: PrivacyVisibility;
  academicYear: PrivacyVisibility;
  institutionAffiliation: PrivacyVisibility;
  skills: PrivacyVisibility;
  socialLinks: PrivacyVisibility;
  eventPreferences: PrivacyVisibility;
  registeredEvents: PrivacyVisibility;
}

export interface PersonaSocialLinks {
  github?: string;
  linkedin?: string;
  x?: string;
  instagram?: string;
  website?: string;
}

export interface Persona {
  id: string;
  name: string;
  handle: string;
  role: Role;
  roleTitle: string;
  avatar: string;
  coverPhoto?: string;
  email: string;
  bio: string;
  organizationId?: string;
  organizationName?: string;
  institutionAffiliation?: string;
  isInstitutionVerified?: boolean;
  academicYear?: string;
  skills?: string[];
  socialLinks?: PersonaSocialLinks;
  eventPreferences?: string[];
  fieldVisibility?: Partial<PersonaFieldVisibility>;
}

// ==========================================
// 2. Event Journals & Retrospectives (R4)
// ==========================================

export type JournalStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

export interface JournalMetric {
  label: string;
  value: string | number;
  change?: string;
  icon?: string;
}

export interface JournalMilestone {
  title: string;
  description: string;
  date?: string;
  achieved: boolean;
}

export interface JournalSponsor {
  name: string;
  logo?: string;
  tier?: 'TITLE' | 'PLATINUM' | 'GOLD' | 'SILVER' | 'COMMUNITY' | 'MEDIA';
  websiteUrl?: string;
}

export interface JournalAiRecap {
  executiveSummary: string;
  highlights: string[];
  sentimentScore: number;
  keyTakeaways: string[];
  generatedAt: string;
}

export interface EventJournal {
  id: string;
  eventId: string;
  organizationId: string;
  title: string;
  summary: string;
  content: string;
  coverUrl: string;
  galleryUrls: string[];
  metrics: Record<string, string | number> | JournalMetric[];
  milestones: JournalMilestone[];
  sponsors: JournalSponsor[];
  lessonsLearned: string[];
  aiRecap?: JournalAiRecap;
  publishedAt?: string;
  createdAt: string;
  updatedAt: string;
  status: JournalStatus;
  author?: {
    id: string;
    name: string;
    avatar: string;
    role: string;
  };
}

// ==========================================
// 3. Promoter Trust & Confirmation Workflow (R6)
// ==========================================

export type PromoterType =
  | 'EVENT_PROMOTER'
  | 'MEDIA_PARTNER'
  | 'COMMUNITY_PARTNER'
  | 'SPONSOR'
  | 'VENUE_PARTNER'
  | 'ACADEMIC_PARTNER';

export type PromoterStatus = 'CONFIRMED' | 'UNCONFIRMED' | 'REJECTED';

export interface PromoterInvitation {
  id: string;
  eventId: string;
  organizationId?: string;
  promoterName: string;
  promoterLogo?: string;
  promoterType: PromoterType;
  status: PromoterStatus;
  invitedAt: string;
  respondedAt?: string;
  notes?: string;
  contactEmail?: string;
  tier?: string;
  websiteUrl?: string;
}

// ==========================================
// 4. Hierarchical Categories & Standardized Tags (R5)
// ==========================================

export type CategoryDomain =
  | 'Technology'
  | 'Sports'
  | 'Arts & Creativity'
  | 'Academic'
  | 'Business'
  | 'Social Impact'
  | 'General';

export interface SubcategoryDefinition {
  id: string;
  name: string;
  slug: string;
  description?: string;
  icon?: string;
}

export interface CategoryDefinition {
  id: string;
  name: string;
  slug: string;
  domain: CategoryDomain;
  description: string;
  icon: string;
  subcategories: SubcategoryDefinition[];
}

export interface TagDefinition {
  id: string;
  name: string;
  slug: string;
  categoryDomain?: CategoryDomain;
  description?: string;
  usageCount: number;
  isVerified: boolean;
  createdAt: string;
}

// ==========================================
// 5. Extended Social Feed & Post Lifecycle (R3)
// ==========================================

export type PostAuthorType = 'PERSONAL' | 'ORGANIZATION';

export type ReactionType =
  | 'LIKE'
  | 'CELEBRATE'
  | 'SUPPORT'
  | 'INSIGHTFUL'
  | 'LOVE';

export interface PostReaction {
  type: ReactionType;
  count: number;
  userReacted: boolean;
  userIds?: string[];
}

export interface PostComment {
  id: string;
  postId?: string;
  authorId?: string;
  authorName: string;
  authorAvatar: string;
  content: string;
  createdAt: string;
  parentId?: string; // Supports nested replies
}

export type PostType =
  | 'GENERAL'
  | 'ANNOUNCEMENT'
  | 'EVENT'
  | 'JOURNAL'
  | 'COMPETITION'
  | 'CAMPAIGN'
  | 'RECAP';

export interface PostItem {
  id: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorAvatar: string;
  authorRole: string;
  authorType?: PostAuthorType; // Personal identity vs Managed Org
  organizationId?: string;
  isVerifiedOrg: boolean;
  content: string;
  mediaUrls?: string[];
  type: PostType;
  eventId?: string;
  journalId?: string;
  campaignId?: string;
  likes: number; // Retained for backwards compatibility
  isLiked: boolean; // Retained for backwards compatibility
  reactions?: Record<string, number> | PostReaction[];
  userReaction?: ReactionType;
  commentsCount: number;
  sharesCount: number;
  isBookmarked?: boolean;
  createdAt: string;
  updatedAt?: string;
  comments?: PostComment[];
}

// ==========================================
// 6. Extended Event Item Links
// ==========================================

export interface EventItem {
  id: string;
  title: string;
  slug: string;
  posterUrl: string;
  organizerId: string;
  organizerName: string;
  organizerLogo: string;
  isOrganizerVerified: boolean;
  category: EventCategory;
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
  journalId?: string; // Retrospective link (R4)
  promoterInvitations?: PromoterInvitation[]; // Partner trust & promoters (R6)
}
```

### 3.2 Compatibility & Safety Verification
- **Backward Compatibility:** All existing fields in `Persona`, `PostItem`, and `EventItem` are preserved. Newly added fields are optional (`?`) or have defaults.
- **TypeScript Gate:** Existing code in `src/app/`, `src/components/`, `src/lib/data.ts`, and `src/lib/store.ts` will continue to compile cleanly with `npm run typecheck`.

---

## 4. Pillar 3: Database Schema Migration (`20261023_000002_platform_upgrade_schema.sql`)

### 4.1 Schema DDL Script
The complete migration must be placed at `supabase/migrations/20261023_000002_platform_upgrade_schema.sql` and mirrored into `src/supabase/schema.sql`.

```sql
-- Migration: 20261023_000002_platform_upgrade_schema.sql
-- Description: Platform Upgrade schema additions for Organice
-- Tables added: posts, post_comments, post_reactions, post_bookmarks, event_journals, 
--               promoter_invitations, category_definitions, subcategory_definitions, 
--               tag_definitions, entity_tags.
-- Columns added: profiles (cover_photo_url, academic_year, skills, social_links, 
--                          event_preferences, is_institution_verified, field_visibility)
--                events (journal_id)

-- 1. Upgrade Profiles Table
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS cover_photo_url TEXT,
ADD COLUMN IF NOT EXISTS academic_year TEXT,
ADD COLUMN IF NOT EXISTS skills TEXT[] DEFAULT '{}',
ADD COLUMN IF NOT EXISTS social_links JSONB DEFAULT '{}'::jsonb,
ADD COLUMN IF NOT EXISTS event_preferences TEXT[] DEFAULT '{}',
ADD COLUMN IF NOT EXISTS is_institution_verified BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS field_visibility JSONB DEFAULT '{"email":"PUBLIC","academicYear":"PUBLIC","institutionAffiliation":"PUBLIC","skills":"PUBLIC","socialLinks":"PUBLIC","eventPreferences":"PUBLIC","registeredEvents":"PUBLIC"}'::jsonb;

-- 2. Event Journals (R4)
CREATE TABLE IF NOT EXISTS public.event_journals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    author_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    summary TEXT NOT NULL,
    content TEXT NOT NULL,
    cover_url TEXT,
    gallery_urls TEXT[] DEFAULT '{}',
    metrics JSONB DEFAULT '{}'::jsonb,
    milestones JSONB DEFAULT '[]'::jsonb,
    sponsors JSONB DEFAULT '[]'::jsonb,
    lessons_learned TEXT[] DEFAULT '{}',
    ai_recap JSONB,
    status TEXT NOT NULL DEFAULT 'DRAFT', -- DRAFT, PUBLISHED, ARCHIVED
    published_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Bidirectional link from events to event_journals
ALTER TABLE public.events
ADD COLUMN IF NOT EXISTS journal_id UUID REFERENCES public.event_journals(id) ON DELETE SET NULL;

-- 3. Promoter Partner Invitations & Trust (R6)
CREATE TABLE IF NOT EXISTS public.promoter_invitations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
    promoter_name TEXT NOT NULL,
    promoter_logo TEXT,
    promoter_type TEXT NOT NULL, -- EVENT_PROMOTER, MEDIA_PARTNER, COMMUNITY_PARTNER, SPONSOR, VENUE_PARTNER, ACADEMIC_PARTNER
    status TEXT NOT NULL DEFAULT 'UNCONFIRMED', -- CONFIRMED, UNCONFIRMED, REJECTED
    invited_at TIMESTAMPTZ DEFAULT NOW(),
    responded_at TIMESTAMPTZ,
    notes TEXT,
    contact_email TEXT
);

-- 4. Hierarchical Category Taxonomy & Tag Hubs (R5)
CREATE TABLE IF NOT EXISTS public.category_definitions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    domain TEXT NOT NULL, -- Technology, Sports, Arts & Creativity, Academic, Business, Social Impact, General
    description TEXT,
    icon TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.subcategory_definitions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category_id UUID NOT NULL REFERENCES public.category_definitions(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    description TEXT,
    icon TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.tag_definitions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    category_domain TEXT,
    description TEXT,
    usage_count INT DEFAULT 0,
    is_verified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.entity_tags (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tag_id UUID NOT NULL REFERENCES public.tag_definitions(id) ON DELETE CASCADE,
    entity_id UUID NOT NULL,
    entity_type TEXT NOT NULL, -- EVENT, ORGANIZATION, POST, JOURNAL
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(tag_id, entity_id, entity_type)
);

-- 5. Social Feed, Posts & Comments (R3)
CREATE TABLE IF NOT EXISTS public.posts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
    author_type TEXT NOT NULL DEFAULT 'PERSONAL', -- PERSONAL, ORGANIZATION
    content TEXT NOT NULL,
    media_urls TEXT[] DEFAULT '{}',
    type TEXT NOT NULL DEFAULT 'GENERAL', -- GENERAL, ANNOUNCEMENT, EVENT, JOURNAL, COMPETITION, CAMPAIGN, RECAP
    event_id UUID REFERENCES public.events(id) ON DELETE SET NULL,
    campaign_id UUID REFERENCES public.fundraising_campaigns(id) ON DELETE SET NULL,
    likes_count INT DEFAULT 0,
    comments_count INT DEFAULT 0,
    shares_count INT DEFAULT 0,
    reactions JSONB DEFAULT '{"LIKE":0,"CELEBRATE":0,"SUPPORT":0,"INSIGHTFUL":0,"LOVE":0}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.post_comments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id UUID NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
    author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    parent_id UUID REFERENCES public.post_comments(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    reactions JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.post_reactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id UUID NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    reaction_type TEXT NOT NULL DEFAULT 'LIKE', -- LIKE, CELEBRATE, SUPPORT, INSIGHTFUL, LOVE
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(post_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.post_bookmarks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id UUID NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(post_id, user_id)
);

-- 6. Enable Row Level Security (RLS)
ALTER TABLE public.event_journals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promoter_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.category_definitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subcategory_definitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tag_definitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.entity_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_bookmarks ENABLE ROW LEVEL SECURITY;

-- 7. RLS Policies

-- Event Journals: Public read for published; organization leaders can view/edit drafts
CREATE POLICY "Public can view published journals" ON public.event_journals
FOR SELECT USING (status = 'PUBLISHED');

CREATE POLICY "Org leaders can manage journals" ON public.event_journals
FOR ALL USING (
    EXISTS (
        SELECT 1 FROM public.org_memberships
        WHERE org_memberships.organization_id = event_journals.organization_id
        AND org_memberships.user_id = auth.uid()
        AND org_memberships.role IN ('ORG_OWNER', 'ORG_ADMIN', 'EVENT_MANAGER')
    )
);

-- Promoter Invitations: Public read for confirmed; organizers manage; invitees respond
CREATE POLICY "Public can view confirmed promoter invitations" ON public.promoter_invitations
FOR SELECT USING (status = 'CONFIRMED');

CREATE POLICY "Event organizers can manage promoter invitations" ON public.promoter_invitations
FOR ALL USING (
    EXISTS (
        SELECT 1 FROM public.events
        JOIN public.org_memberships ON events.organization_id = org_memberships.organization_id
        WHERE events.id = promoter_invitations.event_id
        AND org_memberships.user_id = auth.uid()
        AND org_memberships.role IN ('ORG_OWNER', 'ORG_ADMIN', 'EVENT_MANAGER')
    )
);

-- Categories & Tags: Public read; admin/verified orgs insert
CREATE POLICY "Public can read categories" ON public.category_definitions FOR SELECT USING (true);
CREATE POLICY "Public can read subcategories" ON public.subcategory_definitions FOR SELECT USING (true);
CREATE POLICY "Public can read tags" ON public.tag_definitions FOR SELECT USING (true);
CREATE POLICY "Public can read entity tags" ON public.entity_tags FOR SELECT USING (true);

-- Posts & Comments: Public read; author management
CREATE POLICY "Public can view posts" ON public.posts FOR SELECT USING (true);
CREATE POLICY "Authenticated users can create posts" ON public.posts FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "Authors can update or delete their posts" ON public.posts
FOR ALL USING (author_id = auth.uid());

CREATE POLICY "Public can view post comments" ON public.post_comments FOR SELECT USING (true);
CREATE POLICY "Authenticated users can create comments" ON public.post_comments FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "Authors can delete their comments" ON public.post_comments
FOR DELETE USING (author_id = auth.uid());

-- Bookmarks & Reactions: User private management
CREATE POLICY "Users can manage own reactions" ON public.post_reactions
FOR ALL USING (user_id = auth.uid());

CREATE POLICY "Users can manage own bookmarks" ON public.post_bookmarks
FOR ALL USING (user_id = auth.uid());

-- 8. Seed Standardized 7 Category Domains
INSERT INTO public.category_definitions (name, slug, domain, description, icon) VALUES
('Technology & Engineering', 'technology', 'Technology', 'Software, AI, robotics, hardware, and engineering clubs.', 'Cpu'),
('Sports & Athletics', 'sports', 'Sports', 'Competitive athletics, e-sports, martial arts, and recreation.', 'Trophy'),
('Arts & Creativity', 'arts-creativity', 'Arts & Creativity', 'Music, performing arts, graphic design, film, and creative media.', 'Palette'),
('Academic & Research', 'academic', 'Academic', 'Subject study societies, scientific research, and academic symposiums.', 'GraduationCap'),
('Business & Entrepreneurship', 'business', 'Business', 'Startups, consulting, finance, marketing, and leadership incubators.', 'Briefcase'),
('Social Impact & Environment', 'social-impact', 'Social Impact', 'Community outreach, sustainability, volunteering, and charity.', 'HeartHandshake'),
('General & Campus Life', 'general', 'General', 'Campus festivals, student unions, culture clubs, and general interest.', 'Sparkles')
ON CONFLICT (slug) DO NOTHING;
```

---

## 5. Implementation Roadmap for Builder Agents

| Step | Target File | Action | Quality Gate |
|---|---|---|---|
| 1 | `src/components/layout/PersonaSwitcher.tsx` | Add route/query check (`/launch`, `/preview`, `?demo=true`). | `npm run typecheck` |
| 2 | `src/app/layout.tsx` | Wrap `<PersonaSwitcher />` in `<Suspense fallback={null}>`. | `npm run build` |
| 3 | `src/components/layout/Sidebar.tsx` | Remove `/launch` from `secondaryNav`; add isolated "Studio & Demo Tools" section. | `npm run lint` |
| 4 | `src/lib/types.ts` | Append extended types (`EventJournal`, `PromoterInvitation`, `CategoryDefinition`, `TagDefinition`, extended `Persona`, extended `PostItem`). | `npm run typecheck` |
| 5 | `supabase/migrations/20261023_000002_platform_upgrade_schema.sql` | Create migration script with DDL, constraints, RLS, and seed data. | SQL Syntax validation |
| 6 | `src/supabase/schema.sql` | Mirror migration updates into unified base schema. | File parity check |
| 7 | `tests/unit/types-and-schema.test.mjs` | Write unit tests verifying new types, category domains, promoter types, and migration DDL. | `npm run test` |

---

## 6. Verification Methods

1. **Route Isolation Verification:**
   - Navigating to `/feed`, `/events`, `/organizations`, `/profile`, `/verification` must NOT display `<PersonaSwitcher />`.
   - Navigating to `/launch` or `/preview` MUST display `<PersonaSwitcher />`.
   - Navigating to `/feed?demo=true` MUST display `<PersonaSwitcher />`.
2. **Sidebar Verification:**
   - Inspect `Sidebar.tsx`: `Insta Launch Studio` is positioned in an isolated section with a visible `Demo` / `Preview` badge, separated from public exploration items.
3. **Type Safety & Build:**
   - `npm run typecheck`: Exit code 0, 0 errors.
   - `npm run lint`: Exit code 0, 0 warnings.
   - `npm run test`: All unit tests pass.
   - `npm run build`: Production build passes without Next.js de-opt warnings.
