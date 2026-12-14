# Handoff Report — Route/Demo Isolation, Domain Types & Database Schema

**Agent:** explorer_m1_3 (teamwork_preview_explorer)  
**Recipient:** Orchestrator (01558a41-1c8e-4c94-a130-10258d0fa734) & Milestone 1 Builder Agents  
**Date:** 2026-10-23T14:40:00Z  
**Target:** `c:\Users\LENOVO\Downloads\Organice`  
**Handoff Type:** Hard (Investigation & Strategy Complete)

---

## 1. Observation

1. **Global Persona Switcher Leakage:**
   In `src/app/layout.tsx` (lines 34-35):
   ```tsx
   {/* Sticky Global Persona Switcher & RBAC Bar */}
   <PersonaSwitcher />
   ```
   Directly observed that `<PersonaSwitcher />` is rendered unconditionally in `RootLayout`, leaking dev/demo RBAC controls onto every public production page (`/`, `/feed`, `/events`, `/organizations`, `/profile`, `/verification`).

2. **Sidebar Navigation Leakage:**
   In `src/components/layout/Sidebar.tsx` (lines 92-96):
   ```tsx
   {
     name: 'Insta Launch Preview',
     href: '/launch',
     icon: Sparkles,
   },
   ```
   Observed that `/launch` is co-located in `secondaryNav` ("Explore & Community") alongside standard public items like Events, Messages, and Notifications without clear demarcation as a demo tool.

3. **Domain Types Gaps in `src/lib/types.ts`:**
   Inspected `src/lib/types.ts` (236 lines):
   - Missing `EventJournal` model and sub-interfaces (`JournalMetric`, `JournalMilestone`, `JournalSponsor`, `JournalAiRecap`, `JournalStatus`).
   - Missing `PromoterInvitation` model and `PromoterType` union (`EVENT_PROMOTER`, `MEDIA_PARTNER`, `COMMUNITY_PARTNER`, `SPONSOR`, `VENUE_PARTNER`, `ACADEMIC_PARTNER`).
   - Missing `CategoryDefinition` (7 domains), `SubcategoryDefinition`, and `TagDefinition`.
   - `Persona` (lines 11-23) lacks `coverPhoto`, `academicYear`, `skills`, `socialLinks`, `eventPreferences`, `isInstitutionVerified`, and `fieldVisibility`.
   - `PostItem` (lines 198-223) lacks `authorType` (`PERSONAL` | `ORGANIZATION`), `reactions` map/array, and `parentId` on comments for nested replies.
   - `EventItem` (lines 68-90) lacks `journalId` and `promoterInvitations`.

4. **Database Schema Gaps in `supabase/migrations/20261023_000001_initial_schema.sql`:**
   Inspected `supabase/migrations/20261023_000001_initial_schema.sql` (200 lines) and `src/supabase/schema.sql` (200 lines):
   - Neither file contains tables for `posts`, `post_comments`, `post_reactions`, `post_bookmarks`, `event_journals`, `promoter_invitations`, `category_definitions`, `subcategory_definitions`, `tag_definitions`, or `entity_tags`.
   - `profiles` table is missing `cover_photo_url`, `academic_year`, `skills`, `social_links`, `event_preferences`, `is_institution_verified`, and `field_visibility`.
   - `events` table is missing `journal_id`.

5. **Existing Quality Gates Baseline:**
   - Ran `npm run test`: All 8 existing unit tests pass across 3 test suites (`tests/unit/*.test.mjs`).
   - Ran `npm run typecheck`: Exited 0 with 0 errors.

---

## 2. Logic Chain

1. **Isolation Reasoning (Observation 1 & 2 → Architecture):**
   - Requirement R1 mandates isolating `/launch` and persona demo controls from core production routes (`/feed`, `/events`, `/organizations`, `/profile`, `/verification`).
   - In Next.js 14 App Router, `usePathname()` and `useSearchParams()` can detect whether the current route is a demo route (`/launch`, `/preview`) or explicitly invoked via `?demo=true`.
   - Next.js requires any client component reading `useSearchParams()` inside a root layout to be wrapped in a `<Suspense fallback={null}>` boundary to prevent static de-opt warnings during `next build`.
   - Therefore, scoping `<PersonaSwitcher />` internally to render `null` unless `isDemoRoute || isDemoQuery` and wrapping it in `<Suspense fallback={null}>` in `src/app/layout.tsx` guarantees that production routes render cleanly without dev bar leakage.
   - In `Sidebar.tsx`, extracting `/launch` from `secondaryNav` into a distinct, badged "Studio & Demo" section clarifies its nature as a preview tool while keeping it accessible.

2. **Domain Model Integrity Reasoning (Observation 3 → Blueprint):**
   - Downstream milestones (M2 search/tags, M3 social feed, M4 journals/promoters, M5 profile customization) all rely on unified types in `src/lib/types.ts`.
   - To preserve backward compatibility, new properties on `Persona`, `PostItem`, and `EventItem` must be optional or provide reasonable defaults.
   - Explicit union types for `PromoterType`, `CategoryDomain` (the 7 domains), and `ReactionType` ensure complete compile-time type safety for builder agents.

3. **Database Migration Reasoning (Observation 4 → SQL DDL):**
   - The initial migration `20261023_000001_initial_schema.sql` established the core tables (`profiles`, `organizations`, `events`, `fundraising_campaigns`, `donations`, `financial_records`).
   - Creating `supabase/migrations/20261023_000002_platform_upgrade_schema.sql` with `ALTER TABLE` statements for `profiles` and `events`, plus `CREATE TABLE` and `CREATE POLICY` statements for the missing social and trust features, maintains sequential, idempotent database versioning.
   - Enabling RLS on every new table with strict access control (public read for published posts/journals/confirmed promoters; author/leader write permissions) protects data integrity under Supabase.

---

## 3. Caveats

1. **Client-side Persona Switching vs Demo Mode:**
   - When users are on `/launch`, switching personas mutates `activePersona` in the Zustand store. If the user then navigates to `/feed`, the active persona remains active, but the switcher bar hides itself (unless `?demo=true` is appended). This is the intended behavior per R1.
2. **Supabase In-Memory vs Remote Execution:**
   - The SQL migration `20261023_000002_platform_upgrade_schema.sql` is designed to be executed via Supabase CLI (`supabase db push` / `supabase migration up`) or directly in the Supabase SQL editor. When running without Supabase cloud credentials, the dual-mode Zustand store handles persistence locally.

---

## 4. Conclusion

The strategy and concrete specifications for Milestone 1 are complete and ready for immediate builder execution:
1. **Route & Demo Isolation:** Decouple `<PersonaSwitcher />` in `src/app/layout.tsx` (wrapped in `<Suspense fallback={null}>`) and isolate `/launch` with a `Demo` / `Preview` badge in `src/components/layout/Sidebar.tsx`.
2. **Domain Models:** Full TypeScript blueprints provided in `strategy_report.md` for `EventJournal`, `PromoterInvitation`, `CategoryDefinition`, `TagDefinition`, extended `Persona`, and extended `PostItem`.
3. **Database Schema:** Full DDL SQL provided for `supabase/migrations/20261023_000002_platform_upgrade_schema.sql` including all tables, columns, RLS policies, and seed categories.

---

## 5. Verification Method

To verify the builder implementation:
1. **Persona Switcher Isolation:**
   - Run dev server (`npm run dev`) or inspect rendered components.
   - Navigate to `http://localhost:3000/feed`: `<PersonaSwitcher />` must NOT render.
   - Navigate to `http://localhost:3000/feed?demo=true`: `<PersonaSwitcher />` MUST render.
   - Navigate to `http://localhost:3000/launch`: `<PersonaSwitcher />` MUST render.
2. **Sidebar Badging:**
   - In `Sidebar.tsx`, confirm `Insta Launch Studio` is segregated in its own section with `Demo` badge.
3. **Type & Schema Verification:**
   - Run `npm run typecheck` to verify `src/lib/types.ts` passes with 0 errors.
   - Run `npm run lint` to verify zero ESLint errors or warnings.
   - Run `npm run test` to verify existing and new unit tests pass.
   - Run `npm run build` to confirm production compilation succeeds with all routes valid.
