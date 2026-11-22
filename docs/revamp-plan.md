# OrgaNice Revamp Plan & Delivery Ledger

This combines the requirements from `C:/Users/LENOVO/Downloads/ORGANICE_ANTI_SLOP_FULL_REVAMP.md` and `C:/Users/LENOVO/Downloads/Organice Revamp Audit, Blueprint and AI Agent Playbook.md`, together with the user's later interaction/layout requirements. `REVAMP_BLUEPRINT.md` retains historical audit leads; current source and test evidence take precedence over historical claims. The full revamp is **in progress**. A working demo or a passing local slice does not complete a live domain.

## 1. Executive Summary & Current State

OrgaNice is a high-trust campus and community network uniting institutions, student organizations, communities, event organizers, sponsors, and general users. It combines social discovery, event participation, organization governance, retrospective journals, and dual-tracked financial transparency into one cohesive platform.

### Core Strengths Preserved
- **Consistent Editorial Shell**: Left navigation sidebar, sticky global header, two-column social feed, and responsive mobile drawer using the Deep Forest Emerald (`#064E3B`), Action Emerald (`#10B981`), Warm Alabaster (`#F8FAFC`), and Crisp White (`#FFFFFF`) palette.
- **Substantial Domain Breadth**: Social feed, event discovery and registration, organization workspaces, member rosters, verification workflows, fundraising campaigns, financial ledgers, connections, messaging, notifications, retrospective journals, and topic hubs.
- **Hybrid Demonstrative & Production Engine**: Local-first Zustand persistence (`organice-storage-v1`) paired with a verified Supabase PostgreSQL schema, Row-Level Security (RLS) policies, and strict RBAC invariants.

---

## 2. Revamp Principles

1. **Preserve the Layout, Elevate the Experience**: Keep the established sidebar + header + content shell while refining scroll mechanics, visual hierarchy, and interactive responsiveness.
2. **Real State or Honest Demo**: Every interactive control must mutate persistent state, navigate to a real route, or clearly disclose its local demo scope. Never ship decorative or dead buttons.
3. **Privacy & Consent by Default**: Visibility rules (`PUBLIC`, `CONNECTIONS_ONLY`, `PRIVATE`), audience scopes (`PUBLIC`, `CONNECTIONS`, `MEMBERS`), and two-way connection/promoter consent are enforced across UI, search, and database layers.
4. **Deterministic Ranking & Explainability**: Both the personalized feed ranker and the Home Hype Dashboard use transparent, finite formulas with human-readable explanations.
5. **Connected Customization**: Profile edits, onboarding choices, tag preferences, cover/avatar media, skills, social links, and privacy toggles synchronize immediately across the header, profile, feed, and search engine.

---

## 3. Consolidated Delivery Status (Phases 0–6)

### Phase 0 — Security, Dependency & Build Baseline (partial)
- Upgraded runtime to the versions recorded in `package.json`; local quality checks are recorded in the delivery report. Hosted secret rotation and whole-domain security acceptance remain open.
- Added strict input validation on `/api/donate` (`400` on malformed payloads, `503` when live payment gateway is unconfigured) and `/api/ai` (`503` when live AI provider is unconfigured).
- Added CSV formula-injection neutralization (`'=`, `'+`, `'-`, `'@`) on financial ledger exports.
- Established `pnpm check` (route typegen, TypeScript `--noEmit`, zero-warning ESLint, unit/DB tests, and production build).

### Phase 1 — Real Auth, Sessions, Persistence & Safe Demo Mode (partial)
- Replaced simulated login flows with Supabase SSR email/password authentication and explicit, labeled demo entry (`Enter student demo` / `Enter organization demo`).
- Added durable demo storage recovery (`Restore your demo workspace`) with one-click JSON backup download and non-destructive backup keys (`organice-storage-v1-recovery-*`).
- Removed runtime font downloads in favor of the system font stack and added resilient local media fallbacks (`MediaImage`).

### Phase 2 — Navigation, Layout & Responsive Accessibility (partial)
- Added skip-to-content navigation, `aria-current="page"` landmarks, Escape-key focus restoration on native dialogs/drawers, and larger controls on changed surfaces.
- Browser tests cover selected routes at `360px`, `390px`, `768px`, `1024px`, and `1440px`. Whole-site accessibility, contrast, touch-target and long-content acceptance remain open; selected Axe passes do not establish conformance for all routes.

### Phase 3 — Core Product Flows & State Integrity (partial)
- **Events**: Capacity-checked registration, withdrawal, labeled demo participation pass download (`organice-demo-pass.txt`), and post-completion verified reviews.
- **Connections & Follows**: Separated 1-way user/organization follows from mutual 2-way connection requests with recipient consent.
- **Messages & Notifications**: Browser-local two-person direct message threads using JSON-serialized sorted participant IDs, with mobile conversation switching and synchronized notification read states. Live messaging and notification repositories remain pending.
- **Finance & Governance**: Scoped demo ledgers distinguish pending and confirmed manual records, with review attribution and safe CSV exports. Live scoped organization role management is connected. Provider-verified payments, private storage and live finance acceptance remain pending.

### Phase 4 — Personalized Feed Ranking & Audience Enforcement (partial)
- Implemented deterministic multi-objective feed ranking (`src/lib/ranking/rankFeed.ts`) combining relationship affinity, topic/tag match, Wilson-lower-bound engagement quality, exponential recency decay, author diversity penalties, and seen-item demotion.
- The demo checks `CAMPUS`, `CONNECTIONS`, and `MEMBERS` audiences; shared search/topic/hype discovery includes public posts only. Live feed repositories, keyset paging, interaction logs, mutes and server-side read projections remain pending.

### Phase 5 — Supabase Schema & RLS Parity (partial)
- Verified schema migrations (`supabase/migrations/`) and deterministic schema snapshot synchronization (`pnpm db:snapshot:check`) with PGlite runtime tests covering identity, event discovery/management, connections, journals, and state transitions.

---

## 4. Phase 7 — Interactive Polish, Hype Dashboard, Sticky Rail, Tag Search & Connected Customization

### 4.1 Home Dashboard: Top 5 Hype Sliding Preview
- **Goal**: Transform the static banner at the top of the Home page (`/feed` and `/`) into a dynamic, interactive **Top 5 Hype Sliding Preview** showcasing the platform's most viewed and liked posts and events.
- **Deterministic Hype Formula**:
  - **Posts**: $\text{Hype} = \text{views} + (\text{likes} \times 5) + (\text{commentsCount} \times 8) + (\text{sharesCount} \times 10)$
  - **Events**: $\text{Hype} = \text{views} + (\text{registeredCount} \times 5)$. Registrations are labelled as registrations; there is no invented event-like equivalent. Missing counts start at zero; nonfinite/negative values cannot inflate ranking.
- **Interactive Controls**:
  - Follow the user's 10 November clarification: automatically advance each preview after four seconds (within the requested three-to-five-second range), with a full-width sliding transition. Remove the numbered 1–5 picker. Keep Pause/Play, previous/next and keyboard controls for access; pause while hovered, offscreen or in a background tab, stop on keyboard focus until explicitly restarted, and disable automatic motion for reduced-motion preferences. The public preview excludes restricted post audiences.
  - Live reactive metrics: liking a post, sharing a post, or registering for/viewing an event immediately recalculates its Hype score and rank in the slider.
  - Direct CTAs open the correct post/event and explore events. A post permalink reveals a visible post beyond the first page. Opening an item records one browser-local view per persona/tab session; buttons do not manufacture repeat views.

### 4.2 Feed Layout & Sticky Right Rail Isolation
- **Goal**: Keep `Upcoming Events` and `Recommended Organizations` fixed in place on desktop (`lg+`) so that scrolling the page moves smoothly through the post stream without losing the right-rail context.
- **Implementation**:
  - Pin the upper `Header` (`sticky top-0 z-30`).
  - On `/feed` at desktop widths, constrain the shell to the viewport and give the center stream its own labelled, keyboard-focusable scroll region. The slider/composer remain in that stream, preserving useful reading space on short screens. The right rail remains anchored and can scroll independently when its contents exceed the available height. Mobile uses normal document scrolling. This implements the user's later explicit preference over the earlier brief's window-scroll-only recommendation.

### 4.3 End-to-End Tag Search (`#tag` & Multi-Entity Filtering)
- **Goal**: Make the global searchbar (`Header.tsx`) and `/search` page first-class tag discovery tools.
- **Implementation**:
  - Strip leading `#` and normalize tag queries (`normalizeTag`) in `searchGlobal` and `searchPage` (`src/lib/search.ts`).
  - Match tags across all entity types:
    - **Events**: `event.tags` and `event.category`
    - **Posts**: `post.tags` and inline `#hashtags` extracted via `extractHashtags(post.content)`
    - **Organizations**: `org.category` and associated event/post tags
    - **People**: `persona.skills` and `persona.eventPreferences`
    - **Journals**: `journal.tags` and linked event tags
    - **Fundraising**: `campaign.category`
  - Surface matching **Topic Tags (`#slug`)** directly inside the `Header.tsx` live search dropdown so users can jump straight to `/tags/[slug]` or filter `/search?tag=[slug]`.
  - Fix `/search` `tagFilter` so selecting a tag filters **all** entity tabs (`All`, `Events`, `Organizations`, `People`, `Posts`, `Journals`, `Fundraising`), not only `Events`.

### 4.4 Connected Customization Across Settings, Onboarding, Profile & Feed
- **Goal**: Ensure every user customization connects across the entire platform instead of living in isolated form state.
- **Implementation**:
  - **Expanded `Settings` (`/settings`)**:
    - Edit Display Name, Handle (`@handle`), Role Title, Institution, Academic Year, Bio, Avatar (upload or preset), Cover Photo (upload or preset), Skills chips, Event & Topic Tag Preferences (`eventPreferences`), Social Links (`github`, `linkedin`, `instagram`, `website`), Email Notification preferences, and all 7 `fieldVisibility` controls (`email`, `institutionAffiliation`, `academicYear`, `skills`, `socialLinks`, `registeredEvents`, `eventPreferences`).
  - **Store Propagation (`updateProfile` in `src/lib/store.ts`)**:
    - Updating `name`, `handle`, `avatar`, or `roleTitle` automatically updates `activePersona`, `personas[]`, and all authored `posts`, `comments`, and `reviews` so changes reflect everywhere immediately.
  - **Interactive Profile (`src/app/profile/[id]/page.tsx`)**:
    - Render `profile.coverPhoto` dynamically in the hero banner.
    - Wire the `📷 Edit Cover` button to an interactive cover customization modal (supporting both client-side image upload via `FileUpload` and curated campus/emerald cover presets).
    - Render `eventPreferences` (Followed Topics) and `skills` as clickable `TagChip`s that connect to tag search and topic hubs, gated by `profile.fieldVisibility`.

### 4.5 Making Every Button Work
- **Feed Composer (`src/app/feed/page.tsx`)**:
  - Clicking the `Event` composer mode opens an interactive **Link Campus Event** selector so posts can attach a real `eventId` card.
  - Add an interactive **Tag Picker (`# Add Tag`)** in the post composer so authors can attach standardized or custom tags to any post.
- **Feed Post Cards (`src/app/feed/page.tsx`)**:
  - Render clickable `TagChip`s on posts (clicking filters the feed or opens the topic hub) and add a clear active-tag filter bar when filtering `/feed?tag=...`.
  - Wire a working **Reply** button on each top-level comment to populate `replyTarget` and submit nested replies.
  - Wire the **Share** button to both copy the post permalink and increment `sharesCount` in the store (`sharePost`).
- **Topic Hub (`src/app/tags/[slug]/page.tsx`)**:
  - Add a working **Follow Topic / Following Topic** toggle button connected to `activePersona.eventPreferences` so following a topic immediately boosts matching posts in the `/feed` ranker and appears on the user's Profile and Settings.

## 5. Full-scope requirements retained from both source briefs

These remain acceptance obligations, including the domains not connected to live services yet. Implementation choices follow the existing stack and the user's layout preference; examples in the source prompts are not permission to fabricate providers, discard local data, or deploy.

| Workstream | Required final behavior and proof | Current boundary / remaining work |
| --- | --- | --- |
| Security and identity (P0/P1) | Verified sessions; server-derived eight-role model; scoped membership roles; protected routes; denied API/RLS cases; no metadata privilege escalation; safe bounded inputs and upload validation | Auth/account/org creation and live event lifecycle are wired and locally tested. Hosted credentials/rotation, all-table/all-role coverage and remaining domain forms still require acceptance. |
| Data architecture (P1) | Typed repositories for profiles, organizations, events, posts, campaigns, journals, relationships and communication; actual cross-account durable writes; explicit demo isolation; UI state separated from server truth | Events/journals/account/profile/organization workspaces use repositories. Other live community routes explicitly show integration status. Local Zustand persistence is a demo adapter, not database persistence. Media storage, repository coverage and store decomposition remain open. |
| Shell and design system (P2) | Preserve sidebar/header/mobile drawer; remove duplicate inbox/alert sidebar links; consistent tokens, system typography, purposeful imagery and local fallbacks; reusable accessible controls and feedback; no generic decorative UI | Existing shell retained. Fixed desktop feed and revised highlights implement the later request. Whole-site token consolidation, 14–16px reading text, contrast/focus/target audits and remaining reusable primitives are open. |
| Feed and ranking (P3) | Explainable pure ranker; visibility before ranking; strictly chronological follows; interest/affinity/freshness/quality/trust and diversity rules; live keyset pagination; real saves/reactions/comments/shares; mute/report/see-less; draft persistence and mention/tag suggestions | Local ranker, composer and interactions exist. Hype is a separate public ranking, never an authorization rule. Live interaction/impression logs, moderation, mutes, cursor feed, richer composer and all post variants remain open. No campaign rail is added to the feed. |
| Events and journals (P4) | Public SSR discovery/detail with correct metadata; URL filters; capacity/deadline/offered-role registration; withdrawal; ICS; scoped attendance completion; participant-only reviews; private drafts, publish/archive, safe sections and conflict protection | Local SQL plus live HTTP/browser coverage exists for these flows. Scoped editing/cancellation now has revision conflicts, downloadable drafts, public cancellation notices, retained participation and cancelled calendar snapshots. Local verification is recorded in the delivery report. Hosted concurrency, participant notifications, provider-fee integration and broader lifecycle acceptance remain open. |
| Organizations and profile (P4) | Public directory/detail, recruitment, institution, memberships and per-org roles; event-specific contribution roles; reliable not-found; privacy projections never sending hidden fields to unauthorized clients; profiles/settings/onboarding remain synchronized | Live profile/customization/privacy saves, header identity refresh, safe public SSR/metadata and real missing/unlisted 404s are connected. Live organization discovery/detail/editing, custom category facets, recruitment, scoped membership review/role assignment, ownership handoff, independent roster/audit pagination and actual workspace selection are connected. Privacy-filtered profile event participation with real roles/statuses and bounded status/cursor pages is connected. Additional post/journal/membership profile activity, organization updates, cloud uploads and broader hosted acceptance remain open. |
| Connections (P3/P5) | One-way follows separated from recipient-approved mutual connections; persistent status across profile, discovery and Following; message action stays separate | Live network discovery/filter/cursor pages, profile actions, incoming/sent requests, acceptance/decline/cancel/disconnect, stale-decision recovery, private person/organization follows and hidden-target unfollow are connected. Actual SQL and independent-account fixture browser checks cover consent and privacy. Hosted two-account/concurrency acceptance, messaging and personalized live feed integration remain open. |
| Fundraising and finance (P0/P4) | Real directory and organization URL filter; validated IDs; canonical totals; manual receipts remain pending until authorized review; gateway-verified records require real signed webhooks; idempotency, refund/reconciliation, private ledger and append-only audit | Demo scoping/review/export exists and gateway requests fail honestly. Live campaign/payment repositories, sandbox provider workflow/webhook tests, private receipts and full finance authorization remain open. Never merge manual and gateway proof into an audited total. |
| Verification and partners (P0/P4) | Private evidence files, authorized submission/review/decision, confirmation and audit history; representation badge explains limits; partner names appear only after recipient confirmation | Guarded SQL/API transitions exist. Live management UI, document storage and full denial/approval browser coverage remain open. |
| Search and topics (P5) | Every advertised entity links correctly; normalized hashtag queries, linked public topics and all-tab facets; URL/back/clear/empty behavior; privacy-safe projections; ranked Postgres FTS and typo tolerance; useful grouped keyboard suggestions | Demo tag joins and topic preferences are implemented; live event FTS exists. Global live search, typo tolerance, recent-search storage and ranking remain open. |
| Alerts and inbox (P5) | Grouped notifications, persistent unread state, mark-read; participant-only threads, unread markers and realtime messages across two independent accounts/browsers | Local demo read state/thread isolation exists. Live repositories, realtime subscriptions and multi-browser hosted acceptance remain open. |
| QA and launch (P6) | Unit/integration/SQL denial tests; browser sign-up/login/post/react/follow/RSVP/donate/journal/admin workflows; every top-level route Axe; keyboard/manual checks; visual snapshots; measured performance budgets; synchronized docs and verified CI | Current local evidence is in the delivery report. Site-wide Axe/visual acceptance, LCP <2.5s, CLS <0.1, feed JS <200KB, real-provider sandboxes and remote CI/deploy evidence remain open. Launch scripts/tools cleanup and removal of remaining explicit `any` are also tracked. |

## 6. Route-by-route acceptance ledger

Unchecked means incomplete or insufficient evidence, even if a demo currently renders. Each row requires direct navigation, empty/error/denied states, real controls, relevant data-mode persistence and representative responsive/keyboard checks.

- [ ] `/`: specific campus/community product message, honest data, useful hype preview and all navigation/actions.
- [ ] `/login`, `/register`, `/onboarding`, `/account`, `/settings`: configured providers only; useful validation; verified identity; saved customization/privacy across all surfaces.
- [ ] Shared shell: active navigation, keyboard global search, mobile drawer, header inbox/alerts, explicit demo entry, no duplicate primary destinations.
- [ ] `/feed`: public/restricted audiences, all post types, published feedback, chronological Following, real pagination/feedback/moderation and connected interests.
- [ ] `/events`, `/events/:id`, publisher/manager routes: date/category/tag/search URLs, actual not-found, correct scope, dates/capacity/fees/roles, attendance/reviews/calendar and edit/cancel.
- [ ] `/journals/:id` and editor: correct selected document/event, readable sections, privacy/author integrity, save conflict/download, publish/unpublish/archive and metadata.
- [ ] `/organizations`, `/org/:slug`, `/dashboard/org`: discovery, correct institution/membership/recruitment/status, selected org scoping and authorized roles/actions.
- [ ] `/connections`, `/profile`, `/profile/:id`: real correct identity or not-found, separate follow/connect/message, consent, private fields, org memberships and event roles.
- [ ] `/fundraising`, `/fundraising/:id`: campaign/organization filters, validated IDs, canonical manual/gateway totals and real donation states.
- [ ] `/dashboard/finance`: private scoped ledger, reconciled totals, authorized review, safe exports, receipts and audit history.
- [ ] `/verification`, `/admin`: authorized private evidence upload/review, confirmation/decision history and correct badge meaning.
- [ ] `/messages`, `/notifications`: correct participants, synchronized unread state, grouped alerts, useful failures and live two-browser delivery.
- [ ] `/search`, `/tags/:slug`: all entity types, privacy, canonical topics, followed interests, URL/back/clear, live ranked search and typo tolerance.
- [ ] `/launch`, `/preview` and launch tools: explicitly demo-only, no live data mutations or implied secure persona switching, documented operational behavior.

## 7. Completion gate and execution order

The anti-slop source requires four explicit delivery verdicts: **visual direction**, **functional completeness**, **human usability/responsiveness**, and **engineering/security**. The complete product must pass all four; partial route tests do not close them. Evidence must name commands/results, actual routes/viewports/interactions, limitations, changed files/migrations and branch/commit state. Do not claim a hosted migration, push or deployment without external confirmation.

Connected discovery, automatic hype previews, live profile/customization/privacy, organization workspaces/recruitment/membership management and network connection/follow actions have local evidence in the delivery report. Profile event participation now has SQL/browser coverage too. Next: complete remaining profile activity; connect live social/feed/search/inbox and participant notifications; complete private finance/verification storage, media uploads and actual sandbox providers; then execute the complete route/control, accessibility, performance and CI acceptance matrix. Work stays incremental and reversible. Preserve user data and all existing uncommitted work.
