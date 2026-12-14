# Handoff Report: Data Stores, State Management, Persistence & File Uploads

**Agent**: `explorer_survey_2` (Explorer)  
**Recipient**: `orchestrator` (`01558a41-1c8e-4c94-a130-10258d0fa734`)  
**Date**: 2026-10-23T14:32:00Z  
**Type**: Hard Handoff (Investigation Complete)

---

## 1. Observation

1. **Zustand Store Location & Middleware**:
   - `src/lib/store.ts:89`: `export const useOrganiceStore = create<OrganiceStore>((set, get) => ({ ... }))`.
   - The store does not use `persist` middleware from `zustand/middleware`.
   - `package.json:27` confirms `zustand: "^4.5.5"` is installed.
   - Slices in `OrganiceStore` (`src/lib/store.ts:25-87`): `activePersona`, `personas`, `organizations`, `events`, `campaigns`, `donations`, `financialRecords`, `verificationApplications`, `posts`, `reviews`, `isCopilotOpen`.
   - Seed data is loaded statically from `src/lib/data.ts:1-566`.

2. **File Upload Handling**:
   - `src/app/verification/page.tsx:41`: `const [fileName, setFileName] = useState('Surat_Keputusan_Dekan_2026.pdf')`.
   - `src/app/verification/page.tsx:56-58`: `letterheadDocumentUrl: 'https://images.unsplash.com/photo-1586281380349-632531db7ed4?w=800&fit=crop'`.
   - `src/app/verification/page.tsx:308-316`: The upload area is a static `div` with text `Attached file: {fileName}`; no `<input type="file">` exists.
   - `src/app/feed/page.tsx:145-150`: The post composer image button `<button title="Attach Image"><ImageIcon className="w-4 h-4" /></button>` has no `onClick` handler.
   - `src/app/fundraising/[id]/page.tsx:491-497`: Receipt proof is a text input `<input type="text" placeholder="https://..." />` falling back to an Unsplash image (line 71).
   - `src/app/settings/page.tsx:25-29`: `handleSave` only sets a 2.5s timer for `savedSuccess`; no store update or avatar/cover upload exists.

3. **Missing Models & Interfaces in `src/lib/types.ts`**:
   - `EventJournal` (R4): Missing completely. No journal interface, no routes, and no store slice.
   - `PromoterInvitation` / `EventPromoter` (R6): Missing completely. No promoter types (`EVENT_PROMOTER`, `MEDIA_PARTNER`, `COMMUNITY_PARTNER`, `SPONSOR`, `VENUE_PARTNER`, `ACADEMIC_PARTNER`) and no status workflow (`CONFIRMED`, `UNCONFIRMED`, `REJECTED`).
   - `CategoryDefinition` & `TagDefinition` (R5): Only a hardcoded string union `EventCategory` exists (`src/lib/types.ts:58-67`). Hierarchical database subcategories and custom tag proposal models are missing.
   - `Persona` (R7): Missing `coverPhoto`, `academicYear`, `skills`, `socialLinks`, `eventPreferences`, `isInstitutionVerified`, `fieldVisibility`, and `bookmarks`.
   - `PostItem` (R3): Missing `authorType` (personal vs organization letterhead), rich reactions (only binary `isLiked`), edit/delete methods, and nested comment replies (`parentId`).

4. **Supabase Schema & Migrations**:
   - `src/supabase/schema.sql` (and `supabase/migrations/20261023_000001_initial_schema.sql`) defines 10 tables: `profiles`, `organizations`, `org_memberships`, `verification_applications`, `events`, `event_registrations`, `event_reviews`, `fundraising_campaigns`, `donations`, `financial_records`.
   - The tables `posts`, `post_comments`, `post_reactions`, `post_bookmarks`, `event_journals`, `event_promoters`, `categories`, `subcategories`, and `tags` do NOT exist in the database schema.
   - `src/lib/supabase.ts:3-8`: Contains `isLiveSupabaseConfigured()`, but `@supabase/supabase-js` is not installed or imported.

5. **Demo UI Leakage**:
   - `src/app/layout.tsx:35`: `<PersonaSwitcher />` is rendered unconditionally in `RootLayout`, displaying the RBAC simulation bar on all production routes.
   - `src/components/layout/Sidebar.tsx:93-96`: `Insta Launch Preview` (`/launch`) is listed in general navigation.

6. **Tool Executions & Quality Gates**:
   - `npm run test` passed (8 tests in `financial-ledger.test.mjs`, `rbac.test.mjs`, `verification.test.mjs`).
   - `npm run typecheck` passed cleanly (`tsc --noEmit`).

---

## 2. Logic Chain

1. From Observation 1, because `create<OrganiceStore>` lacks `persist` middleware, any mutation updates only the JavaScript heap. Therefore, any state changes (posts created, comments, registrations, donations) are purged upon browser refresh.
2. To satisfy R1 while avoiding Next.js 14 SSR hydration mismatches, Zustand's `persist` middleware must be added with `createJSONStorage(() => localStorage)` and a `hasHydrated` flag/hook pattern.
3. From Observation 2, because file uploads currently rely on static strings and decorative buttons, users cannot upload images or documents. Implementing real file uploads per R1 requires a drag-and-drop component utilizing `FileReader.readAsDataURL()`.
4. Storing raw multi-megabyte base64 strings in `localStorage` would rapidly trigger `QuotaExceededError` (~5MB limit). Downscaling images using an offscreen HTML5 canvas to max dimensions 1200px at 0.82 JPEG/WebP quality shrinks photos from ~4MB to ~80KB, safely fitting tens of uploads in local storage.
5. From Observation 3 & 4, since `EventJournal`, `EventPromoter`, hierarchical `CategoryDefinition`, and `TagDefinition` are completely absent from `src/lib/types.ts` and `src/supabase/schema.sql`, subsequent milestones cannot implement R3, R4, R5, R6, and R7 without first defining these TypeScript interfaces, store slices, and database schema extensions.
6. From Observation 5, to decouple `/launch` and dev tools per R1, `PersonaSwitcher` must be scoped or toggled rather than mounted in `RootLayout`.

---

## 3. Caveats

1. **Storage Quota**: If users upload uncompressed PDF documents for verification, large PDFs (>3MB) can occupy significant `localStorage` space. Client-side PDF size limits (e.g. 2MB) should be enforced.
2. **Supabase Dependency**: `@supabase/supabase-js` is not yet installed in `package.json`. If live PostgreSQL sync is activated in the future, it can either be installed or implemented via direct REST calls using the Supabase PostgREST endpoints.
3. **No Breaking Changes**: Any modifications to `Persona`, `PostItem`, and `EventItem` must keep existing seed properties intact so existing tests in `tests/unit/*.test.mjs` continue to pass.

---

## 4. Conclusion

1. **State Store**: Wrap `useOrganiceStore` with Zustand `persist` middleware using `localStorage`, add missing state slices (`journals`, `promoterInvitations`, `tags`, `categories`), and add missing mutation actions (`updateProfile`, `createEvent`, `createJournal`, `editPost`, `deletePost`, `reactToPost`, `addCommentReply`, `invitePromoter`, `respondPromoterInvitation`).
2. **File Uploads**: Implement `src/components/ui/FileUpload.tsx` with drag-and-drop, `FileReader.readAsDataURL`, and canvas compression.
3. **Types & Schema**: Update `src/lib/types.ts` with new interfaces, and create migration `supabase/migrations/20261023_000002_social_journals_tags_schema.sql` adding `posts`, `event_journals`, `event_promoters`, `categories`, and `tags`.
4. **Isolation**: Restrict `PersonaSwitcher` and `/launch` navigation from production routes.

---

## 5. Verification Method

To verify these observations independently:
1. Inspect `src/lib/store.ts:89` to verify absence of `persist` middleware.
2. Inspect `src/app/verification/page.tsx:308-316` and `src/app/feed/page.tsx:145-150` to verify non-functional upload buttons.
3. Inspect `src/lib/types.ts` to confirm absence of `EventJournal`, `EventPromoterInvitation`, and `CategoryDefinition`.
4. Inspect `src/app/layout.tsx:35` to confirm global leakage of `PersonaSwitcher`.
5. Run `npm run typecheck && npm run test` to confirm baseline test suite passes.
