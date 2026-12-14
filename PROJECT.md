# Project: Organice Platform Upgrade

## Current revamp execution

The preserved-layout revamp is in progress. [docs/revamp-plan.md](docs/revamp-plan.md) combines both supplied source documents and tracks the full scope. [docs/architecture.md](docs/architecture.md) describes current implementation; historical milestones below are not completion claims. The default workspace remains a browser-local demo. Supabase accounts, profile/customization/privacy settings and participation history, organization discovery/editing/recruitment and audited memberships, live connections/private follows, live events/attendance/reviews, journal lifecycle, identity/RLS hardening and transactional APIs are implemented locally. Remaining domain integration and hosted acceptance are open. See [docs/authentication.md](docs/authentication.md).

## Architecture
Organice is a Next.js 16 App Router application with React 19, TypeScript, Tailwind CSS, Lucide and Zustand, designed to unite institutions, student organizations, communities, event organizers, sponsors, and general users.

### High-Level Layers
1. **Presentation Layer (`src/app/`, `src/components/`)**:
   - Next.js App Router routes with responsive desktop/tablet/mobile layouts.
   - Core production routes: `/feed`, `/events`, `/events/[id]`, `/partners`, `/organizations`, `/org/[slug]`, `/journals/[id]`, `/tags/[slug]`, `/search`, `/profile`, `/profile/[id]`, `/settings`, `/verification`, `/dashboard/*`.
   - Demo mode entry is explicitly handled via `/login` and clearly labeled browser-local demo state (legacy `/launch` and `/preview` studio tools have been removed).
   - Component system: `src/components/layout/` (Header, Sidebar), `src/components/ui/` (buttons, badges, inputs, FileUpload, modal), domain components (`feed/`, `events/`, `journals/`, `tags/`, `trust/`, `profile/`).
2. **State & Persistence Layer (`src/lib/store.ts`, `src/lib/useHydratedStore.ts`)**:
   - Dual-mode persistence: Zustand store enhanced with `persist` middleware storing state in `localStorage` with offline resilience.
   - Explicit store hydration and hydration-aware editors; `useHydratedStore` uses React's server/client snapshot boundary.
   - Client-side media handling: `FileUpload` with `FileReader.readAsDataURL` and HTML5 canvas downscaling (max dimension 1200px, 0.82 quality) to safely store images in localStorage without exceeding browser quota.
   - Explicit demo/live separation. Credentials alone never enable live synchronization; live community repositories and UI integration remain incomplete.
3. **Domain & Data Model Layer (`src/lib/types.ts`, `src/lib/data.ts`, `src/supabase/schema.sql`)**:
   - Extended TypeScript models: `Persona` (with privacy & profile fields), `PostItem` (with authorType, reactions, nested comments), `EventItem` (with organizer and promoter links), `EventJournal` (retrospectives, milestones, sponsors, AI recaps), `CategoryDefinition` & `TagDefinition` (hierarchical taxonomy), `PromoterInvitation` (trust & confirmation workflow).
   - Supabase SQL schema migrations defining relational tables, foreign keys, and RLS policies.
4. **Verification & Testing Layer (`tests/unit/`, `tests/e2e/`)**:
   - Native Node.js test runner (`node --test tests/**/*.test.mjs`).
   - Dual-track opaque-box E2E test suite covering Tiers 1-4 and Tier 5 adversarial tests.

---

## Feature Inventory
| # | Feature | Description | Milestone | Source |
|---|---------|-------------|-----------|--------|
| 1 | Dual-Mode Zustand Persistence | Store persistence via localStorage with Next.js hydration safety and Supabase sync hook | M1 | R1 |
| 2 | Demo Mode Isolation | Decouple browser-local demo role switching from live accounts and remove legacy studio routes | M1 | R1 |
| 3 | Client-Side File Upload | Drag-and-drop `FileUpload` using FileReader & Canvas downscaling (avatars, posters, post images, receipts) | M1 | R1 |
| 4 | Extended Domain Models & SQL Migration | Add types and SQL tables for journals, promoters, hierarchical categories, tags, and extended profiles | M1 | R1, R3-R7 |
| 5 | Header Live Search Dropdown | Debounced search in Header with categorized live suggestions (Events, Orgs, People, Posts, Journals) | M2 | R2 |
| 6 | Dedicated Search Page (`/search`) | Search page with category tabs, faceted filters (date, format, fee, verification, tags), query sync | M2 | R2 |
| 7 | Standardized Multi-Level Category Taxonomy | 7 standardized domains (Tech, Sports, Arts, Academic, Business, Social Impact, General) & subcategories | M2 | R5 |
| 8 | Tag Hub Pages (`/tags/[slug]`) | Dedicated topic pages aggregating related events, organizations, posts, and journals | M2 | R5 |
| 9 | Clickable Tag Chips | Standardized clickable tag chips navigating to `/tags/[slug]` across events, posts, and organizations | M2 | R5 |
| 10 | Multi-Format Post Composer | Composer on `/feed` supporting General, Announcement, Journal, Competition, and Fundraising formats | M3 | R3 |
| 11 | Representative Identity Toggle | Toggle in composer to publish as Personal identity or Managed Organization letterhead | M3 | R3 |
| 12 | Post Media Attachments | Client-side image attachment in post composer via FileReader integration | M3 | R3 |
| 13 | Full Post Lifecycle | Complete post operations: create, edit, delete, react with emojis, nested comment replies, bookmark, share | M3 | R3 |
| 14 | Event Publishing Flow | Event creation modal/form in org dashboard allowing organizers to publish events with tags, fee, deadlines | M4 | R4 |
| 15 | Dedicated Journal Reading Page (`/journals/[id]`) | Editorial layout, photo gallery, metrics, milestones, sponsors, lessons learned, and parent event link | M4 | R4 |
| 16 | Journal Creation & AI Retrospective Recap | Rich journal drafting/publishing by org leaders and AI-assisted summary/recap generation | M4 | R4 |
| 17 | Promoter Partner Management | 6 partner types (Event promoter, Media, Community, Sponsor, Venue, Academic partner) | M4 | R6 |
| 18 | Two-Way Promoter Confirmation Workflow | Invitation state machine (`CONFIRMED`, `UNCONFIRMED`, `REJECTED`) with notification alerts | M4 | R6 |
| 19 | Event Trust Information Panel | Trust panel on `/events/[id]` displaying organizer verification, promoter badges, and past journals | M4 | R6 |
| 20 | Profile Index & Customization (`/profile`, `/profile/[id]`) | Dedicated profile page with avatar, cover, bio, institution selection/suggestion, academic year, skills, social links | M5 | R7 |
| 21 | Granular Profile Privacy Controls | 3-tier visibility settings (`PUBLIC`, `CONNECTIONS_ONLY`, `PRIVATE`) and verified vs self-reported badge | M5 | R7 |
| 22 | Settings State Mutation | Wire `/settings` form directly to Zustand `updateProfile` action ensuring edits persist | M5 | R7 |
| 23 | Swiss-Minimalist Polish & Emil Kowalski Micro-Interactions | Refined typography, crisp borders, subtle spring transitions, accessible focus states | M5 | R8 |
| 24 | Elimination of Placeholder Buttons | Replace all static/mock buttons (share, bookmark, download ticket pass, verification upload) with real handlers | M5 | R8 |
| 25 | E2E Testing Suite (Tiers 1-4) | Comprehensive opaque-box test suite verifying all 8 requirements independently | M6 (Final) | E2E Track |
| 26 | Adversarial Coverage Hardening (Tier 5) | White-box edge case testing and quality gate verification | M6 (Final) | R1-R8 |

---

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| M1 | Core Persistence, Environment Isolation & Data Models | R1 (Zustand persist, useHydratedStore, FileUpload, route isolation) + Types & Schema | none | DONE |
| M2 | Global Search, Filtering & Hierarchical Taxonomy | R2 (`/search`, Header dropdown) + R5 (7 category domains, `/tags/[slug]`, tag chips) | M1 | IN_PROGRESS |
| M3 | Social Feed, Multi-Format Composer & Post Lifecycle | R3 (Composer, identity toggle, edit/delete/react/nested replies/bookmark/share) | M1 | PLANNED |
| M4 | Event Journals, Retrospectives & Promoter Trust | R4 (`/journals/[id]`, event publishing, AI recap) + R6 (promoter invitations, trust panel) | M1 | PLANNED |
| M5 | Profile Customization, Privacy Controls & UI Polish | R7 (profile edits, privacy tiers, settings save) + R8 (Swiss aesthetic, no dead buttons) | M1 | PLANNED |
| M6 | Final Milestone: E2E Verification & Adversarial Hardening | Pass 100% E2E tests (Tiers 1-4) + Tier 5 coverage hardening + full quality gate pass | M1, M2, M3, M4, M5, TEST_READY | PLANNED |

---

## Interface Contracts

### M1 (Store & FileUpload) ↔ All Modules
- `useOrganiceStore`: Zustand hook persisted with `localStorage` key `'organice-storage-v1'`.
- `useHydratedStore<T>(selector)`: Safe hook returning `(state: OrganiceStore) => T` after hydration to prevent SSR mismatch.
- `FileUpload`: `src/components/ui/FileUpload.tsx`
  - Props: `{ onFileSelect: (dataUrl: string, file: File) => void, accept?: string, maxSizeMB?: number, aspect?: string, label?: string }`
  - Encodes images to compressed base64 data URLs via canvas downscaling.
- Store actions contract:
  - `updateProfile(personaId: string, updates: Partial<Persona>): void`
  - `createPost(post: Omit<PostItem, 'id' | 'createdAt' | 'likes' | 'comments' | 'reactions'>): void`
  - `editPost(postId: string, content: string, mediaUrls?: string[]): void`
  - `deletePost(postId: string): void`
  - `reactToPost(postId: string, reactionType: string, personaId: string): void`
  - `addComment(postId: string, content: string, author: { id: string, name: string, avatar: string }, parentId?: string): void`
  - `bookmarkPost(postId: string, personaId: string): void`
  - `createEvent(event: Omit<EventItem, 'id'>): string`
  - `createJournal(journal: Omit<EventJournal, 'id' | 'createdAt'>): string`
  - `updateJournal(journalId: string, updates: Partial<EventJournal>): void`
  - `invitePromoter(eventId: string, promoter: Omit<PromoterInvitation, 'id' | 'status' | 'invitedAt'>): void`
  - `respondPromoterInvitation(invitationId: string, response: 'CONFIRMED' | 'REJECTED'): void`
  - `addCustomTag(tag: string): void`

### M2 (Search & Tags) ↔ Feed & Events
- `/search`: Query parameters `?q=...&category=...&format=...&fee=...&tag=...`
- `/tags/[slug]`: Displays all entities matching tag (normalized lowercase slug).
- Tag chip component: `<TagChip tag={string} href={`/tags/${encodeURIComponent(tag.toLowerCase())}`} />`

### M4 (Journals & Promoters) ↔ Events
- `EventItem.journalId?: string`: Link from event to retrospective journal.
- `EventJournal.eventId: string`: Bidirectional link back to parent event.
- `EventItem.promoterInvitations: PromoterInvitation[]`: List of promoters with confirmation status.
- Event Trust Panel: Displays confirmed promoters, organizer verification badge, and past journals.

---

## Code Layout
```
c:\Users\LENOVO\Downloads\Organice\
├── src/
│   ├── app/
│   │   ├── layout.tsx                # Clean RootLayout without leaking demo tools
│   │   ├── page.tsx                  # Landing / Home
│   │   ├── feed/page.tsx             # Social Feed with multi-format composer
│   │   ├── search/page.tsx           # Global search with faceted filters (M2)
│   │   ├── journals/[id]/page.tsx    # Dedicated retrospective journal reader (M4)
│   │   ├── tags/[slug]/page.tsx      # Topic hub page (M2)
│   │   ├── events/page.tsx           # Event discovery
│   │   ├── events/[id]/page.tsx      # Event details & Event Trust Information Panel
│   │   ├── profile/page.tsx          # Profile redirect to active persona (M5)
│   │   ├── profile/[id]/page.tsx     # Profile page with edit modal & privacy (M5)
│   │   ├── settings/page.tsx         # Account settings updating store (M5)
│   │   ├── partners/page.tsx          # Partners & Promoters connector hub
│   │   └── ...
│   ├── components/
│   │   ├── layout/
│   │   │   ├── Header.tsx            # Header with debounced live search dropdown
│   │   │   ├── Sidebar.tsx           # Standard navigation without dev leaks
│   │   │   └── MobileBottomNav.tsx   # Mobile quick-navigation bar
│   │   ├── ui/
│   │   │   ├── FileUpload.tsx        # Drag-and-drop FileReader with Canvas downscaling
│   │   │   ├── TagChip.tsx           # Clickable navigation chip
│   │   │   └── ...
│   │   ├── feed/                     # PostCard, PostComposer, CommentThread
│   │   ├── journals/                 # JournalEditor, JournalViewer, MilestoneTimeline
│   │   ├── trust/                    # EventTrustPanel, PromoterBadge
│   │   └── profile/                  # ProfileEditModal, PrivacyField
│   ├── lib/
│   │   ├── types.ts                  # Domain interfaces & models
│   │   ├── store.ts                  # Persisted Zustand store
│   │   ├── useHydratedStore.ts       # Hydration-safe SSR hook
│   │   ├── data.ts                   # Initial seed data
│   │   └── utils.ts                  # Helpers & tag normalization
│   └── supabase/
│       ├── schema.sql                # Complete updated PostgreSQL DDL
│       └── migrations/               # Incremental SQL migrations
└── tests/
    ├── unit/                         # Unit tests (node:test)
    └── e2e/                          # E2E test suites (Tiers 1-4, Tier 5)
```
