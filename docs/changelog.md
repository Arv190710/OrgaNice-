# Organice — Version Control Changelog & Audit Ledger

All meaningful changes to Organice are documented in this audit ledger, recording commit SHAs, timestamps, features affected, behaviors before and after, and recovery instructions.

## Unreleased — 10 November 2026

- Added scoped event editing/cancellation under the existing management route. Revision conflicts preserve downloadable drafts; capacity/fee/schedule guards protect current participants. Confirmed cancellation publishes a bounded reason to the existing audience, cancels only active registrations, preserves history/reviews/journals and closes registration/attendance. Calendar snapshots retain UID with updated sequence/cancelled status. Forward-only migration 000014 keeps raw manager updates/deletion denied. Participant notifications/refunds and hosted rollout remain separate.

- Connected profile event participation to the existing Event history visibility choice. The server applies profile privacy and independent event access before returning records; inactive records remain owner-only. Roles/statuses, status filters, dated/undated keyset pages and Settings links use real data. Departed members retain personal private-event placeholders without private metadata. Unlisted, pending-connection and Auth-revoked readers do not bypass the setting.
- Added forward-only migration 000013 and an optional concurrent index prebuild for busy existing databases, without rewriting participation records. Legacy missing/non-finite dates remain safe and undated pages do not invent epoch dates or skip records. Added actual-SQL/model and four browser workflows covering persistence/privacy, consent, revoked sessions, paging and five-width layouts. Hosted index/concurrency acceptance remains open.
- Isolated browser harnesses now disable persistent Turbopack development caches after the previously recorded stale-task panic. Normal developer settings stay unchanged; application and fixture modes remain separated. Current complete-suite results are recorded in the delivery report.

- Applied the user's clarified Home behavior: the public top-five hype preview starts automatically, shows each item for four seconds and slides full-width into the next, including last-to-first. Removed numbered 1–5 picker controls. Pause/Play, arrows and keyboard access remain; focus/hover, reduced motion, offscreen and background-tab handling prevent unwanted rotation. Outgoing content is inert and hidden from assistive technology.
- Connected live network discovery, URL filters/keyset pages, private person/organization follows and profile actions. Recipient-only request acceptance/decline, cancellation, disconnect and declined-request dismissal use exact relationship references to reject stale actions. Unlisted request senders share declared identity only; approval/disconnect immediately updates shared-field access. Hidden followed targets remain removable without revealing stale profile/organization content.
- Added forward-only migration 000012, private raw relationship/follow policies, direct-insert visibility guards and typed account-derived projections/transactions. Preserved the original demo connections screen separately. Fixed long-card minimum-width overflow and disabled actions during conflict-refresh transitions. Hosted acceptance, live personalized feed/message delivery and profile activity/history remain pending. Current test evidence is in the delivery report.

## Earlier revamp work — 9 November 2026

- Connected live organization discovery with URL filters/custom category facets, safe SSR profiles/metadata, organization-scoped events and actual workspace selection. Owners/admins can edit organization/recruitment details with revision conflicts and downloadable drafts. Existing demo organization screens remain separate and retain their behavior.
- Added regular membership requests/withdrawals, confirmed approval/decline/removal, owner-only scoped role assignment, ownership handoff and private paginated history. Undiscoverable applicants use opaque references; raw public rosters/contact details stay private. Former creators lose private access after leaving, and reapplication grants only pending regular membership. Protected platform roles and last-owner guards remain intact.
- Added forward-only migration 000011 and synchronized all eleven migrations. Actual-SQL checks cover raw-write denial, privacy, exact bigint history cursors and independent paging. Browser coverage exercises two accounts, stale drafts/decisions, denied/revoked sessions and five-width organization layouts. Hosted migration/locking/concurrency acceptance and organization following/updates remain pending; current check totals are in the delivery report.

- Connected live profile/customization/privacy settings and server-rendered profile readers. Edits refresh account/header identity, persist all seven visibility choices and use revision conflict checks with unsaved-draft downloads. Display headlines cannot grant roles; public HTML/metadata are built from a privacy-filtered single-profile SQL projection. Unlisted/missing profiles return actual 404s, and Auth-rejected sessions cannot reuse a still-valid database token to read owner fields.
- Added forward-only migration 000010 for profile headline, notification preference, revision ownership, bounded validation and owner-only save/public read functions. Synchronized all ten migrations. Preserved demo profile/settings/onboarding behavior in separate components. Public-URL appearance is supported; direct cloud media upload, notification delivery and live profile activity/connection controls remain pending.

- Refined the Home hype preview with a deterministic public top five, finite recorded counts, accurate registration labels, stable selected items, factual score explanations, keyboard controls and optional playback that respects focus/hover/reduced motion. Post and event openings record at most one local view per persona/tab session. Removed repeated view boosting and invented zero-count fallbacks.
- Kept the existing sidebar/header/two-column feed and anchored the desktop rail while the center stream scrolls. Mobile retains document scrolling. Tag search now joins public event/post topics to organizations and published journals, excludes hidden fields from suggestions and shares followed topics with Settings/Profile/feed preferences.
- Connected customization propagation to identified posts/comments/reviews, normalized social handles/full URLs, made cover presets reachable, and made newly published posts visible even when personalized ranking would place them beyond the first page. Event attachments, explicit tags, threaded replies and copied share links persist in the demo. These community features remain explicitly browser-local until live repositories are connected.
- Added focused interaction/privacy/ranking tests and isolated demo browser builds in `.next-browser-tests` so a user's existing dev server can keep running. The combined plan now retains the full original live-service and acceptance scope instead of treating local demo phases as complete. Exact current checks are in `docs/revamp-delivery.md`.

- Connected scoped attendance completion with manager/time attribution and participant references, completed-participant reviews, private journal drafts, rich sections, preview/download, publication/unpublication/archive and revision conflict handling. Journal readers preserve layout, SSR metadata and privacy; media stays public-URL based while private cloud upload remains unconnected.
- Public repositories now validate the current Auth session before retaining database permissions, falling back to a cookie-free anonymous client when rejected. Added a local test where Auth revokes a session while its database token remains usable. Hosted acceptance remains pending.
- Added migration 000009 for attendance/review/journal lifecycle and synchronized all nine migrations. Browser checks cover stale edits, selected journal IDs, long text/contributor links, mobile editors and scoped axe results. Demo/live Playwright artifacts use sibling folders to avoid trace cleanup collisions; type/build checks run before live server startup in this shared workspace.
- Connected live server-rendered event discovery, URL filters and cursor pagination, scoped event publication, registration/withdrawal and calendar downloads. Added factual metadata, real private/missing-event 404s, explicit organization visibility controls and a preserved-layout live shell. Private events/journals remain membership-scoped; public counts do not disclose attendee identities.
- Added event discovery/validation indexes and SQL functions in migration 000008; synchronized all eight migrations into the bootstrap snapshot. The local fixture browser flow publishes privately, denies outsiders, explicitly publishes the organization, downloads a calendar entry and registers/withdraws from a separate account. Hosted acceptance remains pending.
- Corrected demo event category labels, deadlines and offered-role checks. Withdrawal persists without duplicate records; reviews require completed participation and valid scores. Native participation dialogs restore focus, and the sample pass now produces a real labelled download instead of a fabricated save confirmation.
- Upgraded the runtime to supported Next.js 16.4.5/React 19.3.1 with Turbopack, asynchronous request APIs, `src/proxy.ts`, current route generation and ESLint flat configuration. Preserved the existing page/sidebar/header composition.
- Connected live organization creation and server-filtered account memberships. New organizations remain private/unverified, platform roles stay unchanged, duplicate addresses produce useful feedback and two fixture accounts cannot see one another's private organizations.
- Replaced effect-based editor resets with identity/query boundaries, added a shared hydration clock, protected message drafts during store loading, and expanded URL/journal/settings browser coverage. Account tests still use an isolated protocol fixture; hosted acceptance is pending.
- Added unreadable-demo recovery with a raw backup download and explicit restart that preserves the original before resetting. Failed backups and unsupported snapshot versions retain the saved copy; live mode cannot use demo recovery. Verification has expanded beyond the original recovery slice; the delivery report records the current scope and results.

- Added explicit demo/live mode, Supabase SSR clients, validated email sign-in/registration, PKCE callback, session logout and an owner-only account page. Removed pretend passwords/Google login from the demo. Unfinished live workspaces cannot rehydrate demo accounts.
- Added identity/role/privacy RLS hardening and atomic organization, event registration, partner response and audited verification transitions. Typed API routes enforce authenticated sessions, same origin, strict input and bounded JSON bodies. Existing community forms remain local until their repositories are connected.
- Added auth configuration tests, all-role database access tests and an isolated account browser protocol fixture. Updated Node/CI to 22 for the Supabase SDK. Hosted acceptance remains a production gate.

- Combined the two supplied revamp documents into `docs/revamp-plan.md`, preserving existing layout, brand and route decisions. Work remains uncommitted on `feature/ux-overhaul-2026`.
- Added recipient-approved connection requests, independently reactive follows, privacy-aware discovery and participant-keyed messages; retained unattributed legacy messages in a recovery archive.
- Added pure feed ranking with reasons, chronological Following, audience enforcement, file attachments and real event data in the existing feed composition.
- Replaced fabricated notifications with local state-derived activity and persistent per-person read markers.
- Added a server root layout, native keyboard-operable dialogs, hydration sequencing, profile redirect protection, shared image fallbacks, scoped route loading and root error/not-found handling.
- Scoped finance to the authorized organization, removed fake receipts and gateway confirmations, made manual review idempotent with audit metadata, and neutralized CSV formulas. The guide and API responses now identify unconnected AI/payment services honestly.
- Added connection consent/user-follow migration and synchronized the bootstrap schema from ordered migrations. No hosted database was modified.
- Added real module/store tests, embedded PostgreSQL RLS tests, Playwright flows, five-width screenshots and an inbox axe check. CI now installs from the pnpm lockfile and includes browser tests; remote CI results are not claimed.
- Preserved prior uncommitted work. No commit, push or deployment was performed. Review the working diff and the combined plan before selecting changes for a commit.

---

## [1.1.0] — 2026-10-23

### Commit SHA: `eb734e17ed13f5e6f782ce6acb652129df084b5e`
- **Date & Time**: 2026-10-23T20:30:00+07:00
- **Feature Affected**: GitHub Automation, Clean Architecture, CI Workflows & Quality Gates
- **Files Added / Modified**:
  - Added `.github/workflows/ci.yml`, `.github/workflows/preview.yml`, `.github/workflows/release.yml`
  - Added `.github/PULL_REQUEST_TEMPLATE.md`, `.github/ISSUE_TEMPLATE/*`
  - Added `supabase/migrations/20261023_000001_initial_schema.sql`, `supabase/seed/seed.sql`, `supabase/tests/schema.test.sql`
  - Added `public/images/*`, `public/icons/*`
  - Added `src/components/ui/` (Button, Badge, Card, Input)
  - Added `src/features/` (events, fundraising, finance, verification, authentication)
  - Added `tests/unit/` (rbac.test.mjs, financial-ledger.test.mjs, verification.test.mjs)
  - Added `scripts/impact-analyzer.mjs`, `scripts/rollback.mjs`
  - Added `docs/architecture.md`, `docs/feature-map.md`, `docs/database-schema.md`, `docs/development-workflow.md`, `docs/rollback-guide.md`, `docs/changelog.md`
  - Configured ESLint with `.eslintrc.json`, added `typecheck`, `test`, `check`, `impact`, `rollback` scripts to `package.json`
- **Reason for Change**: Implement professional GitHub version control, automated CI gates, feature-based modular codebase architecture, and targeted rollback workflows.
- **Previous Behavior**: Project was an uncommitted local workspace without automated CI, migration tracking, or isolated feature services.
- **New Behavior**: Complete end-to-end version control workflow with automated typechecking, linting, testing, and production builds passing with 0 errors.
- **Tests Performed & Results**:
  - `npm run typecheck`: 0 errors
  - `npm run lint`: 0 warnings/errors
  - `npm run test`: 8/8 unit tests passed (RBAC, financial tracking, verification)
  - `npm run build`: Production Next.js build compiled successfully (20 static/dynamic routes)
- **Dependencies Affected**: None. Fully backward-compatible; existing pages, mock data, and routing preserved.
- **Instructions for Restoring Previous Behavior**:
  - Revert via git: `git revert <sha>` or restore individual files via `node scripts/rollback.mjs --restore-file <path>`.
