# Organice architecture and current implementation

Updated 10 November 2026. The complete target is in [revamp-plan.md](revamp-plan.md); this document describes the current code, including its limits.

## Runtime and layout

The runtime uses Next.js 16.4.5 App Router, React 19.3.1, TypeScript, Tailwind CSS 3, Lucide and Zustand. The desktop sidebar, header and page columns are preserved. `src/app/layout.tsx` is a Server Component exporting shared metadata. `src/components/layout/AppShell.tsx` owns route-dependent client behavior, the skip link, demo disclosure, mobile navigation and guide drawer.

Turbopack is used for development and production builds. Session refresh lives in `src/proxy.ts`; cookie access and route parameters use Next.js's asynchronous request APIs. ESLint runs through its CLI/flat configuration, and type checking first generates current route types. `agentRules: false` prevents the dev server from generating repository instructions.

The desktop demo feed scrolls its center stream independently while side panels remain anchored; other routes and mobile use document scrolling. Mobile navigation, the local guide and demo participation dialogs use native modal dialogs with focus containment, Escape and focus restoration. Live event, journal and profile pages use server-rendered authorized projections and metadata. Supabase SSR clients validate sessions and query the owner's typed profile. The root passes only a small viewer projection to `LiveShell`, preserving the sidebar/header/drawer without importing demo identity into live authority. See [authentication.md](authentication.md).

Loading boundaries are scoped to account, feed and messages. Event detail existence is resolved before streaming so missing/private events return HTTP 404. A global loading boundary would commit a streamed 200 response before `notFound()`; see the [Next.js loading/status guidance](https://nextjs.org/docs/app/api-reference/file-conventions/loading#status-codes).

## Local state and identity

`src/lib/store.ts` persists the demo to `organice-storage-v1`. Rehydration is explicitly started after mount by AppShell. Rendering derives relationships from subscribed snapshot arrays rather than methods that read a different live snapshot during hydration. `/profile` waits for hydration before resolving the active persona.

The store holds sample profiles, organizations, events, campaigns, finance, verification, posts, journals, memberships and participation. It also persists mutual connection requests, directional follows, participant-keyed direct messages, notification read IDs and message read timestamps. These are local demonstration capabilities, not a secure multi-user database. Persona selection is not authentication.

`src/lib/relationships.ts` supplies pure visibility and relationship helpers. New connections begin pending and require the recipient to accept. Following is independent. Direct threads use an unordered participant key, with sender/recipient IDs on each message. Legacy messages without identities are retained in a recovery archive rather than assigned to an arbitrary persona.

Feed, settings and conversation editors wait for persisted identity before accepting edits. Persona-specific views reset by identity; URL-driven discovery resets from the current query. The shared clock starts from one serialized server timestamp and then updates from browser timer events, so ranking and upcoming-event renders do not independently call the clock.

Unreadable demo storage is preserved behind a recovery view. Download leaves the saved copy unchanged; an explicit restart stores a recovery copy before removing the active snapshot. A failed backup cannot discard the original. Recovery helpers refuse to run in live mode.

## Discovery and social flows

- `src/lib/ranking/rankFeed.ts`: pure For You ranker with reasons, score terms, visibility checks and diversity rules. Following uses explicit follows in chronological order. See [ranking.md](ranking.md) for measured inputs and pending live work.
- `src/lib/search.ts`: local multi-entity search and facets. Public discovery excludes restricted posts and unpublished journals; hidden institution/skill fields are not indexed.
- `src/lib/server/events.ts`: bounded live discovery through `visible_events()` with date/UUID cursors, database text/category/fee/format/date filters and full detail lookup. The projection returns counts and only the viewer's own participation. Raw event rows/internal links are scoped to managers.
- `/events/new` and `/api/events`: active scoped owners/admins/event managers publish validated events through the session client and RLS. The registration UI uses atomic registration/withdrawal functions. Fees remain informational while payments are unconnected.
- `/api/events/[id]/calendar` and `src/lib/event-calendar.ts`: authorized downloads with escaped text, UTF-8 folding and Jakarta-time conversion. Date-only legacy entries do not receive invented times or durations.
- `/events/[id]/manage`: bounded manager-only attendance, privacy-filtered names and attributed completion after event start. Detail reviews require completed participation; public aggregates/feedback omit attendee IDs.
- `src/lib/server/journals.ts` and journal components: authorized SSR metadata/reader, manager draft/editor/preview, public media URLs, reported metrics, milestones, acknowledgements and lessons. Revision-checked saves preserve unsaved edits on conflict. Publication/archiving use the atomic SQL function; recap assistance is a local template.
- `src/lib/tags.ts`: taxonomy, normalized tags and public topic aggregation.
- `src/lib/notifications.ts`: notifications and activity derived from real local requests/messages/participation/posts, with shared read state in the header and notification page.
- `src/components/ui/MediaImage.tsx`: existing image boxes and descriptions with local fallbacks when remote media fails.
- `src/components/ui/FileUpload.tsx`: local image/document loading and image downscaling. This is browser-local upload, not private cloud storage.

## Financial integrity and service boundaries

The local finance workspace filters records and donations to an authorized organization. Manual contribution creation stays pending, review is one-way and idempotent, and reviewer metadata is retained. New expenses have no fabricated receipt and remain pending. CSV cells neutralize formula prefixes. These client rules demonstrate intended behavior; live server authorization is still required.

No payment gateway or AI auditor is wired. Valid requests to `/api/donate` and `/api/ai` return 503 instead of fabricated success; invalid requests return 400. The guide uses explicitly labelled local templates and public sample records. Explicit data mode separates live accounts from the demo; invalid live settings fail closed. `src/lib/supabaseSync.ts` is an unused legacy anonymous helper and must not be used for live writes.

## Database sources

`supabase/migrations/` is authoritative and applied in filename order. `src/supabase/schema.sql` is a generated concatenated bootstrap snapshot; use incremental migrations for existing databases. `20261108_000004_connection_consent.sql` adds recipient-only connection approval, immutable participants, reverse-pair duplicate protection and user follows. It does not harden all other domains' existing policies.

Event discovery, publishing and registration now use live repositories/API routes. Other community UI still consumes the local store in demo mode. Messages, notification markers and financial review audit metadata need live schema/repositories; private document storage and remaining RLS/payment hardening are open. Unconnected live routes show an explicit integration notice and do not rehydrate the sample store. No remote migrations were applied.

The live account page now loads its organization list through `src/lib/server/organizations.ts`. The repository filters by the verified account, selects only workspace summary fields, and also relies on RLS. `OrganizationSetup` calls the authorized creation endpoint and refreshes server data after success. Organization ownership remains separate from platform role; new organizations are private/unverified. Other community forms still await live integration.

`20261108_000005_event_participation.sql` brings role/status fields from the earlier snapshot into incremental migrations. `npm run db:snapshot` regenerates the snapshot; `npm run db:snapshot:check` checks it without editing files. Database tests verify the resulting participation column defaults.

`20261108_000006_identity_and_rls.sql` adds trusted profile provisioning, guarded role/verification changes, server-side profile visibility, scoped publishing/finance/membership policies and ownership transfer protection. `20261108_000007_authorized_transitions.sql` adds atomic organization creation, capacity/deadline-aware registration and withdrawal, recipient-only partner responses, journal/review integrity, private partner attribution and append-only verification decisions. Migration 000008 adds the event projection, validation/indexes and explicit organization visibility. Typed APIs validate sessions, origins and bounded input. Live organization and event forms use them; partner/verification management UI integration remains open.

Migration 000009 adds completion attribution, review submission/read models, validated journal revisions and atomic save/publication. Live attendance, review and journal forms are connected. The server's validated read client discards Auth-rejected JWTs and uses an anonymous client for public content; request-scoped React caching shares validation without creating a process-wide account cache. Partner/verification management UI integration remains open.

Organization workspaces use `src/lib/organizations.ts`, the typed server repository and migration 000011. `/organizations` and `/org/[slug]` render explicit authorized projections, actual metadata/404s, aggregate membership counts and scoped event pages. Native GET filters preserve shareable URLs; custom category facets exclude hidden workspaces. Existing demo directory/detail/dashboard screens are isolated under `src/components/organizations/`.

The verified workspace selector opens `/org/[slug]/manage` only for active owners/admins. The editor compares revisions and preserves conflict drafts. Membership requests derive the account identity; owner/admin review uses expected membership revisions and native confirmation dialogs. Only owners assign privileged scoped roles, and the last active owner cannot depart without handoff. Reapplication after leaving resets to pending regular membership. A departed creator has no special private access.

Roster/history pages have independent bounded cursors; bigint history IDs stay decimal strings end to end. SQL applies profile discoverability to member/actor labels before returning manager data. A trigger appends private membership audit entries; clients cannot rewrite them. No contacts, private event links, finance or platform privileges enter these controls. Hosted contention, organization following/updates and direct cloud uploads remain separate acceptance work.

## Verification and delivery

Live networking uses `src/lib/network.ts`, `src/lib/server/network.ts`, migration 000012 and `/api/connections`/`/api/follows`. The server selects private account-derived counts and bounded, privacy-filtered UUID pages. Native GET filters create shareable network views. Profile and organization controls share these mutations; demo connections remain isolated in `DemoConnections`.

Recipient-only approval, explicit actor derivation, pair serialization and exact relationship ID/status checks enforce consent. Requests share only their declared identity until approval; approved connections never unlock private fields. Follow lists are private and unrelated to membership. Hidden followed targets have removable placeholders. The client disables actions while fetching fresh server props so conflict recovery cannot immediately reuse stale IDs. Profile participation history is connected; messaging, additional post/journal/membership activity and live personalized feeds remain pending.

`npm run check` runs types, lint, unit tests and production build. Runtime tests import actual TypeScript modules with the installed compiler. Connection RLS tests execute actual migration SQL in embedded PostgreSQL using PGlite and a test auth identity function. That is local database evidence, not hosted Supabase acceptance.

`npm run test:browser` uses Playwright/Chromium for relationships, message isolation, feeds/privacy, notifications, finance/export, participation/reviews, downloads, dialogs, image failures, hydration and profile routing. Four demo routes and live event directory/detail are checked at 360, 390, 768, 1024 and 1440px. Axe covers inbox, sign-in, live publishing/discovery/detail and the demo review dialog; whole-site conformance and performance budgets are not established. Browser artifacts are ignored locally and uploaded by CI. CI uses the checked-in pnpm lockfile; remote execution remains separate from local results.

Visual direction is in `DESIGN.md`; current CSS and Tailwind tokens remain in their existing files. Full token consolidation and site-wide type/contrast audits remain part of the broader revamp.

Live customization uses `src/lib/profiles.ts`, `LiveProfileSettings` and `/api/profile`; `save_profile_settings()` locks the verified owner's profile and compares its revision before saving validated fields. Display headline, permissions and Auth identity stay separate. Native fieldsets disable controls during saves and explicitly allow shrinking on narrow screens. Conflicts preserve draft input and offer JSON download before reload. `/onboarding` selects this same live settings flow; the existing demo components are isolated under `src/components/profile/`.

The public reader calls `src/lib/server/profiles.ts` and the bounded `visible_profile(uuid)` projection, using the validated read client. SQL removes hidden fields before server HTML/metadata rendering. Owner notification/revision/permission metadata is omitted. `/profile` redirects from the verified identity; malformed, missing or hidden profile IDs never fall back to a sample/current profile. Live profile connection/follow actions use the network transactions; event participation follows its saved privacy setting, while other profile activity and cloud uploads remain separate integrations.

The desktop demo feed now constrains its shell to the viewport and scrolls the center region independently, keeping event/organization context anchored. Mobile retains document scrolling. Hype highlights use the pure public ranker in `src/lib/ranking/hype.ts`, factual demo counters and automatic four-second sliding previews with pause/focus/reduced-motion handling, following the latest user clarification. Settings/profile edits update the same saved persona and identified authored content; safe social-link normalization supports historical handles and full URLs. Topic follows, search filters and linked-event/journal topics are shared local data, not live analytics or live search.

Demo browser tests use `.next-browser-tests` and `tsconfig.browser.json`, separately from the developer's `.next` server and live test `.next-auth-tests`. Browser artifacts also use separate demo/auth/auth-production directories. This avoids dev-lock and artifact-cleanup collisions without stopping an existing user server.

Profile participation uses `src/lib/profile-activity.ts`, the profile server repository and the server-only `ProfileParticipation` component. SQL applies both the profile field choice and event access before building a bounded document. The owner sees private-event placeholders after departure; outsiders receive no such records. No raw participant or manager IDs are serialized. Native status forms retain useful profile content on invalid page links, while dated/undated keyset branches preserve legacy history without fabricated dates. Profile post/journal/membership activity remains separate work.

Browser harnesses disable Turbopack's persisted development filesystem cache after an observed stale-task panic across fixture/build cycles. This applies only under `ORGANICE_AUTH_TEST` or `ORGANICE_BROWSER_TEST`; normal developer configuration remains unchanged. Both development and production browser suites still use Turbopack-built application code. The earlier failed run is retained in the delivery evidence; this isolation is not a claim that an upstream compiler defect is fixed.


Event changes use EventDetailsEditor, the strict event-management model and PATCH /api/events/[id]. Migration 000014 replaces broad manager writes with publication/read policies plus scoped revision-checked save_event_details/cancel_event transactions. Event-row locks serialize these transitions with registration, withdrawal and attendance. Existing projections are enriched by one bounded event_lifecycle batch per page, avoiding an RPC per card; hidden events are omitted again before serialization. Cancellation remains visible to the event's existing audience and retains participation history. Calendars preserve UID and export revision-based sequence plus cancelled status, following [RFC 5545](https://www.rfc-editor.org/rfc/rfc5545). Downloads are snapshots; third-party calendar import behavior and participant notification delivery require separate acceptance.

The final lifecycle projection includes both editable content and revision in the same SQL snapshot. The repository uses that complete projection, rather than pairing an earlier title/description with a later revision. Discovery summaries remain limited to 300 characters. This closes a stale-editor race between discovery and lifecycle reads.
