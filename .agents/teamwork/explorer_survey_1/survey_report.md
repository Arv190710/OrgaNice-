# Architecture, Routing, Build & Quality Gates Survey Report

**Platform:** Organice — Organization Hub & Social Platform  
**Date:** 2026-10-23  
**Auditor:** explorer_survey_1 (teamwork_preview_explorer)  
**Target Directory:** `c:\Users\LENOVO\Downloads\Organice`

---

## 1. Executive Summary

This survey establishes the complete technical baseline for the Organice platform upgrade across architecture, routing, quality gates, UI/UX design tokens, and existing functional gaps relative to requirements R1 through R8 in `ORIGINAL_REQUEST.md`.

### Core Survey Findings:
1. **Quality Gates Status: 100% PASSING**. `npm run typecheck`, `npm run lint`, `npm run test` (8/8 tests pass), and `npm run build` (20/20 routes generated) all execute with zero errors or warnings.
2. **Test Runner:** Utilizes Node.js built-in native test runner (`node:test` + `node:assert/strict`) targeting `tests/unit/*.test.mjs`. There is no Jest, Vitest, or Playwright dependency.
3. **Missing Routes:** Three critical routes specified in the requirements are absent from `src/app`:
   - `/search` (R2: global search results page with faceted filtering)
   - `/journals/[id]` (R4: event retrospectives & editorial reading experience)
   - `/tags/[slug]` (R5: standardized tag topic hubs)
   - Additionally, `/profile` lacks an index redirect to `/profile/[activePersona.id]`.
4. **Environment & Demo Isolation (R1):** The `PersonaSwitcher` component is currently rendered globally in `src/app/layout.tsx` across all pages. The sidebar embeds a direct link to `Insta Launch Preview` (`/launch`). Per R1, `/launch` and persona controls must be decoupled so production views are pristine.
5. **Persistence & File Uploads (R1):** The Zustand store (`src/lib/store.ts`) operates entirely in-memory without `localStorage` or `IndexedDB` persistence, causing all state modifications (post creation, profile edits, donation reconciliations) to reset on page reload. Real client-side file upload (FileReader / Data URL) is also missing.
6. **Non-functional / Placeholder Controls (R8):** Multiple UI elements are purely decorative or mock alert placeholders (e.g. settings save without store mutation, post composer media attachment button with no handler, admission pass download triggering `alert()`, hardcoded unsplash document URLs).

---

## 2. Root Project Structure, Dependencies & Scripts

### 2.1 File Tree Overview
```
c:\Users\LENOVO\Downloads\Organice\
├── .env.example
├── .env.local
├── .eslintrc.json
├── package.json
├── next.config.js
├── tailwind.config.ts
├── tsconfig.json
├── insta-launch-preview.html
├── scripts/
│   ├── launch.js               # Dev server launcher & browser opener
│   ├── impact-analyzer.mjs     # Architecture verification script
│   └── rollback.mjs            # Rollback utility
├── src/
│   ├── app/                    # Next.js 14 App Router routes & layouts
│   ├── components/             # Reusable UI, layout, ai, and fundraising components
│   ├── features/               # Domain feature modules (auth, events, finance, etc.)
│   ├── lib/                    # Store (Zustand), static data, Supabase client, types
│   └── supabase/               # schema.sql (PostgreSQL tables & RLS)
├── supabase/
│   └── migrations/             # 20261023_000001_initial_schema.sql
└── tests/
    └── unit/                   # Unit test suites (*.test.mjs)
```

### 2.2 Dependencies (`package.json`)
```json
{
  "dependencies": {
    "clsx": "^2.1.1",
    "lucide-react": "^0.451.0",
    "next": "14.2.15",
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "tailwind-merge": "^2.5.3",
    "zustand": "^4.5.5"
  },
  "devDependencies": {
    "@types/node": "^20.16.11",
    "@types/react": "^18.3.11",
    "@types/react-dom": "^18.3.0",
    "autoprefixer": "^10.4.20",
    "eslint": "^8.57.1",
    "eslint-config-next": "^14.2.15",
    "postcss": "^8.4.47",
    "tailwindcss": "^3.4.13",
    "typescript": "^5.6.2"
  }
}
```

### 2.3 Quality Gate Scripts & Verification Results
| Script | Command | Result | Details |
|---|---|---|---|
| `npm run typecheck` | `tsc --noEmit` | **PASS (Exit 0)** | Zero TypeScript type errors across all `.ts` and `.tsx` files. |
| `npm run lint` | `next lint` | **PASS (Exit 0)** | "✔ No ESLint warnings or errors". |
| `npm run test` | `node --test tests/unit/*.test.mjs` | **PASS (Exit 0)** | 3 test suites, 8 unit tests passed in 338ms. |
| `npm run build` | `next build` | **PASS (Exit 0)** | Production build created; 20 client routes and 2 API endpoints compiled. |
| `npm run check` | `npm run typecheck && npm run lint && npm run test && npm run build` | **PASS (Exit 0)** | Full sequential gate execution succeeds. |

### 2.4 Test Runner Details
The project does not use Jest or Vitest. It leverages Node's native test runner (`node:test`) and assertion library (`node:assert/strict`) via ESM files in `tests/unit/`:
- `tests/unit/financial-ledger.test.mjs`: Tests income/expense calculation, gateway vs manual QRIS separation, and campaign percentage.
- `tests/unit/rbac.test.mjs`: Tests the 8 system roles and access control rules for financial ledger and verification reviews.
- `tests/unit/verification.test.mjs`: Tests state transitions (`NOT_VERIFIED`, `PENDING`, `NEEDS_INFO`, `VERIFIED`, `REJECTED`) and badge labels.

---

## 3. Next.js Router Layout & Route Inventory

### 3.1 Existing Routes Inventory
| Path | File Location | Type | Description |
|---|---|---|---|
| `/` | `src/app/page.tsx` | Static | Landing hero, features overview, stats, trust metrics. |
| `/feed` | `src/app/feed/page.tsx` | Static | Multi-column social feed, post composer, recommended side panel. |
| `/events` | `src/app/events/page.tsx` | Static | Event & competition directory, search, category pills, format & fee filters. |
| `/events/[id]` | `src/app/events/[id]/page.tsx` | Dynamic | Event detail, ticket registration, admission pass QR modal, reviews. |
| `/organizations` | `src/app/organizations/page.tsx` | Static | Directory of student clubs, councils, and non-profits. |
| `/org/[slug]` | `src/app/org/[slug]/page.tsx` | Dynamic | Organization public profile, mission, team roster, past initiatives. |
| `/fundraising/[id]` | `src/app/fundraising/[id]/page.tsx` | Dynamic | Transparent campaign view, dual-tracking QRIS/Card donation modal. |
| `/dashboard/finance` | `src/app/dashboard/finance/page.tsx` | Static | Private financial portal for Treasurers & Owners (income, expense, reconciliation). |
| `/dashboard/org` | `src/app/dashboard/org/page.tsx` | Static | Organization leadership dashboard, member roster management, AI proposal draft. |
| `/admin` | `src/app/admin/page.tsx` | Static | Super Admin console for adjudicating verification applications & moderation. |
| `/verification` | `src/app/verification/page.tsx` | Static | Organization letterhead submission and review status center. |
| `/profile/[id]` | `src/app/profile/[id]/page.tsx` | Dynamic | User profile, registered events, verified reviews, campaign contributions. |
| `/login` | `src/app/login/page.tsx` | Static | Quick persona login selector and account creation placeholder. |
| `/messages` | `src/app/messages/page.tsx` | Static | Direct student and organizer messaging & networking. |
| `/notifications` | `src/app/notifications/page.tsx` | Static | Real-time notifications for event approvals, comments, and ledger updates. |
| `/onboarding` | `src/app/onboarding/page.tsx` | Static | Multi-step onboarding for university affiliation and role selection. |
| `/settings` | `src/app/settings/page.tsx` | Static | Personal info editing, privacy toggles, email notification digests. |
| `/launch` | `src/app/launch/page.tsx` | Static | Insta Launch Studio: Instagram 4:5 Carousel, 9:16 Story, Bio Grid, Browser frame. |
| `/preview` | `src/app/preview/page.tsx` | Static | Immediate client-side redirect to `/launch`. |
| `/api/ai` | `src/app/api/ai/route.ts` | Dynamic API | Copilot streaming AI prompt assistant endpoint. |
| `/api/donate` | `src/app/api/donate/route.ts` | Dynamic API | Mock payment gateway webhook endpoint for donation confirmation. |

### 3.2 Missing Routes Required by Specifications
1. **`/search` (Requirement R2)**
   - *Status:* Missing.
   - *Requirement:* Dedicated search results page with category tabs (`All`, `Events`, `Organizations`, `People`, `Posts`, `Journals`, `Fundraising`) and faceted filters.
2. **`/journals/[id]` (Requirement R4)**
   - *Status:* Missing (`src/app/journals` does not exist).
   - *Requirement:* Editorial retrospective reading experience for concluded events with metrics, milestones, photo gallery, sponsors, and AI recap.
3. **`/tags/[slug]` (Requirement R5)**
   - *Status:* Missing (`src/app/tags` does not exist).
   - *Requirement:* Topic hub connecting posts, events, and organizations matching a clicked tag.
4. **`/profile` (Requirement R7)**
   - *Status:* Missing index page. Visiting `/profile` directly results in a 404 because only `src/app/profile/[id]/page.tsx` exists. Needs a redirect to `/profile/[activePersona.id]`.

---

## 4. `/launch` (Insta Launch Studio) & Persona Isolation (R1)

### 4.1 Current Structure of `/launch`
- Located at `src/app/launch/page.tsx` (1,224 lines of code).
- Contains two primary modes:
  1. **Social Campaign Studio (`activeTab === 'social'`):**
     - Subformats: Feed Carousel (4:5 ratio, 4 interactive slides), Story & Reels (9:16 ratio with progress bar and interactive sticker poll), Profile & Bio Grid (3x3 grid, bio highlights).
     - Frame styles: Phone Chassis (Dynamic Island, speaker slit, status bar), Clean borderless, All 4 slides grid.
     - Copy Toolkit: Copy captions, copy hashtags, brand color palette.
  2. **Instant Platform Browser Preview (`activeTab === 'platform'`):**
     - Contains viewport frame switcher (Desktop 100%, Tablet 768px, Mobile 390px).
     - Embedded iframe pointing to local platform routes (`/`, `/feed`, `/events`, `/dashboard/finance`, `/organizations`, `/verification`).

### 4.2 Leakage & Isolation Analysis
In `src/app/layout.tsx`:
```tsx
// Lines 34-35 of src/app/layout.tsx:
{/* Sticky Global Persona Switcher & RBAC Bar */}
<PersonaSwitcher />
```
- **Finding:** `<PersonaSwitcher />` is rendered unconditionally on every single page in the entire application, including public production pages (`/`, `/feed`, `/events`, `/profile/[id]`).
- **Sidebar Leakage:** `src/components/layout/Sidebar.tsx` (lines 92-96) exposes `Insta Launch Preview` (`/launch`) under the general "Explore & Community" sidebar navigation for all users.
- **R1 Requirement:** "Isolate the Insta Launch Studio / Preview (`/launch`) and persona demo controls from core production routes (`/feed`, `/events`, `/organizations`, `/profile`, `/verification`). Dev tools do not leak onto public pages."

### 4.3 Isolation Strategy
1. **Conditionally Render `PersonaSwitcher`:**
   - In `src/app/layout.tsx`, render `<PersonaSwitcher />` only when:
     - On `/launch` or `/preview`
     - OR when an explicit preview parameter is present (e.g., `?demo=true` or stored in a persistent toggle).
   - Core production routes should display a clean, unencumbered top bar.
2. **Sidebar Navigation Clean-Up:**
   - In `src/components/layout/Sidebar.tsx`, remove `Insta Launch Preview` from the standard user navigation list. Expose a subtle link only in `/launch` or when dev/demo controls are activated.

---

## 5. Header, Navigation & Global Search Audit (R2)

### 5.1 Current Header Implementation (`src/components/layout/Header.tsx`)
```tsx
// Lines 16-23 in src/components/layout/Header.tsx:
const [searchQuery, setSearchQuery] = useState('');

const handleSearchSubmit = (e: React.FormEvent) => {
  e.preventDefault();
  if (searchQuery.trim()) {
    router.push(`/events?q=${encodeURIComponent(searchQuery)}`);
  }
};
```
### 5.2 Deficiencies:
1. **No Live Debounced Suggestions:** When typing into the header search input, no dropdown renders suggestions.
2. **Incorrect Route Redirection:** Submitting the form redirects only to `/events?q=...` instead of a unified `/search` route.
3. **Missing `/search` Page:** No dedicated search results page exists in `src/app/search/page.tsx`.

---

## 6. UI/UX Design System, Styling & Non-Functional Elements (R8)

### 6.1 Design Tokens (`tailwind.config.ts`)
- **Aesthetic:** Swiss-minimalist / Clean Editorial.
- **Colors:**
  - `brand`: Emerald scale (`#ECFDF5` to `#064E3B`)
  - `navy`: Deep slate/navy (`#1E293B`, `#0F172A`, `#0A0F1D`)
  - `background`: `#F8FAFC`
  - `surface`: `#FFFFFF`
  - `border.subtle`: `#E2E8F0`
- **Typography:** Sans-serif stack (`Inter`, `-apple-system`, `BlinkMacSystemFont`, `Segoe UI`, `Roboto`).
- **Shadows:** `shadow-subtle` (`0 1px 2px rgba(15,23,42,0.05)`), `shadow-card`, `shadow-elevated`.
- **Icons:** `lucide-react` (v0.451.0).

### 6.2 Audit of Broken / Decorative / Placeholder Elements (Per R8)
1. **Settings Page (`src/app/settings/page.tsx`):**
   - Lines 25-29: `handleSave` sets a local state `savedSuccess = true` without calling any store action! The active persona's name, bio, or preferences are not updated in the Zustand store and are lost on navigation.
   - Missing fields: Cover photo, skills, academic year, social links, event preferences, and granular field visibility controls (R7).
2. **Post Composer Media Attachment (`src/app/feed/page.tsx`):**
   - Line 146: `<button type="button" title="Attach Image"><ImageIcon className="w-4 h-4" /></button>` has no `onClick` handler and no associated `<input type="file">`.
3. **Post Share & Bookmark Buttons (`src/app/feed/page.tsx`):**
   - Lines 303-311: Share button and Bookmark button have no `onClick` handlers or persistence logic.
4. **Digital Ticket Pass Download (`src/app/events/[id]/page.tsx`):**
   - Line 413: `onClick={() => { alert('Admission Pass downloaded to device!'); setTicketModalOpen(false); }}` is a mock browser `alert()` rather than a functional download or interactive pass.
5. **Verification Document Upload (`src/app/verification/page.tsx`):**
   - Line 56-57: Hardcoded `letterheadFileName: 'Surat_Keputusan_Dekan_2026.pdf'` and hardcoded Unsplash URL. No real client-side file reader (FileReader/Data URL) or drag-and-drop mechanism.
6. **User Profile Connect Button (`src/app/profile/[id]/page.tsx`):**
   - Line 81: `onClick={() => setIsConnected(!isConnected)}` toggles a transient local React state; connection status is not stored in Zustand and resets immediately on navigation.
7. **Hardcoded Organizer Link (`src/app/events/[id]/page.tsx`):**
   - Line 312: Organizer card hardcodes `<Link href="/org/tech-innovators">` regardless of which organization actually organized the event.

---

## 7. Data Persistence Architecture Audit (R1)

### 7.1 Current Store State (`src/lib/store.ts`)
- The store uses vanilla `create<OrganiceStore>((set, get) => ({ ... }))`.
- **No Zustand `persist` middleware** is attached.
- All additions (new posts, reviews, donations, verified applications) exist only in memory during the browser session. Refreshing the browser (`F5`) or reopening a tab wipes all user mutations back to `INITIAL_PERSONAS`, `INITIAL_POSTS`, etc.

### 7.2 Supabase Client Status (`src/lib/supabase.ts`)
- `src/lib/supabase.ts` contains only helper functions `isLiveSupabaseConfigured()` and `getSupabaseConfigStatus()`.
- Neither `@supabase/supabase-js` nor a live database client is currently imported or initialized.
- `src/supabase/schema.sql` contains the complete PostgreSQL table schema (profiles, organizations, events, etc.) with RLS policies, ready for live syncing when environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`) are present.

---

## 8. Requirements Traceability Matrix

| Requirement | Area | Existing Implementation Status | Gap / Required Action |
|---|---|---|---|
| **R1** | Persistence & Separation | In-memory Zustand store; `PersonaSwitcher` on all pages. | Add Zustand `persist` (localStorage/IndexedDB auto-hydration); isolate `/launch` and dev bar; add client FileReader for uploads. |
| **R2** | Global Search & Filtering | Search input exists in `Header.tsx` but redirects to `/events?q=...`. | Add debounced live suggestion dropdown to Header; create `/search` page with category tabs and faceted filters. |
| **R3** | Feed & Post Lifecycle | Feed page with basic post composer, likes, and comments. | Add multi-format post options, edit/delete post, nested comment replies, identity toggle (personal vs org). |
| **R4** | Event Journals | None. Event reviews exist in `EventDetailPage`, but no journals. | Create `/journals/[id]` page, journal drafting/publishing modal, linking to completed events. |
| **R5** | Hierarchical Categories & Tags | Flat category strings in `EventItem`; tag strings in events. | Standardize 7-level category hierarchy; create `/tags/[slug]` topic hub; normalize and deduplicate tags. |
| **R6** | Promoter Trust & Confirmation | Basic organizer verified badge. | Implement promoter management (6 promoter types), 2-way confirmation workflow, and Event Trust Information Panel. |
| **R7** | Profile Customization & Privacy | Basic bio and name display in `ProfilePage` and `SettingsPage`. | Add cover photo, institution selector, academic year, skills, social links, granular field privacy (Public, Connections, Private). |
| **R8** | UI/UX & Non-functional Clean-up | Swiss-minimalist foundation with Tailwind & Lucide. | Replace all non-functional placeholder buttons (file upload, ticket download, settings save, share/bookmark) with real logic. |

---

## 9. Recommended Quality Gate Checklist for Implementers

1. **Type Safety:** Ensure any new routes (`/search`, `/journals/[id]`, `/tags/[slug]`, `/profile`) and new store actions pass `npm run typecheck` (`tsc --noEmit`).
2. **Linting:** Avoid any `@next/next/no-img-element` bypasses without justification, unused imports, or `any` types; verify with `npm run lint`.
3. **Unit Tests:** Maintain and expand unit tests in `tests/unit/*.test.mjs` using `node:test` (e.g., adding `search.test.mjs`, `journal.test.mjs`, `tags.test.mjs`); verify with `npm run test`.
4. **Production Build:** Verify all dynamic route parameters (`params.id`, `params.slug`) compile statically or dynamically without SSR hydration errors using `npm run build`.
