# 🔬 Organice — Senior Fullstack & UX Audit + AI Agent Revamp Blueprint

> Current execution: [Combined revamp plan](docs/revamp-plan.md) and [verified progress](docs/revamp-delivery.md). The audit below is historical source material; its findings are not claims about the current implementation. The existing layout remains the design constraint.

> [!IMPORTANT]
> This is a **full surgical audit** of the Organice codebase from a senior fullstack developer and senior UI/UX designer perspective. Every flaw is catalogued with its root cause, the fix, and a ready-to-paste Codex prompt. The final section defines **7 specialized AI agents** to parallelize the entire revamp.

---

## Table of Contents
1. [Architecture & Fullstack Flaws](#1-architecture--fullstack-flaws)
2. [UI/UX Design Critique](#2-uiux-design-critique)
3. [Data & Backend Flaws](#3-data--backend-flaws)
4. [Performance & DX Flaws](#4-performance--dx-flaws)
5. [Solutions Matrix](#5-solutions-matrix)
6. [Codex Prompts (Ready-to-Paste)](#6-codex-prompts)
7. [AI Agent Team Architecture](#7-ai-agent-team-architecture)
8. [Revamp Vision — LinkedIn-Inspired, Social-Native](#8-revamp-vision)

---

## 1. Architecture & Fullstack Flaws

### FLAW 1.1: `'use client'` on Root Layout kills SSR/SEO entirely
**File:** [`src/app/layout.tsx`](file:///c:/Users/LENOVO/Downloads/Organice/src/app/layout.tsx#L1)
**Severity:** 🔴 CRITICAL

The entire root layout is `'use client'`. This means **every single page** in the app is client-rendered. The landing page, events, organizations — everything is invisible to crawlers. Google sees an empty `<div>`. There is zero SSR, zero SEO, zero first-contentful-paint optimization.

**Root Cause:** `usePathname()` and `useState` are used directly in the layout for sidebar/header visibility logic.

**Fix:** Extract the client logic into a `<ClientShell>` wrapper component. Keep `layout.tsx` as a server component with proper `<head>` metadata using Next.js `metadata` API.

---

### FLAW 1.2: Zero real authentication — the app fakes identity
**File:** [`src/lib/store.ts`](file:///c:/Users/LENOVO/Downloads/Organice/src/lib/store.ts#L315)
**Severity:** 🔴 CRITICAL

There is no Supabase auth integration. The entire auth system is a persona switcher in Zustand that sets `activePersona` to one of 5 hardcoded users. Any user can become `PLATFORM_ADMIN` by switching personas. The RBAC is cosmetic.

```typescript
// This is the "authentication":
setActivePersona: (personaId: string) => {
  const persona = get().personas.find((p) => p.id === personaId);
  if (persona) set({ activePersona: persona });
}
```

**Fix:** Integrate Supabase Auth (`@supabase/ssr`), wire `auth.users` → `profiles` table, protect routes with middleware, derive RBAC from `org_memberships.role`.

---

### FLAW 1.3: No real database connection — entire app runs on localStorage
**File:** [`src/lib/supabase.ts`](file:///c:/Users/LENOVO/Downloads/Organice/src/lib/supabase.ts)
**Severity:** 🔴 CRITICAL

`supabase.ts` is a 19-line file that only checks if env vars exist. There is **no `createClient()` call**, no queries, no mutations. The schema.sql exists but is never used. Every piece of data lives in a massive Zustand `persist` store dumped into localStorage.

- 1270-line store.ts acts as both database AND business logic
- 795-line data.ts is hardcoded seed data that ships to the client
- No data isolation between users
- No pagination, no cursors, no server-side filtering

---

### FLAW 1.4: Giant monolithic Zustand store (1270 lines)
**File:** [`src/lib/store.ts`](file:///c:/Users/LENOVO/Downloads/Organice/src/lib/store.ts)
**Severity:** 🟠 HIGH

One store manages everything: personas, organizations, events, campaigns, donations, financial records, verification applications, posts, reviews, journals, promoters, tags, bookmarks, memberships, event participations, connections, follows, user follows, and direct messages.

Every state change re-renders every consumer. There are no slices, no selectors, no separation of concerns.

---

### FLAW 1.5: No middleware — zero route protection
**Severity:** 🔴 CRITICAL

There is no `middleware.ts` file anywhere. Protected routes like `/admin`, `/dashboard/finance`, `/dashboard/org` are accessible to anyone. The "protection" is a conditional render in the Sidebar that hides links — but the routes themselves are completely open.

---

### FLAW 1.6: `<title>` and `<meta>` in `<head>` inside client component
**File:** [`src/app/layout.tsx`](file:///c:/Users/LENOVO/Downloads/Organice/src/app/layout.tsx#L49-L55)
**Severity:** 🟠 HIGH

Next.js App Router uses the `metadata` export for SEO. Manually placing `<title>` inside a `'use client'` layout means the metadata is rendered client-side and won't be picked up by crawlers or social previews. No Open Graph, no Twitter cards.

---

## 2. UI/UX Design Critique

### FLAW 2.1: Sidebar is a feature dump, not a navigation hierarchy
**File:** [`src/components/layout/Sidebar.tsx`](file:///c:/Users/LENOVO/Downloads/Organice/src/components/layout/Sidebar.tsx)
**Severity:** 🟠 HIGH

The sidebar has: 6 primary nav items + 3 app nav items + 1 secondary nav item + conditional management section (3 items) + "Studio & Demo Tools" section + 3 promotional widgets ("Stronger community", "Join a Community", "Need help?").

**Compared to LinkedIn:** LinkedIn has ~8 items with clear grouping: core (Home, Network, Jobs, Messaging, Notifications) + profile. No promotional widgets cluttering the nav. The sidebar IS the nav, not a marketing page.

**Problems:**
- Too many items competing for attention (up to 13 items + 3 promo blocks)
- "Insta Launch Studio" is developer tooling mixed with user navigation
- Two "Copilot" triggers (sidebar button + header button) — redundant
- The "Join a Community" CTA in the sidebar is bizarre — users who are already logged in and navigating don't need onboarding CTAs in their sidebar

---

### FLAW 2.2: Feed page has identity crisis — is it a social feed or a CMS?
**File:** [`src/app/feed/page.tsx`](file:///c:/Users/LENOVO/Downloads/Organice/src/app/feed/page.tsx)
**Severity:** 🟠 HIGH

The feed page is 1065 lines. It contains:
- A **massive hero banner** at the top of a feed page (social feeds don't have hero sections — imagine LinkedIn showing a banner above your feed every time)
- A "Post as Organization" switcher (good concept, bad execution — it's a tiny toggle button)
- An "Audience" dropdown (`CAMPUS` / `CONNECTIONS` / `MEMBERS`) that does nothing (audience is never read server-side)
- The "Team Finder" tab uses **string matching on content** (`p.content.toLowerCase().includes('team')`) to find collaboration posts — this is not a feature, it's a hack
- Hardcoded fallback values: `{post.likes || 243}`, `{post.commentsCount || 45}`, `{post.sharesCount || 67}` — fake engagement numbers!

---

### FLAW 2.3: No proper feed algorithm — all posts shown chronologically
**Severity:** 🟠 HIGH

There is no "For You" algorithm. The "For You" tab just shows all posts unfiltered. The "Following" tab does basic set intersection. There is:
- No engagement weighting
- No recency decay
- No content diversity balancing
- No "seen" tracking
- No infinite scroll (uses "Load more" button with arbitrary batch of 5)

**What LinkedIn does (inspiration, not copy):** Weighted scoring based on connection strength × content type × engagement velocity × recency, with diversity injection to prevent echo chambers.

---

### FLAW 2.4: Every image is an external Unsplash URL loaded raw
**Severity:** 🟠 HIGH

Every avatar, poster, cover, and banner loads directly from `images.unsplash.com` with no optimization:
- No `next/image` component used anywhere (all `<img>` tags with `eslint-disable` comments)
- No lazy loading
- No srcset / responsive sizing
- No blur placeholder
- No CDN caching
- Images re-download on every navigation

---

### FLAW 2.5: Landing page sells the platform but doesn't onboard
**File:** [`src/app/page.tsx`](file:///c:/Users/LENOVO/Downloads/Organice/src/app/page.tsx)
**Severity:** 🟡 MEDIUM

The landing page shows featured events, organizations, and campaigns from the Zustand store (which means it shows **nothing** until the client JS loads and hydrates). There is:
- No loading skeleton
- No server-rendered content
- "Sign Up" button links to `/feed` — not to a registration page
- No social proof (testimonials, user count, institution logos)
- No value proposition differentiation (why Organice vs. a Facebook Group?)

---

### FLAW 2.6: Notifications are hardcoded mockups
**File:** [`src/components/layout/Header.tsx`](file:///c:/Users/LENOVO/Downloads/Organice/src/components/layout/Header.tsx#L700-L750)
**Severity:** 🟡 MEDIUM

The notification dropdown shows 3 hardcoded notification items and 3 hardcoded activity items. These never change. The badge always shows "3". There is no notification system — no events table, no real-time subscription, no read/unread tracking.

---

### FLAW 2.7: Mobile experience is an afterthought
**Severity:** 🟠 HIGH

- The mobile sidebar is a basic overlay with no animation
- No bottom navigation bar (essential for mobile social apps — LinkedIn, Instagram, and every social platform uses one)
- The header search input is tiny on mobile
- Feed cards don't adapt well to small screens (12px text across the board)
- No pull-to-refresh
- No swipe gestures

---

### FLAW 2.8: Typography monotony — everything is `text-xs`
**Severity:** 🟡 MEDIUM

Almost every text element across the entire app uses `text-xs` (12px). Headers, body text, metadata, buttons — all 12px. This creates a flat, unreadable information hierarchy where nothing stands out and everything blurs together. Even navigation labels are `text-xs`.

**What LinkedIn does:** Clear typographic scale — 24px titles, 16px body, 14px metadata, 12px timestamps. Each level serves a different cognitive purpose.

---

## 3. Data & Backend Flaws

### FLAW 3.1: API routes are stub responses
**File:** [`src/app/api/ai/route.ts`](file:///c:/Users/LENOVO/Downloads/Organice/src/app/api/ai/route.ts)
**Severity:** 🟡 MEDIUM

The AI route returns hardcoded template strings. The donate route likely does the same. There is no actual AI integration (no Gemini API key usage, no model calls).

---

### FLAW 3.2: Financial data exposed client-side with no protection
**Severity:** 🔴 CRITICAL

Bank account numbers (`127-00-1092837-4`), QRIS images, donor emails, and financial records are all shipped in the Zustand store to every client. The RLS policies in schema.sql would protect this if Supabase were connected — but since everything is client-side hardcoded data, anyone can read all financial records by opening DevTools.

---

### FLAW 3.3: Date handling is broken
**Severity:** 🟡 MEDIUM

Posts use relative strings like `'2 hours ago'`, `'5 hours ago'`, `'1 day ago'` as their `createdAt` values — these are not dates, they're static strings that never update. New posts get `'Just now'` which also never changes.

---

### FLAW 3.4: Search is full-scan, no indexing
**File:** [`src/lib/search.ts`](file:///c:/Users/LENOVO/Downloads/Organice/src/lib/search.ts)
**Severity:** 🟡 MEDIUM

Search iterates over every entity array with `.filter()` and `.toLowerCase().includes()`. For a demo this is fine, but at scale with thousands of events and orgs, this will lock the main thread.

---

## 4. Performance & DX Flaws

### FLAW 4.1: No code splitting — every page loads everything
**Severity:** 🟠 HIGH

Because the root layout is `'use client'` and imports the entire store, which imports 795 lines of seed data, every route transition loads the entire application state. There are no dynamic imports, no route-level code splitting.

---

### FLAW 4.2: Zustand persist causes hydration mismatches
**Severity:** 🟡 MEDIUM

The store uses `persist` middleware with localStorage. The `useHydratedStore.ts` hook exists to handle the mismatch, but it causes a flash of empty content on every page load while the store hydrates from localStorage.

---

### FLAW 4.3: No error boundaries
**Severity:** 🟡 MEDIUM

There are no `error.tsx` files, no error boundaries. If any component throws (e.g., a missing event ID in a dynamic route), the entire app crashes with a white screen.

---

## 5. Solutions Matrix

| # | Flaw | Priority | Solution | Agent |
|---|------|----------|----------|-------|
| 1.1 | Client root layout | P0 | Server layout + ClientShell wrapper | Architect |
| 1.2 | No auth | P0 | Supabase Auth + middleware | Auth Agent |
| 1.3 | No database | P0 | Supabase client + data access layer | Backend Agent |
| 1.4 | Monolith store | P1 | Split into domain slices | Backend Agent |
| 1.5 | No middleware | P0 | Route protection middleware | Auth Agent |
| 1.6 | Bad metadata | P1 | Next.js metadata API | Architect |
| 2.1 | Sidebar dump | P1 | LinkedIn-inspired nav redesign | UI Agent |
| 2.2 | Feed identity crisis | P1 | Clean social feed + algorithm | Feed Agent |
| 2.3 | No algorithm | P1 | Weighted feed scoring | Feed Agent |
| 2.4 | Raw images | P1 | next/image + CDN + blur placeholders | UI Agent |
| 2.5 | Landing page | P2 | Server-rendered, conversion-optimized | UI Agent |
| 2.6 | Fake notifications | P2 | Real notification system | Backend Agent |
| 2.7 | Mobile UX | P1 | Bottom nav + gesture support | UI Agent |
| 2.8 | Typography | P1 | Typographic scale system | UI Agent |
| 3.1 | Stub APIs | P2 | Real API routes with validation | Backend Agent |
| 3.2 | Data exposure | P0 | Server-only data fetching | Auth Agent |
| 3.3 | Broken dates | P2 | ISO timestamps + relative formatting | Backend Agent |
| 3.4 | Search perf | P2 | Supabase full-text search | Backend Agent |
| 4.1 | No code splitting | P1 | Dynamic imports + server components | Architect |
| 4.2 | Hydration flash | P2 | Loading skeletons + streaming | UI Agent |
| 4.3 | No error boundaries | P1 | error.tsx + not-found.tsx | Architect |

---

## 6. Codex Prompts (Ready-to-Paste)

### Prompt 1: Fix Root Layout Architecture (P0)

```
You are working on a Next.js 14 App Router project called Organice (organization hub & social platform).

CRITICAL FIX: The root layout (src/app/layout.tsx) is marked 'use client' which kills all SSR and SEO.

Task:
1. Convert src/app/layout.tsx to a SERVER component (remove 'use client')
2. Create a new file src/components/layout/ClientShell.tsx as a 'use client' wrapper that handles:
   - usePathname() for route-based layout switching
   - useState for mobile menu toggle
   - The conditional rendering logic (landing/auth pages vs app shell)
3. Move the Sidebar, Header, CopilotDrawer, and PersonaSwitcher imports into ClientShell
4. In the server layout.tsx:
   - Use Next.js metadata export for title, description, Open Graph
   - Import and render <ClientShell>{children}</ClientShell>
   - Keep the <html>, <body> tags with proper className
5. Add proper metadata:
   - title: "OrgaNice — Campus & Community Opportunity Hub"
   - description: existing description
   - openGraph with title, description, siteName
   - twitter card metadata

Tech stack: Next.js 14, TypeScript, Tailwind CSS
Do NOT change any component's internal behavior. Only restructure the layout boundary.
```

---

### Prompt 2: Integrate Supabase Auth (P0)

```
You are working on Organice, a Next.js 14 App Router project with Supabase PostgreSQL.

Task: Integrate real Supabase authentication to replace the fake persona switcher.

1. Install @supabase/supabase-js and @supabase/ssr
2. Create src/lib/supabaseClient.ts with:
   - createBrowserClient() for client components
   - createServerClient() for server components and route handlers
   - Use NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY from env
3. Create src/middleware.ts that:
   - Refreshes the auth session on every request
   - Protects /dashboard/*, /admin/*, /settings/*, /messages/* routes
   - Redirects unauthenticated users to /login
   - Allows /feed, /events, /organizations, /fundraising as public routes
4. Create src/app/login/page.tsx with:
   - Email + password sign in
   - Email + password sign up
   - OAuth button for Google
   - Proper error handling and loading states
5. Create src/app/api/auth/callback/route.ts for OAuth callback
6. Update the Zustand store to derive activePersona from the authenticated user's profile row instead of hardcoded personas

The existing schema has a profiles table that references auth.users(id).
Keep the Tailwind emerald design system. Use rounded-xl cards, text-xs font-semibold buttons.
```

---

### Prompt 3: Build Data Access Layer (P0)

```
You are working on Organice, a Next.js 14 project currently using a 1270-line Zustand store as a fake database. The real Supabase schema exists at src/supabase/schema.sql.

Task: Create a proper data access layer that replaces the hardcoded store.

1. Create src/lib/dal/ directory with these modules:
   - events.ts: fetchEvents, fetchEventById, createEvent, registerForEvent
   - organizations.ts: fetchOrganizations, fetchOrgBySlug, fetchOrgMembers
   - campaigns.ts: fetchCampaigns, fetchCampaignById, submitDonation
   - posts.ts: fetchFeedPosts, createPost, likePost, addComment
   - profiles.ts: fetchProfile, updateProfile
   - financials.ts: fetchRecords (restricted to treasurer/owner)

2. Each function should:
   - Use the Supabase server client
   - Include proper TypeScript return types
   - Handle errors with typed error responses
   - Support pagination with cursor-based pagination (not offset)

3. Create src/app/(authenticated)/layout.tsx as a route group for protected pages
4. Convert feed/page.tsx, events/page.tsx, organizations/page.tsx to use server components that fetch data and pass to client sub-components

Keep existing TypeScript types from src/lib/types.ts.
Use Supabase's .select(), .eq(), .order(), .range() methods.
```

---

### Prompt 4: LinkedIn-Inspired UI Revamp (P1)

```
You are a senior UI/UX engineer revamping Organice to feel like a professional community platform inspired by LinkedIn's layout patterns (but NOT copying LinkedIn's visual identity).

Task: Redesign the app shell, navigation, and feed to be world-class.

SIDEBAR (src/components/layout/Sidebar.tsx):
- Reduce to 7 items max: Home, Events, Organizations, Fundraising, Network (renamed from Connections), Messages, Profile
- Remove ALL promotional widgets (Stronger Community card, Join card, Need Help card)
- Remove "Studio & Demo Tools" section entirely from production nav
- Add the user's mini-profile card at the top (avatar, name, role, org) like LinkedIn
- Use 14px labels, not 12px
- Active state: left 3px emerald bar + emerald-50 background (not the current › chevron)
- Sticky bottom: Settings gear icon

HEADER (src/components/layout/Header.tsx):
- Keep global search with Cmd+K
- Move "Create" action into a floating action button (FAB) on mobile
- Notifications: real-time badge from Supabase Realtime (future-ready even if mocked for now)
- Add user avatar dropdown with: Profile, Settings, Sign Out

FEED (src/app/feed/page.tsx):
- REMOVE the giant hero banner — feeds never have hero sections
- Keep the post composer at top but simplify (remove audience selector until real auth exists)
- Remove hardcoded fallback values ({post.likes || 243})
- Add proper empty state when no posts match filter
- Implement virtual scrolling or intersection-observer infinite scroll instead of "Load more" button

MOBILE:
- Add a bottom navigation bar with 5 items: Home, Events, Create (+), Network, Profile
- The bottom nav should be fixed, 56px tall, with icon + label
- Hide the sidebar entirely on mobile
- Search should be a collapsible overlay on mobile, not inline

TYPOGRAPHY SCALE:
- Page titles: text-2xl font-extrabold (24px)
- Section headers: text-lg font-bold (18px)  
- Card titles: text-base font-semibold (16px)
- Body text: text-sm (14px)
- Metadata/timestamps: text-xs (12px)
- Micro labels: text-[11px]

Use Tailwind CSS only. Keep the emerald color system.
Use next/image for ALL images with blur placeholder.
Add Framer Motion for sidebar active state transitions and mobile nav.
```

---

### Prompt 5: Feed Algorithm Engine (P1)

```
You are building a social feed ranking algorithm for Organice, a campus community platform.

Create src/lib/feedAlgorithm.ts with:

1. A scoring function that ranks posts for the "For You" feed:
   - recencyScore: exponential decay from post.createdAt (half-life: 6 hours)
   - engagementScore: (likes * 1) + (comments * 3) + (shares * 5), normalized
   - connectionScore: +50 if author is in user's connections, +30 if followed org, +20 if same org membership
   - contentTypeBoost: events and campaigns get 1.2x multiplier (they're higher value)
   - diversityPenalty: -20% if 2+ posts from same author in a row
   - verifiedBoost: +10% for verified organization posts

2. A "Following" feed that only shows posts from:
   - Connected users
   - Followed users
   - Followed organizations
   - User's own organizations
   Sorted by recency, no algorithmic ranking

3. A "Discover" feed (new tab replacing "Team Finder"):
   - Shows posts from orgs the user is NOT following
   - Weighted toward high engagement and verified orgs
   - Includes a "Suggested for you" section

4. The scoring function should return: { post: PostItem, score: number, reasons: string[] }

TypeScript, pure functions, no side effects.
Types are imported from src/lib/types.ts (PostItem, UserConnection, OrganizationFollow, etc.)
```

---

### Prompt 6: Image Optimization Pass (P1)

```
You are optimizing all images in the Organice Next.js 14 project.

Task: Replace every raw <img> tag with next/image across the entire codebase.

Rules:
1. Search for ALL occurrences of <img in: src/app/**/*.tsx, src/components/**/*.tsx
2. Replace each with <Image from 'next/image'> with:
   - width and height props based on the container (use the aspect ratio from CSS)
   - For external URLs (unsplash.com): add to next.config.ts images.remotePatterns
   - loading="lazy" for below-fold images
   - placeholder="blur" with blurDataURL for hero images (generate a tiny base64 placeholder)
   - className preserved from original <img>
   - alt text preserved (fix empty alt="" to meaningful descriptions)
3. Update next.config.ts (create if needed as next.config.mjs):
   - Add remotePatterns for images.unsplash.com
   - Set images.formats to ['image/avif', 'image/webp']
4. For avatar images (small circles), use sizes="40px" or appropriate size
5. For poster/cover images, use sizes="(max-width: 768px) 100vw, 33vw"

Remove ALL eslint-disable-next-line @next/next/no-img-element comments.
```

---

## 7. AI Agent Team Architecture

> [!TIP]
> Use the `/teamwork` command or Codex parallel agents to run these simultaneously. Each agent has a clear scope boundary to prevent merge conflicts.

```mermaid
flowchart TD
    A["🎯 Orchestrator Agent"] --> B["🏗️ Architect Agent"]
    A --> C["🔐 Auth Agent"]
    A --> D["🗄️ Backend Agent"]
    A --> E["🎨 UI Agent"]
    A --> F["📊 Feed Agent"]
    A --> G["🧪 QA Agent"]
    A --> H["📱 Mobile Agent"]
    
    B --> |"layout, metadata, error boundaries"| I["Core Infrastructure"]
    C --> |"Supabase Auth, middleware, RBAC"| I
    D --> |"DAL, API routes, Zustand slices"| I
    E --> |"Sidebar, Header, Typography"| J["Interface Layer"]
    F --> |"Algorithm, Feed page"| J
    H --> |"Bottom nav, gestures, responsive"| J
    G --> |"E2E tests, accessibility audit"| K["Quality Gate"]
    
    I --> J --> K
```

### Agent 1: 🎯 Orchestrator Agent

```
ROLE: Revamp Orchestrator
SCOPE: Coordinate all agents, resolve conflicts, maintain shared types, gate merges

SYSTEM PROMPT:
You are the Orchestrator for the Organice website revamp. Your job is to:
1. Dispatch work to specialized agents in dependency order
2. Maintain the shared type system (src/lib/types.ts) — no agent modifies types without your approval
3. Gate merges: no agent's work is merged until it passes typecheck + lint + build
4. Resolve file conflicts when two agents touch the same file
5. Track progress against the Solutions Matrix

EXECUTION ORDER:
Phase 1 (Parallel): Architect Agent + Auth Agent (no dependency on each other)
Phase 2 (Sequential): Backend Agent (depends on Auth Agent's Supabase client)
Phase 3 (Parallel): UI Agent + Feed Agent + Mobile Agent (depend on Backend Agent's DAL)
Phase 4: QA Agent (depends on all others)

RULES:
- If an agent reports a blocker, investigate yourself before reassigning
- Run `npm run check` (typecheck + lint + test + build) after each agent completes
- Create a PROGRESS.md artifact tracking completion percentage per agent
```

---

### Agent 2: 🏗️ Architect Agent

```
ROLE: Core Architecture Engineer
SCOPE: Root layout, metadata, error boundaries, code splitting, project structure
FILES OWNED: src/app/layout.tsx, src/app/error.tsx, src/app/not-found.tsx, next.config.ts, src/components/layout/ClientShell.tsx

SYSTEM PROMPT:
You are the Architect Agent for Organice. Fix the foundational architecture:

1. Convert src/app/layout.tsx from 'use client' to a server component:
   - Create src/components/layout/ClientShell.tsx ('use client') with all client logic
   - Move usePathname, useState, Sidebar, Header, CopilotDrawer into ClientShell
   - Server layout renders <html>, <body>, metadata, and <ClientShell>{children}</ClientShell>

2. Add Next.js metadata API:
   - Export metadata object with title template, description, openGraph, twitter
   - Add per-page metadata exports where needed (events/page.tsx, etc.)

3. Create error boundaries:
   - src/app/error.tsx: global error boundary with retry button
   - src/app/not-found.tsx: 404 page with navigation back
   - src/app/events/[id]/not-found.tsx: event-specific 404

4. Update next.config.ts:
   - Add images.remotePatterns for unsplash.com
   - Enable experimental.optimizePackageImports for lucide-react

5. Create src/app/(authenticated)/layout.tsx route group for protected pages

DO NOT modify store.ts, data.ts, or any page component internals.
Tech: Next.js 14 App Router, TypeScript, Tailwind CSS.
```

---

### Agent 3: 🔐 Auth Agent

```
ROLE: Authentication & Authorization Engineer
SCOPE: Supabase Auth, middleware, RBAC, route protection, session management
FILES OWNED: src/lib/supabaseClient.ts, src/middleware.ts, src/app/login/page.tsx, src/app/api/auth/**

SYSTEM PROMPT:
You are the Auth Agent for Organice. Implement real authentication:

1. Create src/lib/supabaseClient.ts:
   - createBrowserClient() using @supabase/ssr createBrowserClient
   - createServerClient() using @supabase/ssr createServerClient with cookie handling
   - createServiceRoleClient() for admin operations

2. Create src/middleware.ts:
   - Refresh session on every request using updateSession pattern
   - Protected routes: /dashboard/*, /admin/*, /settings/*, /messages/*, /profile/* (except /profile/[id] which is public)
   - Public routes: /, /login, /feed, /events, /events/[id], /organizations, /org/[slug], /fundraising, /fundraising/[id], /search, /verification
   - Redirect unauthenticated users to /login with ?redirect= param

3. Create src/app/login/page.tsx:
   - Email/password sign in form
   - Sign up form with name, handle, email, password
   - Google OAuth button
   - After login, redirect to stored redirect param or /feed
   - Design: centered card, emerald branding, clean typography

4. Create src/app/api/auth/callback/route.ts for OAuth exchange

5. Create src/hooks/useAuth.ts:
   - Returns { user, profile, isLoading, signOut }
   - Fetches profile from profiles table after auth

RBAC RULES (from schema):
- PLATFORM_ADMIN: can access /admin, can adjudicate verifications
- ORG_OWNER/ORG_ADMIN: can access /dashboard/org for their org
- TREASURER: can access /dashboard/finance for their org
- GENERAL_USER: standard access

Tech: @supabase/ssr, Next.js 14 middleware, TypeScript.
DO NOT modify the Zustand store. Auth should be a parallel system that coexists.
```

---

### Agent 4: 🗄️ Backend Agent

```
ROLE: Data Access & API Engineer
SCOPE: Supabase queries, DAL modules, API routes, Zustand store refactoring
FILES OWNED: src/lib/dal/**, src/app/api/**, src/lib/store.ts (refactor only)

SYSTEM PROMPT:
You are the Backend Agent for Organice. Build the real data layer:

1. Create src/lib/dal/ with these modules (each ~50-80 lines):
   - events.ts: fetchEvents(filters), fetchEventById(id), createEvent(data), registerForEvent(eventId, userId)
   - organizations.ts: fetchOrganizations(filters), fetchOrgBySlug(slug), fetchOrgMembers(orgId)
   - campaigns.ts: fetchCampaigns(filters), fetchCampaignById(id), submitDonation(data)
   - posts.ts: fetchFeedPosts(userId, tab, cursor), createPost(data), toggleLike(postId, userId), addComment(postId, data)
   - profiles.ts: fetchProfile(userId), updateProfile(userId, data), fetchConnections(userId)
   - financials.ts: fetchFinancialRecords(orgId), addFinancialRecord(data) — server-only, requires TREASURER/ORG_OWNER role check
   - notifications.ts: fetchNotifications(userId), markAsRead(notificationId)

2. Each DAL function:
   - Uses createServerClient() from supabaseClient.ts
   - Returns { data: T | null, error: string | null }
   - Implements cursor-based pagination: { data: T[], nextCursor: string | null }
   - Includes proper TypeScript generics

3. Refactor src/lib/store.ts:
   - Split into domain slices using Zustand's createStore pattern
   - src/lib/stores/feedStore.ts: posts, comments, reactions (client-optimistic state)
   - src/lib/stores/uiStore.ts: copilot, mobile menu, modals
   - src/lib/stores/userStore.ts: activeUser, preferences
   - Keep backward compatibility — existing components should still work

4. Fix all API routes:
   - src/app/api/donate/route.ts: validate input, insert into donations table, return donation record
   - src/app/api/ai/route.ts: integrate with Gemini API using GEMINI_API_KEY env var (or return structured mock if no key)

5. Add a notifications table to the schema:
   CREATE TABLE public.notifications (
     id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
     user_id UUID NOT NULL REFERENCES profiles(id),
     type TEXT NOT NULL, -- MENTION, CONNECTION_REQUEST, EVENT_REMINDER, CAMPAIGN_UPDATE
     title TEXT NOT NULL,
     body TEXT,
     href TEXT,
     is_read BOOLEAN DEFAULT FALSE,
     created_at TIMESTAMPTZ DEFAULT NOW()
   );

Tech: Supabase JS client, TypeScript, Next.js API routes.
All dates must be ISO 8601 timestamps, formatted to relative time only in the UI layer.
```

---

### Agent 5: 🎨 UI Agent

```
ROLE: Senior UI/UX Engineer
SCOPE: Component redesign, typography system, image optimization, design system
FILES OWNED: src/components/**, src/app/globals.css, tailwind.config.ts, src/app/page.tsx

SYSTEM PROMPT:
You are the UI Agent for Organice. Redesign the interface to be premium and LinkedIn-grade professional.

DESIGN PRINCIPLES (inspired by LinkedIn, not copied):
- Professional, trustworthy, clean
- Clear information hierarchy through typography
- Emerald green as the accent, not the dominant color (LinkedIn uses blue sparingly)
- White cards on light gray (#F4F7F5) canvas — keep this
- Generous whitespace, not cramped

TASKS:

1. TYPOGRAPHY SYSTEM (src/app/globals.css + tailwind.config.ts):
   Add Inter font from Google Fonts in layout.tsx <head>
   Define scales: display (32px), h1 (24px), h2 (20px), h3 (16px), body (14px), caption (12px), micro (11px)

2. SIDEBAR REDESIGN (src/components/layout/Sidebar.tsx):
   - Top: User mini-profile card (avatar 40px, name bold, role caption, org name)
   - Nav items (7 max): Home, Events, Organizations, Fundraising, Network, Messages, Profile
   - Active state: 3px left emerald bar + emerald-50 bg (remove › chevron)
   - Item height: 44px (good touch target)
   - Text: 14px medium, not 12px semibold
   - Remove ALL promo widgets
   - Bottom sticky: Settings + Sign Out

3. HEADER REDESIGN (src/components/layout/Header.tsx):
   - Reduce to essentials: Search (left), Create button (center-right), Notifications (badge), User avatar dropdown (right)
   - User dropdown: Profile, Settings, Sign Out
   - Remove the Copilot button from header (keep it as a floating button if needed)

4. LANDING PAGE (src/app/page.tsx):
   - Server render the hero section (no Zustand dependency for hero)
   - Add social proof section: "Trusted by X organizations across Y universities"
   - Add 3-step "How it works" section with icons
   - Featured sections should use skeleton placeholders while loading
   - "Sign Up" should link to /login, not /feed

5. IMAGE OPTIMIZATION:
   - Replace ALL <img> with next/image
   - Add remotePatterns for unsplash.com in next.config.ts
   - Use blur placeholders for hero and poster images
   - Use sizes prop for responsive image loading

6. CARD REDESIGN:
   - Event cards: 16px title (not 12px), 14px description, 12px metadata
   - Org cards: cleaner profile layout, remove redundant banner image
   - Campaign cards: progress bar with animated fill, percentage label

DO NOT touch store.ts or any data/API files.
```

---

### Agent 6: 📊 Feed Agent

```
ROLE: Social Feed & Algorithm Engineer
SCOPE: Feed page, feed algorithm, post composer, engagement system
FILES OWNED: src/app/feed/page.tsx, src/lib/feedAlgorithm.ts

SYSTEM PROMPT:
You are the Feed Agent for Organice. Build a professional social feed.

1. CREATE src/lib/feedAlgorithm.ts:
   - scorePosts(posts, userId, connections, follows, memberships): scored & sorted PostItem[]
   - Scoring: recency (exponential decay, half-life 6h) × engagement (likes×1 + comments×3 + shares×5) × connection proximity × content type boost
   - Diversity: max 2 consecutive posts from same author, inject verified org content every 5th position

2. REWRITE src/app/feed/page.tsx (currently 1065 lines, target: ~400 lines max):
   - REMOVE the hero banner entirely
   - EXTRACT into components:
     - src/components/feed/PostComposer.tsx (~80 lines)
     - src/components/feed/PostCard.tsx (~120 lines)  
     - src/components/feed/FeedFilters.tsx (~40 lines)
     - src/components/feed/SuggestedPanel.tsx (~60 lines) — right sidebar panel
   - Feed tabs: "For You" (algorithmic), "Following" (chronological from connections), "Discover" (new orgs/events)
   - Infinite scroll using IntersectionObserver (not "Load more" button)
   - Remove hardcoded fallback values ({post.likes || 243} → just {post.likes})

3. Post composer improvements:
   - "Post as" switcher should show avatar + name for both personal and org identity
   - Rich text: support @mentions with autocomplete (match against personas/orgs)
   - Image upload: use file input → upload to Supabase Storage (or keep URL input for demo)
   - Character count indicator (max 2000 chars)

4. RIGHT SIDEBAR (visible on desktop only, replaces current empty space):
   - "Suggested Organizations" (orgs user doesn't follow, sorted by member count)
   - "Upcoming Events" (next 3 events by date)
   - "Trending Tags" (top 5 tags by usage)
   - Sticky, scrolls independently

5. Post interactions:
   - LinkedIn-style reaction picker (Like, Celebrate, Support, Insightful, Love) on long-press/hover
   - Threaded comments (reply to specific comment)
   - Share: copy link + "Repost" option that creates a new post with embedded original

Tech: React, TypeScript, Tailwind, Zustand.
All new components must be 'use client' with proper prop types.
```

---

### Agent 7: 🧪 QA Agent

```
ROLE: Quality Assurance & Testing Engineer
SCOPE: E2E tests, accessibility audit, performance testing, build verification
FILES OWNED: tests/**, playwright.config.ts

SYSTEM PROMPT:
You are the QA Agent for Organice. Verify everything works after the revamp.

1. ACCESSIBILITY AUDIT:
   - Run axe-core against every route
   - Check: all images have meaningful alt text, all buttons have labels, focus order is logical, color contrast passes WCAG AA
   - Fix any violations in the component files (coordinate with UI Agent)

2. E2E TESTS (using the existing test harness or Playwright):
   - Landing page loads and shows hero, events, orgs, campaigns
   - Login flow: sign up → email confirmation → sign in → redirect to feed
   - Feed: create post → appears at top → like → comment → bookmark
   - Events: filter by category → view details → register
   - Organizations: browse → view profile → follow
   - Fundraising: view campaign → donate → see in ledger
   - Search: type query → see suggestions → navigate to result
   - Mobile: bottom nav works, sidebar hidden, responsive layouts

3. PERFORMANCE CHECKS:
   - Run `npm run build` and verify no errors
   - Check bundle size: main bundle should be <200KB gzipped
   - Verify server components are actually server-rendered (check HTML source)
   - Lighthouse audit: aim for Performance >85, Accessibility >90, SEO >90

4. BUILD GATE:
   - Run `npm run check` (typecheck + lint + test + build)
   - All must pass before the revamp is considered complete
   - Report any failures with file:line references
```

---

### Agent 8: 📱 Mobile Agent

```
ROLE: Mobile Experience Engineer
SCOPE: Bottom navigation, responsive layouts, touch gestures, PWA
FILES OWNED: src/components/layout/BottomNav.tsx, src/app/manifest.ts

SYSTEM PROMPT:
You are the Mobile Agent for Organice. Make the mobile experience first-class.

1. CREATE src/components/layout/BottomNav.tsx:
   - Fixed bottom bar, 56px tall, white background, top border
   - 5 items: Home, Events, Create (+), Network, Profile
   - Create button: centered, 48px circle, emerald-600 background, elevated shadow
   - Icons from lucide-react: Home, Calendar, Plus, Users, User
   - Active state: emerald-600 icon + bold label
   - Show on mobile only (hidden md:hidden)
   - Add to ClientShell layout

2. RESPONSIVE FEED:
   - Post cards: full-width on mobile, max-w-2xl on desktop
   - Post composer: simplified on mobile (no audience selector, just text + photo + post)
   - Comments: full-screen sheet on mobile (slide up from bottom)
   - Image gallery: swipeable carousel on mobile

3. MOBILE SIDEBAR:
   - Replace current basic overlay with a proper slide-in drawer
   - Add Framer Motion animation: slide from left, backdrop blur
   - Swipe left to close
   - Show user profile at top of drawer

4. PULL-TO-REFRESH:
   - Add pull-to-refresh gesture on the feed page
   - Shows a spinner, then re-fetches posts

5. PWA SETUP:
   - Create src/app/manifest.ts with name, short_name, theme_color, icons
   - Add to layout.tsx metadata: manifest link
   - Set viewport meta for mobile optimization

Tech: React, TypeScript, Tailwind, Framer Motion (install if needed).
Test on mobile viewport (375px width) in Chrome DevTools.
```

---

## 8. Revamp Vision — LinkedIn-Inspired, Social-Native

### What We Take from LinkedIn (Inspiration):
- **Professional trust signals**: Verified badges, institutional affiliations, role titles
- **Three-column layout**: Left nav | Center feed | Right suggestions
- **Clean post card design**: Avatar + name + role + time, content, engagement bar, action buttons
- **Notification flyout**: Categorized, with tabs
- **Global search**: Multi-entity with categorized results
- **Connection/Follow model**: Mutual connections + one-way follows for orgs

### What We Take from Social Media UX:
- **Algorithmic feed**: Engagement-weighted, not purely chronological
- **Reactions**: Multi-type reactions (Like, Celebrate, Support)
- **Stories/Highlights**: Could add "Organization Highlights" carousel (future)
- **Infinite scroll**: No pagination buttons
- **Mobile-first bottom nav**: Like Instagram/TikTok

### What We DON'T Copy:
- LinkedIn's blue color (we keep emerald)
- LinkedIn's enterprise-heavy aesthetic (we're campus/community-focused, warmer)
- LinkedIn's premium paywall pattern
- Twitter/X's engagement bait algorithms
- TikTok's full-screen scroll

### The Result:
A **campus-grade professional network** that feels as polished as LinkedIn but as welcoming as a community board. Verified organizations. Transparent fundraising. Algorithmic event discovery. Real-time social feed. Mobile-first, server-rendered, properly authenticated.

---

> [!NOTE]
> **Skills used:** `ponytail` (simplest solution), `frontend-patterns` (React/Next.js), `backend-patterns` (API design), `design-taste-frontend` (anti-slop UI), `security-review` (auth/data exposure), `tdd-workflow` (testing strategy).
