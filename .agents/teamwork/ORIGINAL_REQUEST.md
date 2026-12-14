# Original User Request

## 2026-10-23T14:19:01Z

Upgrade the existing Organice organization and event-discovery platform into a fully functional, connected web application while preserving existing architecture, RBAC, and demonstrative engines.

Working directory: c:\Users\LENOVO\Downloads\Organice
Integrity mode: development

## Requirements

### R1. Functional Data Persistence & Environment Separation
- Isolate the Insta Launch Studio / Preview (`/launch`) and persona demo controls from core production routes (`/feed`, `/events`, `/organizations`, `/profile`, `/verification`).
- Implement dual-mode persistence: Zustand store with localStorage/IndexedDB auto-hydration for robust local/offline persistence across page refreshes, plus live PostgreSQL synchronization when Supabase environment variables are provided.
- Provide real client-side file uploads (FileReader / Data URL with drag-and-drop) for avatars, event posters, post media, and journal galleries without requiring cloud storage credentials.

### R2. Global Database-Backed Search & Filtering
- Implement unified global search accessible from the top header with debounced live suggestions grouped by content type (Events, Organizations, People, Posts, Journals).
- Add a dedicated search results page (`/search`) featuring category tabs (`All`, `Events`, `Organizations`, `People`, `Posts`, `Journals`, `Fundraising`), faceted filters (date, format, fee, verification status, categories, tags), and privacy-preserving result filtering.

### R3. Facebook-Inspired Social Feed & Post Lifecycle
- Multi-format post composer on `/feed` supporting General updates, Event Announcements, Event Journals, Competition updates, and Fundraising initiatives.
- Full post lifecycle: create, edit, delete, react, comment with nested replies, share, and bookmark with real persistence.
- Identity toggle for authorized organization representatives to publish either under their personal identity or their managed organization letterhead.

### R4. Event Journals & Activity Retrospectives
- Enable authorized organization leaders to create, preview, edit, draft, and publish rich event journals linked to completed events.
- Dedicated reading experience at `/journals/[id]` featuring editorial layout, photo gallery, metrics, milestones, sponsors, lessons learned, and AI-assisted recap generation.

### R5. Hierarchical Event Categories, Standardized Tags & Tag Hubs
- Standardized multi-level hierarchy (Technology, Sports, Arts & Creativity, Academic, Business, Social Impact, General) with editable database subcategories and organization-proposed custom tags with normalization and duplicate detection.
- Dedicated topic hub pages (`/tags/[slug]`) and clickable chip navigation connecting posts, events, and organizations.

### R6. Promoter Trust Indicators & Confirmation Workflow
- Event promoter and partner management supporting promoter types (Event promoter, Media partner, Community partner, Sponsor, Venue partner, Academic partner).
- Two-way confirmation invitation workflow (`CONFIRMED`, `UNCONFIRMED`, `REJECTED`) with notification alerts for invited partners.
- Event Trust Information Panel displaying factual organizer verification, promoter status, and documented past event journals.

### R7. Expanded Profile Customization & Privacy Controls
- Profile customization supporting avatar, cover photo, bio, institution selection/suggestion, academic year, skills, social links, and event preferences.
- Granular field visibility controls (Public, Connections Only, Private) and clear distinction between self-reported institution and verified institutional affiliation.

### R8. UI/UX Refinement, Accessibility & Navigation Consistency
- Swiss-minimalist aesthetic refinement, Emil Kowalski micro-interactions, responsive mobile/tablet layouts, standardized card components, and elimination of any placeholder or decorative non-functional buttons.

## Acceptance Criteria

### Core Functionality & Persistence
- [ ] Profile edits (name, bio, avatar, institution, links, privacy) persist across browser reloads and update throughout the app.
- [ ] Creating, editing, reacting to, commenting on, and deleting posts works without errors and persists across reloads.
- [ ] Users can upload image files from their local device for profile pictures, event posters, post attachments, and journal galleries.
- [ ] Global search input renders categorized suggestions, and submitting opens `/search` with working filters and active tab states.
- [ ] Event creation modal/page allows organizers to publish events with tags, fee, registration deadlines, and promoter invitations.
- [ ] Event journals can be drafted, published, and viewed at `/journals/[id]` with bidirectional links to the parent event.
- [ ] Promoters can accept/reject partnership invitations, dynamically updating the Event Trust Panel.
- [ ] Dedicated tag page `/tags/[slug]` displays related events, organizations, posts, and journals for any clicked tag.
- [ ] `/launch` preview is decoupled from production routes; dev tools do not leak onto public pages.
- [ ] Full quality gate passes: `npm run typecheck`, `npm run lint`, `npm run test`, and `npm run build`.


## Follow-up — 2026-10-23T15:37:42Z

The server has restarted. Please resume orchestrating the teamwork execution: verify Milestone 2 completion, review and audit M2, and advance to Milestone 3 (Facebook-Inspired Social Feed & Post Lifecycle) and subsequent milestones according to the project plan. All baseline unit tests (33/33) and E2E tests (111/111) are currently passing.
