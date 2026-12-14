# Comprehensive Codebase Survey Report: R3, R4, R5, R6, R7

**Explorer Agent**: `explorer_survey_3` (teamwork_preview_explorer)  
**Date**: 2026-10-23  
**Working Directory**: `c:\Users\LENOVO\Downloads\Organice\.agents\teamwork\explorer_survey_3`  
**Reference Document**: `c:\Users\LENOVO\Downloads\Organice\.agents\teamwork\ORIGINAL_REQUEST.md`

---

## 1. Executive Summary

A comprehensive, line-by-line inspection of the Organice codebase was conducted across application routes (`src/app`), components (`src/components`), Zustand store and types (`src/lib`), and the PostgreSQL database schema (`src/supabase/schema.sql`).

| Requirement Domain | Implementation Status | Critical Findings |
|---|---|---|
| **R3. Social Feed & Post Lifecycle** | **Partial (Mock-level)** | Only in-memory `createPost`, binary `likePost`, and flat `addComment` exist. Edit, delete, nested comment replies, share, bookmark, and media attachment are completely non-functional or missing. Identity is hardcoded to role with **no identity toggle**. |
| **R4. Event Journals & Activity Retrospectives** | **Missing (0% implemented)** | `/journals/[id]` route **does not exist**. No journal data structures in `types.ts`, `store.ts`, or `schema.sql`. Events have no retrospective or publishing UI. |
| **R5. Hierarchical Categories & Standardized Tags** | **Flat / Incomplete** | Event categories are a flat 8-item union (`EventCategory`), missing the 7 standardized multi-level domains. Tags on events are unclickable `<span>` text. `/tags/[slug]` topic hub pages **do not exist**. No tag normalization or cross-linking. |
| **R6. Promoter Trust & Confirmation Workflow** | **Missing (0% implemented)** | "Promoter" is completely absent from types, stores, and schemas. No two-way confirmation workflow (`CONFIRMED`, `UNCONFIRMED`, `REJECTED`). The Event Trust Information Panel on `/events/[id]` does not exist. |
| **R7. Profile Customization & Privacy** | **Minimal / Broken** | `/profile` without `[id]` yields 404. Settings page form submit (`handleSave`) performs no state mutation. No avatar/cover uploads, no academic year, no skills, no social links on profiles, no event preferences, and no granular field visibility controls. |

---

## 2. Requirement R3: Social Feed & Post Lifecycle

### 2.1 Post Types & Data Models
In `src/lib/types.ts:198-223`, `PostItem` is defined as:
```typescript
export interface PostItem {
  id: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorAvatar: string;
  authorRole: string;
  isVerifiedOrg: boolean;
  content: string;
  mediaUrls?: string[];
  type: 'ANNOUNCEMENT' | 'EVENT' | 'CAMPAIGN' | 'RECAP';
  eventId?: string;
  campaignId?: string;
  likes: number;
  isLiked: boolean;
  commentsCount: number;
  sharesCount: number;
  createdAt: string;
  comments?: {
    id: string;
    authorName: string;
    authorAvatar: string;
    content: string;
    createdAt: string;
  }[];
}
```

#### Gap Analysis Against R3:
- **General updates**: Only `ANNOUNCEMENT` exists as a rough approximation; no distinct `GENERAL` type exists.
- **Event Announcements**: Clumped into `EVENT` or `ANNOUNCEMENT`. While `eventId` exists on `PostItem`, there is no mechanism in the composer to bind an event.
- **Event Journals**: `RECAP` exists as a type string, but it has no association to an event journal, milestone data, or retrospective layout.
- **Competition updates**: Completely missing as a distinct post type. Note that in `src/app/feed/page.tsx:100`, the filter tab labeled "Competitions" simply filters for `p.type === 'EVENT' || p.eventId`.
- **Fundraising initiatives**: `CAMPAIGN` exists, but the composer cannot attach campaigns.

### 2.2 Post Composer Analysis
The composer is implemented in `src/app/feed/page.tsx:115-165`:
```tsx
<div className="bg-white rounded-xl border border-slate-200 p-4 shadow-subtle">
  <div className="flex items-start space-x-3">
    <img src={activePersona.avatar} alt={activePersona.name} ... />
    <div className="flex-1">
      <textarea
        value={composerText}
        onChange={(e) => setComposerText(e.target.value)}
        placeholder={`Share an announcement, event update, or call for collaborators, ${activePersona.name.split(' ')[0]}...`}
        rows={2}
        className="..."
      />
      <div className="mt-2.5 flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <select
            value={composerType}
            onChange={(e) => setComposerType(e.target.value as any)}
            className="..."
          >
            <option value="ANNOUNCEMENT">Announcement</option>
            <option value="EVENT">Event Listing</option>
            <option value="CAMPAIGN">Fundraising Campaign</option>
            <option value="RECAP">Post-Event Recap</option>
          </select>
          <button type="button" className="p-1.5 text-slate-400 hover:text-slate-600 rounded hover:bg-slate-100" title="Attach Image">
            <ImageIcon className="w-4 h-4" />
          </button>
        </div>
        <button onClick={handlePostSubmit} disabled={!composerText.trim()} ...>
          <span>Post</span>
          <Send className="w-3 h-3" />
        </button>
      </div>
    </div>
  </div>
</div>
```

#### Deficiencies in Composer:
1. **No Image Upload / Drag-and-Drop**: The `ImageIcon` button (line 150) has no `onClick` handler, no `<input type="file">`, and no drag-and-drop listener.
2. **Missing Media and Entity Binding**: In `src/app/feed/page.tsx:46`, `handlePostSubmit` calls:
   ```typescript
   createPost(composerText, composerType);
   ```
   Even though `createPost` in `src/lib/store.ts:50` accepts `(content, type, mediaUrls?, eventId?, campaignId?)`, the composer has no controls for selecting media, events, or campaigns.
3. **No Formatting Controls**: Plain textarea with no rich text, tag tagging, or mention support.

### 2.3 Post Lifecycle: Create, Edit, Delete, React, Comment, Share, Bookmark
- **Create**:
  Implemented only in-memory in `src/lib/store.ts:220-251`. Prepends a newly constructed post to `posts`. Posts are wiped when the browser is refreshed because Zustand store does not use `persist` middleware or PostgreSQL synchronization.
- **Edit**:
  **NOT IMPLEMENTED**. No UI edit button exists on the post cards (`src/app/feed/page.tsx:169-364`), and no `editPost` or `updatePost` action exists in `src/lib/store.ts`.
- **Delete**:
  **NOT IMPLEMENTED**. No post menu (ellipsis), no delete button, and no `deletePost` action exists in `src/lib/store.ts`.
- **React**:
  Only a binary `likePost` toggle exists (`src/lib/store.ts:253-267`). Clicking the heart icon toggles `post.isLiked` and increments/decrements `post.likes`. Multi-reaction types (Like, Celebrate, Love, Insightful, Support) are absent.
- **Comment (Nested Replies)**:
  `addComment` in `src/lib/store.ts:269-290` appends a flat comment `{ id, authorName, authorAvatar, content, createdAt }`.
  `src/app/feed/page.tsx:315-361` renders a flat list of comments with a single input. **No nested replies, reply buttons, or thread hierarchy exist**.
- **Share**:
  Non-functional UI placeholder in `src/app/feed/page.tsx:303-306`:
  ```tsx
  <button className="flex items-center space-x-1.5 hover:text-slate-800">
    <Share2 className="w-4 h-4" />
    <span>{post.sharesCount}</span>
  </button>
  ```
  Lacks an `onClick` handler or share modal/clipboard copy.
- **Bookmark**:
  Non-functional UI placeholder in `src/app/feed/page.tsx:310-312`:
  ```tsx
  <button className="hover:text-slate-800">
    <Bookmark className="w-4 h-4" />
  </button>
  ```
  Lacks an `onClick` handler, bookmark state, or user bookmark persistence.

### 2.4 Identity Toggle Analysis
R3 explicitly requires:
> "Identity toggle for authorized organization representatives to publish either under their personal identity or their managed organization letterhead."

In the current codebase, post authorship is **hardcoded and forced** based on persona role in `src/lib/store.ts:221-237`:
```typescript
const isOrg =
  activePersona.role === 'ORG_OWNER' ||
  activePersona.role === 'ORG_ADMIN' ||
  activePersona.role === 'INSTITUTION_ADMIN';

const newPost: PostItem = {
  id: `post-${Date.now()}`,
  authorId: activePersona.id,
  authorName: isOrg && activePersona.organizationName
    ? activePersona.organizationName
    : activePersona.name,
  authorHandle: activePersona.handle,
  authorAvatar: activePersona.avatar,
  authorRole: activePersona.roleTitle,
  isVerifiedOrg: isOrg,
  // ...
};
```
There is **NO selector or toggle** in the composer UI. If an `ORG_OWNER` (e.g., David Prasetyo) creates a post, it automatically overrides `authorName` to "Tech Innovators Nusantara", completely preventing David from publishing a personal update under his own identity.

---

## 3. Requirement R4: Event Journals & Activity Retrospectives

### 3.1 Current Event Display & Management Flow
- **Discovery**: `src/app/events/page.tsx` displays event cards with filters for keyword, 5 category pills, online/offline format, and free/paid fee.
- **Detail View**: `src/app/events/[id]/page.tsx` displays event poster, category, date, time, venue, description, unclickable tags, mock AI summary button (`handleAiSummarize`), and participant reviews.
- **Management**:
  In `src/app/events/page.tsx:87-93`:
  ```tsx
  <Link
    href="/dashboard/org"
    className="inline-flex items-center space-x-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-colors self-start"
  >
    <Calendar className="w-4 h-4" />
    <span>Publish an Event</span>
  </Link>
  ```
  When navigating to `/dashboard/org` (`src/app/dashboard/org/page.tsx`), there is **no event publishing form or modal**. The dashboard only features member rosters, summary stat counters, and an "AI Proposal & Sponsorship Assistant" modal.
  In `src/lib/store.ts:43-45`, the only event action defined is:
  ```typescript
  // Event Actions
  registerForEvent: (eventId: string) => { success: boolean; message: string };
  ```
  There is **no `createEvent`**, **no `updateEvent`**, and **no `deleteEvent`**.

### 3.2 Dedicated Reading Experience `/journals/[id]`
- The route `/journals/[id]` **does not exist** anywhere in `src/app/`.
- No route handler, page component, or journal reader template exists.

### 3.3 Activity Retrospective Features Audit
| Retrospective Feature | Current Status | Observation |
|---|---|---|
| **Editorial Layout** | ❌ Missing | No long-form article/story format or typography template. |
| **Photo Gallery** | ❌ Missing | No multi-photo grid or lightbox gallery. |
| **Post-Event Metrics** | ❌ Missing | `EventItem` only tracks `registeredCount` and `maxParticipants`. No actual turnout, attendee satisfaction rating aggregations, or financial outcomes. |
| **Milestones** | ❌ Missing | No milestone timeline component for events (only fundraising campaigns have milestone updates in `CampaignItem.updates`). |
| **Sponsors List** | ❌ Missing | `EventItem` does not store sponsor or partner metadata. |
| **Lessons Learned** | ❌ Missing | No retrospective notes, organizer post-mortem, or community takeaway sections. |
| **AI Recap Generation** | ❌ Missing | The only AI feature on events is in `src/app/events/[id]/page.tsx:74-83`, which sets a hardcoded string when "Summarize with AI" is clicked. |

---

## 4. Requirement R5: Hierarchical Event Categories, Standardized Tags & Tag Hubs

### 4.1 Event Categories Definition
In `src/lib/types.ts:58-66`:
```typescript
export type EventCategory =
  | 'COMPETITION'
  | 'CONCERT'
  | 'ACADEMIC'
  | 'SPORTS'
  | 'VOLUNTEER'
  | 'WORKSHOP'
  | 'COMMUNITY'
  | 'RECRUITMENT';
```
In `src/app/events/page.tsx:31-37`, only 5 categories are displayed as filter buttons:
```typescript
const categories: { label: string; value: string }[] = [
  { label: 'All Activities', value: 'ALL' },
  { label: 'Competitions & Hackathons', value: 'COMPETITION' },
  { label: 'Academic & Olympiads', value: 'ACADEMIC' },
  { label: 'Volunteering & Charity', value: 'VOLUNTEER' },
  { label: 'Concerts & Festivals', value: 'CONCERT' },
];
```
In `src/supabase/schema.sql:69`:
```sql
category TEXT NOT NULL,
```

#### Gap Analysis Against Standardized Multi-Level Hierarchy:
R5 requires a standardized multi-level hierarchy:
1. **Technology** (Subcategories: Hackathons, AI/ML, Web3 & Blockchain, Competitive Programming, Cyber Security)
2. **Sports** (Subcategories: Esports, Football, Basketball, Athletics, Martial Arts)
3. **Arts & Creativity** (Subcategories: Music & Concerts, Visual Arts & Photography, Theater & Film, Design)
4. **Academic** (Subcategories: Olympiads, Research Symposia, Case Competitions, Debate)
5. **Business** (Subcategories: Entrepreneurship & Pitching, Career Fairs, Finance & Investment, Workshops)
6. **Social Impact** (Subcategories: Volunteering, Environmental Action, Community Empowerment, Charity)
7. **General** (Subcategories: Campus Festivals, Social Gatherings, Club Recruitment)

Currently:
- The taxonomy is a flat 8-item union of uppercase strings.
- None of the 7 standardized parent domains exist.
- There are no parent-child relationship models, editable subcategories, or database schema tables for category hierarchies.

### 4.2 Standardized Tags & Tag Hubs (`/tags/[slug]`)
- **Topic Hub Pages**:
  The route `/tags/[slug]` **does not exist** in `src/app/`.
- **Clickable Tag Chips**:
  In `src/app/events/[id]/page.tsx:228-235`:
  ```tsx
  <div className="pt-4 border-t border-slate-100 flex flex-wrap gap-2">
    {event.tags.map((t, idx) => (
      <span
        key={idx}
        className="text-[11px] bg-slate-100 text-slate-700 px-2.5 py-1 rounded-md font-medium"
      >
        #{t}
      </span>
    ))}
  </div>
  ```
  Tags are rendered as static `<span>` elements with no link (`href`) or click handler.
- **Cross-Entity Tagging**:
  - `PostItem` (`src/lib/types.ts:198-223`): Has **no `tags` field**.
  - `Organization` (`src/lib/types.ts:32-56`): Has **no `tags` field**.
  - `CampaignItem` (`src/lib/types.ts:119-146`): Has **no `tags` field**.
- **Normalization & Duplicate Detection**:
  Tags in `src/lib/data.ts:204` are arbitrary strings like `['Artificial Intelligence', 'Hackathon', 'Cash Prize', 'Mentorship']`. There is no slugification, canonical normalization (e.g. `ai` -> `artificial-intelligence`), or duplicate prevention logic.

---

## 5. Requirement R6: Promoter Trust Indicators & Confirmation Workflow

### 5.1 Promoter and Partner Representation
- The concept of "promoter" does not exist anywhere in the code. A search for `promoter` across `src/` yielded **0 matches**.
- R6 specifies 6 promoter types:
  1. `Event promoter`
  2. `Media partner`
  3. `Community partner`
  4. `Sponsor`
  5. `Venue partner`
  6. `Academic partner`
- None of these partner types or structures exist in `src/lib/types.ts`, `src/lib/store.ts`, or `src/supabase/schema.sql`.

### 5.2 Two-Way Confirmation Workflow
- Status workflow (`CONFIRMED`, `UNCONFIRMED`, `REJECTED`): **NOT IMPLEMENTED**.
- There is no invitation data model, no invitation sending logic, and no response handling.
- The only related UI element is in `src/app/messages/page.tsx:250-258`, which contains a static mockup of collaboration inquiries where clicking "Accept Partnership" executes `alert('Collaboration agreement accepted!')` and "Decline" does nothing.
- Notification alerts for invited partners:
  `src/app/notifications/page.tsx:20-61` uses a hardcoded array of 4 static notifications (`Registration Confirmed`, `Donation Receipt Generated`, `Leave a Verified Participant Review`, `Institutional Badge Status: Verified`). It has no state backing, no partnership notification triggers, and no dynamic updates.

### 5.3 Event Trust Information Panel
- On `src/app/events/[id]/page.tsx`, there is only:
  1. A small organizer chip with `isOrganizerVerified` (lines 124-129).
  2. An "About the Organizer" sidebar card (lines 297-317) with hardcoded text.
- **Missing Elements**:
  - Verification credentials breakdown (letterhead issue date, institution registrar status).
  - Promoter & Partner roster with confirmed vs unconfirmed status badges.
  - History of documented past event journals and completion track record.
  - Transparent dispute/flagging indicators.

---

## 6. Requirement R7: Expanded Profile Customization & Privacy Controls

### 6.1 Route Structure & Missing `/profile` Root Route
- Directory `src/app/profile/` contains only `[id]/page.tsx`.
- **There is no `src/app/profile/page.tsx`**. If an authenticated user navigates directly to `/profile`, Next.js responds with a **404 Not Found**.
- In `src/components/layout/Header.tsx:98` and `src/components/layout/Sidebar.tsx:58`, navigation to profile is manually wired to `/profile/${activePersona.id}`.

### 6.2 Profile Page & Edit Modal
In `src/app/profile/[id]/page.tsx:100-106`:
```tsx
<Link
  href="/settings"
  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-semibold border border-slate-200 transition-colors"
>
  Edit Profile
</Link>
```
There is **no in-place edit modal** on `/profile/[id]`. The button redirects the user to `/settings`.

### 6.3 Settings Page Form Mutation Breakdown
In `src/app/settings/page.tsx:19-29`:
```tsx
const [name, setName] = useState(activePersona.name);
const [bio, setBio] = useState(activePersona.bio);
const [emailNotifs, setEmailNotifs] = useState(true);
const [publicProfile, setPublicProfile] = useState(true);
const [savedSuccess, setSavedSuccess] = useState(false);

const handleSave = (e: React.FormEvent) => {
  e.preventDefault();
  setSavedSuccess(true);
  setTimeout(() => setSavedSuccess(false), 2500);
};
```
**Critical Defect**: `handleSave` only sets a local state flag `savedSuccess = true`. It **never calls any action in `useOrganiceStore`**, nor does it persist changes. Re-navigating to `/profile/[id]` shows the old, unmodified persona data.

### 6.4 Missing & Incomplete Profile Attributes
| Attribute | Required Behavior (R7) | Current Codebase State |
|---|---|---|
| **Avatar** | File upload (FileReader / Data URL / drag-and-drop) with instant preview and persistence | Read-only static image string (`persona.avatar`). No upload button, input, or handler. |
| **Cover Photo** | Custom cover photo upload / selection | Hardcoded static gradient `bg-gradient-to-r from-slate-800 via-slate-900 to-emerald-950` (`src/app/profile/[id]/page.tsx:51`). No cover field exists in `Persona` or `profiles` table. |
| **Bio** | Editable bio text with character counter | Textarea in `/settings`, but edits are discarded upon submit. |
| **Institution Affiliation** | Institution selection/suggestion with clear distinction between self-reported and verified | Read-only text string `persona.institutionAffiliation`. No institution selector or suggestion dropdown. Always displays a static "Verified Campus Email" badge (`src/app/profile/[id]/page.tsx:127`). |
| **Academic Year** | Selectable academic year (e.g. Freshman, Sophomore, Junior, Senior, Graduate, Alumni) | **Completely absent** from `Persona`, `profiles` table, `/settings`, and `/profile`. |
| **Skills** | Tag-based skill list with add/remove chips | **Completely absent** from `Persona`, `profiles` table, `/settings`, and `/profile`. |
| **Social Links** | GitHub, LinkedIn, Website, X profile links | Only exists on `Organization.socialLinks`. Not present on `Persona` or user profile schema. |
| **Event Preferences** | Selectable category & format preferences | **Completely absent**. |
| **Field Visibility** | Granular per-field visibility (`PUBLIC`, `CONNECTIONS_ONLY`, `PRIVATE`) | Only a single generic checkbox `publicProfile` in `/settings` that is never persisted or evaluated. |

---

## 7. PostgreSQL Database Schema (`schema.sql`) Audit

In `src/supabase/schema.sql`, tables exist for:
1. `profiles`
2. `organizations`
3. `org_memberships`
4. `verification_applications`
5. `events`
6. `event_registrations`
7. `event_reviews`
8. `fundraising_campaigns`
9. `donations`
10. `financial_records`

### Crucial Database Tables Missing for R3 - R7:
1. **Missing for R3 (Feed)**:
   - `posts` table (author, content, type, event_id, campaign_id, media_urls, letterhead_org_id, created_at).
   - `post_reactions` table (post_id, user_id, reaction_type).
   - `post_comments` table (post_id, user_id, parent_comment_id for nested replies, content).
   - `post_bookmarks` table (user_id, post_id).
2. **Missing for R4 (Event Journals)**:
   - `event_journals` table (id, event_id, organization_id, title, summary, editorial_story, photo_gallery, attendee_count, milestones, sponsors, lessons_learned, published_at, status).
3. **Missing for R5 (Categories & Tags)**:
   - `categories` table (id, name, slug, parent_id for multi-level hierarchy, icon).
   - `tags` table (id, name, slug, usage_count, is_verified).
   - `entity_tags` table (entity_type, entity_id, tag_id).
4. **Missing for R6 (Promoters & Partnerships)**:
   - `event_promoters` table (id, event_id, partner_organization_id, promoter_type, status [`CONFIRMED`, `UNCONFIRMED`, `REJECTED`], invited_at, responded_at).
   - `notifications` table (id, user_id, type, title, body, link, is_read, created_at).
5. **Missing for R7 (Profile Customization)**:
   - `profiles` table lacks columns: `cover_url`, `academic_year`, `skills TEXT[]`, `social_links JSONB`, `event_preferences TEXT[]`, and `field_visibility JSONB` (e.g. `{ email: 'PRIVATE', institution: 'PUBLIC', skills: 'CONNECTIONS_ONLY' }`).

---

## 8. Exact File Evidence Index

| Area | File Path | Line Range | Key Code Snippet / Evidence |
|---|---|---|---|
| R3 | `src/lib/types.ts` | 198–223 | `PostItem` interface with flat `comments`, missing `GENERAL`, `COMPETITION`, and bookmark status. |
| R3 | `src/app/feed/page.tsx` | 39, 134–144 | Composer type dropdown with hardcoded 4 options. |
| R3 | `src/app/feed/page.tsx` | 146–152 | Unwired `ImageIcon` `<button>` with no file input or click handler. |
| R3 | `src/lib/store.ts` | 222–236 | Hardcoded identity assignment preventing personal publishing for org leaders. |
| R3 | `src/app/feed/page.tsx` | 303–312 | Placeholder `Share2` and `Bookmark` buttons with zero event handlers. |
| R4 | `src/app/events/page.tsx` | 87–93 | "Publish an Event" link pointing to `/dashboard/org`, which lacks event publishing features. |
| R4 | `src/lib/store.ts` | 43–45 | `registerForEvent` is the only event action; missing `createEvent` and journal actions. |
| R4 | Entire `src/app` | N/A | `/journals/[id]` does not exist anywhere. |
| R5 | `src/lib/types.ts` | 58–66 | `EventCategory` is a flat 8-item union missing standard domains. |
| R5 | `src/app/events/[id]/page.tsx` | 228–235 | Unclickable tag chips rendered as static `<span>#{t}</span>`. |
| R5 | Entire `src/app` | N/A | `/tags/[slug]` does not exist anywhere. |
| R6 | Entire `src/` | N/A | 0 occurrences of word `promoter` in codebase. |
| R6 | `src/app/messages/page.tsx` | 250–258 | Mockup partnership buttons triggering browser `alert()`. |
| R6 | `src/app/notifications/page.tsx` | 20–61 | Static in-component array of 4 notifications with zero state management. |
| R7 | `src/app/profile/` | N/A | Missing root `page.tsx` (only `[id]/page.tsx` exists). |
| R7 | `src/app/profile/[id]/page.tsx` | 100–106 | "Edit Profile" button redirects to `/settings`; no edit modal. |
| R7 | `src/app/settings/page.tsx` | 25–29 | `handleSave` sets local boolean and performs no store update. |
| R7 | Entire `src/` | N/A | 0 occurrences of `FileReader` or `<input type="file">`. |
| Schema | `src/supabase/schema.sql` | 1–200 | Missing `posts`, `post_reactions`, `post_comments`, `event_journals`, `categories`, `tags`, `event_promoters`, `notifications`. |

---

## 9. Recommendations for Downstream Builders

1. **State Persistence (`store.ts`)**:
   - Wrap `OrganiceStore` in Zustand `persist` middleware with `localStorage` fallback to preserve posts, journals, tags, and profile modifications across reloads.
2. **Unified Feed Post Model**:
   - Extend `PostItem['type']` to include `'GENERAL' | 'ANNOUNCEMENT' | 'EVENT' | 'JOURNAL' | 'COMPETITION' | 'CAMPAIGN'`.
   - Add `authorIdentity: 'PERSONAL' | 'ORGANIZATION'` with an explicit composer toggle.
   - Implement `editPost`, `deletePost`, `reactToPost(postId, reactionType)`, and nested `addComment(postId, content, parentCommentId?)`.
3. **Event Journals System (`/journals/[id]`)**:
   - Implement `EventJournal` model with editorial story, gallery images, milestones, sponsors, turnout metrics, and lessons learned.
   - Add journal creation wizard in `/dashboard/org` or on concluded event details.
   - Create `/journals/[id]/page.tsx` with high-end editorial layout.
4. **Hierarchical Categories & Tag Hubs (`/tags/[slug]`)**:
   - Define canonical categories: `Technology`, `Sports`, `Arts & Creativity`, `Academic`, `Business`, `Social Impact`, `General` with subcategories.
   - Create `/tags/[slug]/page.tsx` topic hub displaying linked events, organizations, posts, and journals.
   - Convert all `#{t}` spans into clickable `<Link href={'/tags/' + slugify(t)}>` chips.
5. **Promoter Trust Panel & Workflow**:
   - Add `PromoterPartner` model on `EventItem` with promoter type and status (`CONFIRMED`, `UNCONFIRMED`, `REJECTED`).
   - Implement Event Trust Information Panel on `/events/[id]`.
   - Add interactive invitation confirmation cards in `/notifications` and `/messages`.
6. **Profile Customization & Client File Uploads**:
   - Add root route `/profile/page.tsx` redirecting to active persona.
   - Implement profile edit modal on `/profile/[id]` with client-side `FileReader` image upload for avatar and cover photo.
   - Add fields for academic year, skills, social links, event preferences, and field-level visibility (`PUBLIC`, `CONNECTIONS_ONLY`, `PRIVATE`).
   - Fix `handleSave` in `/settings` to mutate store state.
