# Survey Report: Data Stores, State Management, Persistence & File Uploads

**Document Date**: 2026-10-23T14:31:00Z  
**Investigator**: `explorer_survey_2` (Teamwork Explorer)  
**Workspace**: `c:\Users\LENOVO\Downloads\Organice`  
**Reference Requirement**: `ORIGINAL_REQUEST.md` (R1 – R8)

---

## 1. Executive Summary

Organice currently runs on a high-fidelity demonstrative engine driven by a single centralized in-memory Zustand store (`src/lib/store.ts`) seeded with static records (`src/lib/data.ts`). 

While the demonstrative UI features rich domain concepts (event listings, verification workflows, fundraising campaigns, and community posts), the underlying state architecture exhibits three critical gaps against production requirements:
1. **Zero Browser Persistence**: The Zustand store uses no persistence middleware (`persist` is neither imported nor attached). Any user interaction (post creation, liking, commenting, event registration, review submission, donation submission, verification submission, or persona switching) is wiped upon page reload.
2. **No Real File Upload Processing**: All images, avatars, documents, and payment receipts are static strings (predominantly Unsplash URLs and dummy filenames). File input buttons across `/feed`, `/settings`, and `/verification` are decorative and non-functional.
3. **Data Model Deficits**: Crucial R1–R8 entities—specifically Event Journals (`EventJournal` for R4), Promoter Invitations & Trust Indicators (R6), Hierarchical Categories & Tag Hubs (R5), Granular Profile Customization & Privacy Settings (R7), and Facebook-style Post Lifecycle & Nested Comments (R3)—are absent from both TypeScript domain interfaces (`src/lib/types.ts`) and the Supabase PostgreSQL schema (`src/supabase/schema.sql`). Furthermore, demo tools (`PersonaSwitcher` and `/launch` navigation) leak into all production routes.

---

## 2. Current Zustand Store Architecture

### 2.1 Store Definition & Location
- **File Location**: `src/lib/store.ts` (Lines 1–468).
- **Store Instance**: `export const useOrganiceStore = create<OrganiceStore>((set, get) => ({ ... }))` (Line 89).
- **Zustand Version**: `^4.5.5` installed in `package.json` (Line 27).
- No secondary stores or React contexts exist in `src/store/`, `src/context/`, or `src/features/`.

### 2.2 Existing State Slices
The `OrganiceStore` interface (Lines 25–87 in `src/lib/store.ts`) defines 11 top-level state slices:

| Slice Name | Type | Initial Source | Current Actions Implemented |
| :--- | :--- | :--- | :--- |
| `activePersona` | `Persona` | `INITIAL_PERSONAS[0]` (`src/lib/data.ts:12`) | `setActivePersona(personaId)` |
| `personas` | `Persona[]` | `INITIAL_PERSONAS` (5 seed personas) | *None* (read-only) |
| `organizations` | `Organization[]` | `INITIAL_ORGANIZATIONS` (4 seed orgs) | Updated during `addReview`, `submitVerification`, `adjudicateVerification` |
| `events` | `EventItem[]` | `INITIAL_EVENTS` (4 seed events) | `registerForEvent(eventId)` |
| `campaigns` | `CampaignItem[]` | `INITIAL_CAMPAIGNS` (2 seed campaigns) | Updated during `submitDonation`, `reconcileDonation` |
| `donations` | `DonationRecord[]` | Hardcoded array in `store.ts:95-135` | `submitDonation(data)`, `reconcileDonation(id, status)` |
| `financialRecords` | `FinancialRecord[]` | `INITIAL_FINANCIAL_RECORDS` | `addFinancialRecord(record)`, updated via `reconcileDonation` |
| `verificationApplications` | `VerificationApplication[]` | `INITIAL_VERIFICATION_APPLICATIONS` | `submitVerification(data)`, `adjudicateVerification(id, status, notes)` |
| `posts` | `PostItem[]` | `INITIAL_POSTS` (3 seed posts) | `createPost(content, type, mediaUrls?, eventId?, campaignId?)`, `likePost(postId)`, `addComment(postId, text)` |
| `reviews` | `ReviewItem[]` | `INITIAL_REVIEWS` (2 seed reviews) | `addReview(reviewData)` |
| `isCopilotOpen` | `boolean` | `false` | `toggleCopilot()`, `setCopilotOpen(open)` |

### 2.3 Initial Data Seeding (`src/lib/data.ts`)
- Contains 566 lines of curated demonstrative data:
  * 5 personas: Sarah Chen (`GENERAL_USER`), David Prasetyo (`ORG_OWNER`), Maya Lin (`TREASURER`), Dr. Bambang Sudiro (`INSTITUTION_ADMIN`), Alex Rivera (`PLATFORM_ADMIN`).
  * 4 organizations: Tech Innovators Nusantara, Green Earth Student Action, Nusantara Robotics Society, Creative Lens Media Collective.
  * 4 events: HackFest 2026, Olympiad Math & Data Science, Mangrove Restoration, Nusantara Fest.
  * 2 campaigns: RoboCup Autonomous Rover, Mangrove Seedlings.
  * 5 financial ledger records, 2 verification applications, 3 community posts, 2 participant reviews.

---

## 3. Hydration, Persistence & Reload Behavior

### 3.1 What Happens on Browser Reload
- **Current Observation**: In `src/lib/store.ts:89`, `create<OrganiceStore>()` is invoked without middleware:
  ```ts
  // src/lib/store.ts:89
  export const useOrganiceStore = create<OrganiceStore>((set, get) => ({
    activePersona: INITIAL_PERSONAS[0],
    personas: INITIAL_PERSONAS,
    // ...
  }));
  ```
- **Consequence**: Zustand state resides entirely in the JavaScript memory heap. When a user creates a post on `/feed`, registers for an event on `/events/[id]`, logs a manual donation on `/fundraising/[id]`, or submits verification credentials on `/verification`, the state reflects locally. However, upon pressing `F5` / browser reload, the store re-instantiates from `src/lib/data.ts`. All user edits and new records disappear completely.

### 3.2 Dual-Mode Persistence Architecture per R1
Requirement R1 mandates:
> *"Implement dual-mode persistence: Zustand store with localStorage/IndexedDB auto-hydration for robust local/offline persistence across page refreshes, plus live PostgreSQL synchronization when Supabase environment variables are provided."*

#### Mode A: LocalStorage / IndexedDB Auto-Hydration
Zustand 4.5.5 provides `persist` and `createJSONStorage` from `zustand/middleware`:
```ts
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export const useOrganiceStore = create<OrganiceStore>()(
  persist(
    (set, get) => ({
      // initial state & actions...
    }),
    {
      name: 'organice-store-v2',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        activePersona: state.activePersona,
        personas: state.personas,
        organizations: state.organizations,
        events: state.events,
        campaigns: state.campaigns,
        donations: state.donations,
        financialRecords: state.financialRecords,
        verificationApplications: state.verificationApplications,
        posts: state.posts,
        reviews: state.reviews,
        journals: state.journals,
        promoterInvitations: state.promoterInvitations,
        tags: state.tags,
        categories: state.categories,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);
```

#### Prevention of Next.js 14 SSR Hydration Mismatch
Because Next.js 14 App Router renders on the server and hydrates on the client, reading persisted state directly in component render paths causes:
`Error: Text content does not match server-rendered HTML.`

To guarantee zero hydration mismatch errors:
1. Maintain a `hasHydrated: boolean` flag in the store slice.
2. Implement a safe selector hook `useHydratedStore`:
   ```ts
   // src/lib/useHydratedStore.ts
   import { useEffect, useState } from 'react';
   import { useOrganiceStore } from './store';

   export function useHydratedStore<T>(selector: (state: any) => T, defaultValue: T): T {
     const result = useOrganiceStore(selector);
     const [hydrated, setHydrated] = useState(false);

     useEffect(() => {
       setHydrated(true);
     }, []);

     return hydrated ? result : defaultValue;
   }
   ```
   Or have components render a consistent skeleton/fallback until `hasHydrated` is `true`.

#### Mode B: Optional Live Supabase PostgreSQL Sync
`src/lib/supabase.ts` already implements helper checks:
```ts
// src/lib/supabase.ts:3-8
export const isLiveSupabaseConfigured = (): boolean => {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
};
```
When configured:
1. On initial mount / hydration, the store executes a non-blocking pull of records from PostgreSQL tables (`profiles`, `events`, `posts`, `organizations`, `event_journals`, `event_promoters`) using `@supabase/supabase-js` (or lightweight fetch API).
2. On mutations (`createPost`, `createEvent`, `updateProfile`, `submitDonation`, etc.), the store performs an optimistic update locally + background write to Supabase. If the remote request fails, the local state remains intact and alerts the user gracefully.
3. When `isLiveSupabaseConfigured()` is false, the app runs 100% locally with zero errors, zero console warnings, and zero external network calls.

---

## 4. File Upload Handling & Media Infrastructure

### 4.1 Current File Upload Architecture (Deficits)
Direct examination of current components reveals no functional file ingestion:

1. **Verification Document Submission (`src/app/verification/page.tsx:303-317`)**:
   ```tsx
   {/* Document Upload Card */}
   <div>
     <label className="block text-xs font-semibold text-slate-700 mb-1">
       Official Letterhead Proof (PDF / High-Res Image)
     </label>
     <div className="border-2 border-dashed border-slate-300 rounded-xl p-5 text-center bg-slate-50/50 hover:bg-slate-50 transition-colors">
       <FileText className="w-8 h-8 text-slate-400 mx-auto mb-2" />
       <p className="text-xs font-semibold text-slate-800">
         Attached file: {fileName}
       </p>
       <p className="text-[10px] text-slate-400 mt-0.5">
         Must include institutional header, dean/advisor signature, and official seal
       </p>
     </div>
   </div>
   ```
   *Evidence*: `fileName` is hardcoded to `'Surat_Keputusan_Dekan_2026.pdf'` (Line 41). The submit handler sends `letterheadDocumentUrl: 'https://images.unsplash.com/photo-1586281380349-632531db7ed4?w=800&fit=crop'` (Lines 56–58). There is no `<input type="file">`, no drop listener, and no `FileReader`.

2. **Feed Post Composer (`src/app/feed/page.tsx:145-151`)**:
   ```tsx
   <button
     type="button"
     className="p-1.5 text-slate-400 hover:text-slate-600 rounded hover:bg-slate-100"
     title="Attach Image"
   >
     <ImageIcon className="w-4 h-4" />
   </button>
   ```
   *Evidence*: The button is purely decorative with no `onClick` handler. `handlePostSubmit` calls `createPost(composerText, composerType)` without any media attachment.

3. **QRIS / Bank Donation Checkout (`src/app/fundraising/[id]/page.tsx:491-497`)**:
   *Evidence*: Receipt proof is a text input field `<input type="text" value={receiptUrl} placeholder="https://..." />` which defaults to `'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?w=600&fit=crop'`.

4. **Settings & Profile Customization (`src/app/settings/page.tsx:1-142`)**:
   *Evidence*: No avatar or cover photo upload exists. `handleSave` only sets a 2.5s timer for `savedSuccess` without altering any store state.

5. **Event Poster Upload (`src/app/dashboard/org/page.tsx`)**:
   *Evidence*: No event creation modal or poster uploader exists.

### 4.2 Client-Side File Upload Implementation Blueprint
To satisfy R1 without requiring cloud storage (AWS S3, Cloudinary, or Supabase Storage bucket credentials):

#### 1. Reusable File Upload Component (`src/components/ui/FileUpload.tsx`)
Features:
- Dual activation: Drag-and-drop target zone + click-to-browse via hidden `<input type="file" />`.
- MIME type filtering: `image/png, image/jpeg, image/webp, image/gif` (plus `application/pdf` for verification letterhead).
- Size constraints: Configurable max file size (default 5MB).
- Visual feedback: Drag-hover border pulse, file name, byte size badge, thumbnail preview, and "Remove/Replace" button.

#### 2. Canvas-Based Client-Side Image Resizing & Compression
*Crucial Architecture Detail*: Browser `localStorage` has a strict quota (~5MB to 10MB per origin). Storing an uncompressed 4MB base64 string directly in `localStorage` will trigger `QuotaExceededError`.
- Solution: When a user selects or drops an image, use an offscreen HTML5 `<canvas>` to downscale high-resolution images to max dimensions (e.g., 1200x1200px) and export as compressed JPEG (`quality = 0.82`) or WebP Data URL:
  ```ts
  export async function fileToOptimizedDataUrl(file: File, maxDim = 1200, quality = 0.82): Promise<string> {
    if (file.type === 'application/pdf') {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
    }

    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.onerror = reject;
        img.src = e.target?.result as string;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }
  ```
  *Result*: A 4MB camera photo compresses to ~60KB–120KB. Over 40 images can comfortably reside in `localStorage` alongside all other application state without hitting browser storage caps.

---

## 5. Data Models, Schemas & Missing Fields Analysis

### 5.1 User / Profile Model (R7)
- **Current TypeScript Interface (`src/lib/types.ts:11-23`)**:
  ```ts
  export interface Persona {
    id: string;
    name: string;
    handle: string;
    role: Role;
    roleTitle: string;
    avatar: string;
    email: string;
    bio: string;
    organizationId?: string;
    organizationName?: string;
    institutionAffiliation?: string;
  }
  ```
- **Fields Missing for R7**:
  * `coverPhoto?: string;` (Hero banner display)
  * `academicYear?: string;` (e.g., "Class of 2026", "Undergraduate Year 3")
  * `skills?: string[];` (e.g., `['React', 'UI/UX Design', 'Robotics']`)
  * `socialLinks?: { github?: string; linkedin?: string; instagram?: string; website?: string; x?: string; };`
  * `eventPreferences?: string[];` (e.g., `['Hackathons', 'Workshops', 'Volunteering']`)
  * `isInstitutionVerified: boolean;` (Distinguishes verified university affiliation from self-reported name per R7)
  * `fieldVisibility?: { email: 'PUBLIC' | 'CONNECTIONS' | 'PRIVATE'; bio: 'PUBLIC' | 'CONNECTIONS' | 'PRIVATE'; skills: 'PUBLIC' | 'CONNECTIONS' | 'PRIVATE'; attendedEvents: 'PUBLIC' | 'CONNECTIONS' | 'PRIVATE'; };`
  * `bookmarks?: { posts: string[]; events: string[]; organizations: string[]; };`
  * `connections?: string[];` (User IDs for connection network checks)
- **Store Actions Missing**:
  * `updateProfile(userId: string, updates: Partial<Persona>): void`
  * `toggleBookmark(type: 'post' | 'event' | 'org', targetId: string): void`

### 5.2 Social Feed, Posts & Post Lifecycle (R3)
- **Current TypeScript Interface (`src/lib/types.ts:198-223`)**:
  ```ts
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
- **Fields & Types Missing for R3**:
  * `type`: Needs to support the 5 formats required by R3:
    `'GENERAL' | 'EVENT_ANNOUNCEMENT' | 'EVENT_JOURNAL' | 'COMPETITION' | 'FUNDRAISING'` (or compatible mapping).
  * `authorType: 'INDIVIDUAL' | 'ORGANIZATION';` (R3 Identity Toggle: allows authorized leaders to post either as themselves or under the club letterhead).
  * `organizationId?: string;`
  * `journalId?: string;` (Link to Event Journal retrospectives).
  * `reactions?: { [reactionType: string]: number };` (e.g., `like`, `love`, `insightful`, `celebrate`).
  * `userReaction?: string;` (Current user's active reaction).
  * `isBookmarked?: boolean;`
  * **Nested Comments**: Currently comments is a flat list without author ID or hierarchy. Needs:
    ```ts
    export interface CommentItem {
      id: string;
      postId: string;
      authorId: string;
      authorName: string;
      authorAvatar: string;
      content: string;
      createdAt: string;
      parentId?: string; // Links reply to parent comment
      replies?: CommentItem[];
      likes?: number;
      isLiked?: boolean;
    }
    ```
- **Store Actions Missing**:
  * `editPost(postId: string, content: string, mediaUrls?: string[]): void`
  * `deletePost(postId: string): void`
  * `reactToPost(postId: string, reactionType: string): void`
  * `addCommentReply(postId: string, parentCommentId: string, content: string): void`
  * `deleteComment(postId: string, commentId: string): void`
  * `togglePostBookmark(postId: string): void`
  * `sharePost(postId: string): void`

### 5.3 Events, Journals & Retrospectives (R4)
- **Current Event Interface (`src/lib/types.ts:68-90`)**:
  `EventItem` has `id`, `title`, `slug`, `posterUrl`, `organizerId`, `category`, `description`, `date`, `time`, `location`, `fee`, `registeredCount`, `tags`.
- **Missing in `EventItem`**:
  * `status: 'UPCOMING' | 'ONGOING' | 'COMPLETED' | 'CANCELLED';` (Necessary to link journals to completed events).
  * `journalId?: string;` (Bidirectional link to published journal).
  * `promoters?: EventPromoterInvitation[];` (Linked trust indicators).
- **Missing Model: `EventJournal` (Completely absent from codebase)**:
  ```ts
  export interface EventJournal {
    id: string;
    eventId: string;
    eventTitle: string;
    eventDate: string;
    organizationId: string;
    organizationName: string;
    organizationLogo: string;
    title: string;
    slug: string;
    summary: string;
    content: string; // Markdown / formatted retrospective narrative
    status: 'DRAFT' | 'PUBLISHED';
    publishedAt?: string;
    createdAt: string;
    updatedAt: string;
    authorId: string;
    authorName: string;
    coverImage: string;
    galleryImages: string[];
    metrics: {
      attendeesCount: number;
      satisfactionScore?: number; // e.g. 4.9
      fundsRaised?: number;
      projectsSubmitted?: number;
      volunteersCount?: number;
    };
    milestones: {
      timeOrDate: string;
      title: string;
      description: string;
    }[];
    sponsors: {
      name: string;
      logo?: string;
      tier: string;
    }[];
    lessonsLearned: string[];
    aiRecap?: string;
  }
  ```
- **Store Actions Missing**:
  * `createEvent(event: Omit<EventItem, 'id' | 'registeredCount' | 'registeredUserIds'>): EventItem`
  * `createJournal(journal: Omit<EventJournal, 'id' | 'createdAt' | 'updatedAt'>): EventJournal`
  * `updateJournal(journalId: string, updates: Partial<EventJournal>): void`
  * `publishJournal(journalId: string): void`
  * `deleteJournal(journalId: string): void`

### 5.4 Categories & Standardized Tags (R5)
- **Current State**: Hardcoded union `EventCategory` (`COMPETITION` | `CONCERT` | `ACADEMIC` | `SPORTS` | `VOLUNTEER` | `WORKSHOP` | `COMMUNITY` | `RECRUITMENT`) in `src/lib/types.ts:58-67`. Tags are merely loose `string[]` arrays on events.
- **Missing Models for R5**:
  ```ts
  export interface CategoryDefinition {
    id: string;
    name: string; // Technology, Sports, Arts & Creativity, Academic, Business, Social Impact, General
    slug: string;
    description: string;
    icon: string;
    subcategories: {
      id: string;
      name: string;
      slug: string;
      description?: string;
    }[];
  }

  export interface TagDefinition {
    id: string;
    name: string;
    slug: string;
    categorySlug: string;
    isStandard: boolean; // Standard platform tag vs org-proposed custom tag
    proposedByOrgId?: string;
    usageCount: number;
    description?: string;
  }
  ```
- **Store Actions Missing**:
  * `proposeTag(name: string, categorySlug: string, orgId?: string): TagDefinition`
  * `normalizeTag(name: string): string`

### 5.5 Promoters, Partners & Confirmation Workflow (R6)
- **Current State**: Non-existent in the repo.
- **Missing Models for R6**:
  ```ts
  export type PromoterType =
    | 'EVENT_PROMOTER'
    | 'MEDIA_PARTNER'
    | 'COMMUNITY_PARTNER'
    | 'SPONSOR'
    | 'VENUE_PARTNER'
    | 'ACADEMIC_PARTNER';

  export type PromoterStatus = 'CONFIRMED' | 'UNCONFIRMED' | 'REJECTED';

  export interface EventPromoterInvitation {
    id: string;
    eventId: string;
    eventTitle: string;
    organizationId: string; // The event host organization
    partnerId?: string;     // Profile ID or Org ID invited
    partnerName: string;
    partnerLogo?: string;
    partnerWebsite?: string;
    type: PromoterType;
    status: PromoterStatus;
    invitedAt: string;
    respondedAt?: string;
    responseNotes?: string;
  }
  ```
- **Store Actions Missing**:
  * `invitePromoter(invitation: Omit<EventPromoterInvitation, 'id' | 'status' | 'invitedAt'>): void`
  * `respondPromoterInvitation(invitationId: string, status: 'CONFIRMED' | 'REJECTED', notes?: string): void`

---

## 6. Supabase PostgreSQL Schema & Migrations Audit

### 6.1 Existing Database Assets
- `src/supabase/schema.sql` (200 lines) and identical initial migration `supabase/migrations/20261023_000001_initial_schema.sql`.
- Currently defines 10 tables:
  1. `public.profiles`
  2. `public.organizations`
  3. `public.org_memberships`
  4. `public.verification_applications`
  5. `public.events`
  6. `public.event_registrations`
  7. `public.event_reviews`
  8. `public.fundraising_campaigns`
  9. `public.donations`
  10. `public.financial_records`

### 6.2 Missing PostgreSQL Tables & Columns
To support R1–R8 when live Supabase is connected:

1. **New Tables Required**:
   - `public.posts` (id, author_id, author_type, organization_id, content, media_urls, post_type, event_id, campaign_id, journal_id, likes_count, comments_count, created_at, updated_at)
   - `public.post_comments` (id, post_id, author_id, parent_id, content, created_at)
   - `public.post_reactions` (post_id, user_id, reaction_type, created_at)
   - `public.post_bookmarks` (user_id, post_id, created_at)
   - `public.event_journals` (id, event_id, organization_id, title, slug, summary, content, status, cover_url, gallery_urls, metrics, milestones, sponsors, lessons_learned, ai_recap, published_at, created_at)
   - `public.event_promoters` (id, event_id, organization_id, partner_id, partner_name, promoter_type, status, invited_at, responded_at)
   - `public.categories` & `public.subcategories`
   - `public.tags` & `public.event_tags`

2. **Column Alterations Required on Existing Tables**:
   - `public.profiles`: Add `cover_url TEXT`, `academic_year TEXT`, `skills TEXT[]`, `social_links JSONB`, `event_preferences TEXT[]`, `is_institution_verified BOOLEAN DEFAULT FALSE`, `field_visibility JSONB`.
   - `public.events`: Add `status TEXT DEFAULT 'UPCOMING'`, `journal_id UUID REFERENCES public.event_journals(id) ON DELETE SET NULL`.

---

## 7. Insta Launch Studio & Demo Controls Isolation (R1)

### 7.1 Current Route Leakage
- In `src/app/layout.tsx:35`:
  ```tsx
  {/* Sticky Global Persona Switcher & RBAC Bar */}
  <PersonaSwitcher />
  ```
  `PersonaSwitcher` is rendered on **every single route** across the entire website (`/feed`, `/events`, `/organizations`, `/profile`, `/verification`).
- In `src/components/layout/Sidebar.tsx:93-96`:
  ```tsx
  {
    name: 'Insta Launch Preview',
    href: '/launch',
    icon: Sparkles,
  },
  ```
  `Insta Launch Preview` is prominently listed in the general application sidebar.

### 7.2 Decoupling Strategy per R1
1. **Remove `PersonaSwitcher` from global `RootLayout`**:
   - Replace the persistent top simulation banner with a session-aware user header in production routes.
   - Restrict the `PersonaSwitcher` bar exclusively to `/launch` and `/preview`, or wrap it behind a discrete "Demo Mode" toggle / floating developer pill that can be collapsed or hidden on public routes.
2. **Remove `/launch` from standard production Sidebar navigation**:
   - Relocate `/launch` access to the footer or a dedicated developer submenu, ensuring standard users see only production platform navigation.

---

## 8. Concrete Implementation Roadmap for Subsequent Builders

### Phase 1: Domain Models & Store Upgrade (`src/lib/types.ts` & `src/lib/store.ts`)
1. Extend `Persona`, `PostItem`, and `EventItem` with all missing fields identified in Section 5.
2. Add `EventJournal`, `EventPromoterInvitation`, `CategoryDefinition`, `TagDefinition`, and `CommentItem` interfaces to `src/lib/types.ts`.
3. Wrap `useOrganiceStore` in `persist` middleware from `zustand/middleware` with `createJSONStorage(() => localStorage)`.
4. Add store actions:
   - Profile: `updateProfile`
   - Posts: `editPost`, `deletePost`, `reactToPost`, `addCommentReply`, `toggleBookmark`, `sharePost`
   - Events: `createEvent`
   - Journals: `createJournal`, `updateJournal`, `publishJournal`, `deleteJournal`
   - Promoters: `invitePromoter`, `respondPromoterInvitation`
   - Tags: `proposeTag`
5. Seed initial mock data in `src/lib/data.ts` for journals, tags, and promoter invitations so initial views have rich demonstrations.

### Phase 2: Client-Side Drag-and-Drop File Upload Component
1. Build `src/components/ui/FileUpload.tsx` with drag-and-drop, file picker, validation, and canvas-based JPEG/WebP compression.
2. Integrate into:
   - `src/app/settings/page.tsx` & `src/app/profile/[id]/page.tsx` (Avatar & Cover)
   - `src/app/feed/page.tsx` (Post attachment uploader)
   - `src/app/events` (Event poster uploader in creation modal)
   - `src/app/journals` (Journal cover & photo gallery uploader)
   - `src/app/verification/page.tsx` (Letterhead PDF/image uploader)
   - `src/app/fundraising/[id]/page.tsx` (Payment proof receipt uploader)

### Phase 3: Supabase Schema Extension
1. Create timestamped forward migration `supabase/migrations/20261023_000002_social_journals_tags_schema.sql`.
2. Add the missing tables (`posts`, `post_comments`, `post_reactions`, `post_bookmarks`, `event_journals`, `event_promoters`, `categories`, `tags`) with appropriate RLS policies.
3. Update `src/supabase/schema.sql` to maintain sync.

### Phase 4: Route Isolation
1. Adjust `src/app/layout.tsx` so `PersonaSwitcher` only renders when on `/launch` or when toggled in preview mode.
2. Remove `Insta Launch Preview` from `Sidebar.tsx` core navigation items.
