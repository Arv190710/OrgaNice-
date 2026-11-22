# Organice — Feature Map & Dependency Matrix

This document provides a comprehensive mapping of every core feature in Organice, identifying entry points, underlying services, state stores, dependent components, and relevant test suites.

Before modifying any file, consult this map and run `npm run impact <component-name>` to evaluate potential side effects.

## Current revamp status — 10 November 2026

Social community workspaces currently use browser-local demo data. Live accounts, profile/customization/privacy, connections/private follows, organization discovery/editing/memberships and event/journal flows are connected through authorized repositories/endpoints; see [authentication.md](authentication.md). Database tables alone do not prove connected UI features. Remaining domain repositories/forms, hosted acceptance, private storage and realtime remain pending in [revamp-plan.md](revamp-plan.md).

| Implemented local flow | Primary source | Runtime verification |
| --- | --- | --- |
| Supabase account/session boundary and validated transition endpoints | `src/lib/auth`, `src/lib/server`, `/auth`, `/account`, relevant `/api` routes | `auth-runtime.test.mjs`, identity/transition PostgreSQL tests, `tests/auth-browser` local provider fixture |
| Live organization creation and own memberships | `OrganizationSetup`, `src/lib/server/organizations.ts`, `/account`, `/api/organizations` | SQL atomic-ownership test and two-account browser protocol test |
| Live organization discovery, editing, recruitment and audited membership management | Organization directory/detail/manager/workspace routes, `OrganizationEditor`, `OrganizationMembership`, `OrganizationRoster`, organization models/repository/APIs, migration 000011 | `organization-runtime.test.mjs`, 52 organization-workspace SQL cases, seven live organization browser flows |
| Live profile/customization/privacy and safe public reader | `LiveProfileSettings`, `src/lib/profiles.ts`, `src/lib/server/profiles.ts`, `/api/profile`, settings/profile/onboarding routes, migration 000010 | `profile-runtime.test.mjs`, `profile-settings-rls-runtime.test.mjs`, `tests/auth-browser/profiles.spec.ts` |
| Live privacy-filtered profile event participation | `ProfileParticipation`, profile page/repository, `profile-activity.ts`, migration 000013 and optional online index prebuild | Profile-activity model tests, actual-SQL privacy/pagination/legacy-date cases and four new live browser flows |
| Connection requests, recipient consent, directional follows | `src/lib/relationships.ts`, store, `/connections`, `ConnectionButton` | `relationships-runtime.test.mjs`, `connection-rls-runtime.test.mjs`, browser request/accept flow |
| Live network discovery, recipient-approved connections and private follows | Network server page/repository/models, `LiveConnectionActions`, `LiveFollowButton`, connection/follow APIs, migration 000012; isolated `DemoConnections` | Network model/actual-SQL tests and six independent-account browser flows, including conflict recovery and five-width layouts |
| Feed ranking, chronological Following and audiences | `src/lib/ranking/rankFeed.ts`, `/feed` | `feed-ranking-runtime.test.mjs`, browser privacy/reload flow |
| Participant-isolated messages and unread counts | store, `/messages`, `src/lib/notifications.ts` | Store runtime tests and browser persona switching |
| Shared notification read state | `NotificationPanel`, `/notifications`, Header | Runtime read-state and browser refresh tests |
| Scoped finance, manual review, safe CSV and actual attachments | `/dashboard/finance`, `src/lib/donations.ts`, `src/lib/csv.ts` | Store finance tests and browser expense/export flow |
| Server root, native dialogs, hydration and media fallback | `AppShell`, `MobileNavigation`, `Dialog`, `MediaImage` | Browser error capture, keyboard tests, image-failure test and five-width screenshots |
| Live event discovery, publishing and participation | `/events`, `/events/new`, `/events/[id]`, `src/lib/server/events.ts`, event API routes | Event discovery/transition SQL tests, calendar runtime tests and live browser suite in dev/production |
| Organization public visibility | `/account`, `OrganizationSetup`, organization PATCH API and SQL RPC | Allowed/denied SQL tests and private-to-public browser workflow |
| Truthful demo participation and reviews | `DemoEventDetail`, demo participation helper, store | Deadline/role/capacity/completion runtime tests, actual download and dialog/reload browser flows |
| Live attendance and participant reviews | `/events/[id]/manage`, event detail, attendance/review APIs | Scoped-role/timing/idempotency SQL tests and multi-account browser confirmation/review flow |
| Live journal lifecycle | `/events/[id]/journal`, `/journals/[id]`, journal editor/article and save API | Draft/publication/archive/privacy/revision SQL tests, actual preview/download/media browser flow, long-content layouts and axe |

Card processing and AI generation endpoints deliberately return unavailable until real integrations exist. The local guide is a labelled template engine, not an AI auditor.

---

## 1. Feature Directory & Dependency Table

| Feature Domain | Route / Entry Point | Primary Components | Services & Store | Database Tables | Automated Tests |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Authentication & RBAC** | `/login`, `/register`, `/account`, `/auth/callback` | `AuthenticationForm`, `AccountControls`, middleware | `src/lib/auth`; demo personas remain isolated | `profiles`, `org_memberships` | Auth runtime, identity RLS and local-provider browser suite |
| **Organization Profiles & Memberships** | `/organizations`, `/org/[slug]`, `/org/[slug]/manage`, `/dashboard/org` | Server entry points, organization editor/roster/membership controls; isolated demo components | Typed organization repository and authorized APIs | `organizations`, `org_memberships`, `membership_audit` | Organization model/SQL tests and seven live browser flows |
| **Institutional Verification** | `/verification`, `/admin` | `src/app/verification/page.tsx` | `src/features/verification` | `verification_applications` | `tests/unit/verification.test.mjs` |
| **Events & Registrations** | `/events`, `/events/new`, `/events/[id]` | Live and demo event components | Typed server repository, authorized APIs; isolated demo store | `events`, `event_registrations`, `event_reviews` | Discovery/transition SQL, calendar/demo runtime and live/demo browser flows |
| **Fundraising & Donations** | `/fundraising/[id]` | `QrisDisplay.tsx` | `src/features/fundraising` | `fundraising_campaigns`, `donations` | `tests/unit/financial-ledger.test.mjs` |
| **Financial Ledger & Audit** | `/dashboard/finance` | `src/app/dashboard/finance/page.tsx` | `src/features/finance` | `financial_records`, `donations` | `tests/unit/financial-ledger.test.mjs` |
| **Community Feed & Posts** | `/feed` | `src/app/feed/page.tsx` | `useStore`, `src/lib/data.ts` | `posts` | `tests/unit/rbac.test.mjs` |
| **Direct Messaging** | `/messages` | `src/app/messages/page.tsx` | `useStore` | `messages` | `npm run check` |
| **AI Copilot Assistant** | Global Drawer | `CopilotDrawer.tsx`, `/api/ai` | `src/app/api/ai/route.ts` | — | `npm run check` |

---

## 2. Core Shared Component Dependencies

Modifying shared layout or UI components has a high blast radius. Always check the affected features:

### `Sidebar.tsx`
- **Location**: `src/components/layout/Sidebar.tsx`
- **Dependent Routes**:
  - Global layout (`src/app/layout.tsx`)
  - Event details (`src/app/events/[id]/page.tsx`)
  - Campaign details (`src/app/fundraising/[id]/page.tsx`)
- **Key Personas Affected**: All 8 roles.
- **Verification Command**: `npm run impact Sidebar && npm run check`

### `PersonaSwitcher.tsx`
- **Location**: `src/components/layout/PersonaSwitcher.tsx`
- **Dependent Routes**: Header and global authentication context.
- **Key Personas Affected**: Switches between Platform Admin, Org Owner, Treasurer, etc.

### `store.ts` (Zustand Global State)
- **Location**: `src/lib/store.ts`
- **Dependent Modules**: All pages consuming `useStore()`.
- **Pre-flight Checks**: Verify type compliance with `npm run typecheck`.

---

## 3. Impact Assessment Protocol

Connected discovery changes: `HypeSlidingDashboard` and the pure hype ranker drive the landing/Home preview; `demo-engagement.ts` records actual local openings. `/feed` keeps its desktop rail anchored and its center stream scrollable. Public topic joins in `search.ts`/`tags.ts` connect events, posts, organizations and published journals; topic follows update the same persona preferences consumed by Settings/Profile/ranking. `profile-links.ts` normalizes old handles and current URLs. Cover customization, post event/tag attachments, replies and share links have direct browser coverage. These are demo features; the live boundary is documented in `authentication.md`.

Before applying any code changes:
1. **Analyze Reference**: Run `node scripts/impact-analyzer.mjs <target>` to list all dependent files.
2. **Review Interfaces**: Ensure TypeScript interfaces in `src/lib/types.ts` remain backward compatible.
3. **Run Quality Gate**: Ensure `npm run check` passes before committing.


Live event changes: EventDetailsEditor and PATCH /api/events/[id] save scoped details with revision conflicts and draft download. A confirmed public reason cancels active registrations without deleting history. Event directory/detail and calendar snapshots disclose cancellation. Migration 000014 and actual-SQL/browser cases cover these paths; participant notifications, refunds and hosted acceptance remain open.
