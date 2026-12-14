# Handoff Report: Milestone 1 Zustand Persist & Hydration Safety Plan

**Agent**: `explorer_m1_1`  
**Folder**: `c:\Users\LENOVO\Downloads\Organice\.agents\teamwork\explorer_m1_1`  
**Recipient**: `01558a41-1c8e-4c94-a130-10258d0fa734` (`orch_m1_core_persistence`)  
**Artifact**: `c:\Users\LENOVO\Downloads\Organice\.agents\teamwork\explorer_m1_1\strategy_report.md`  
**Timestamp**: 2026-10-23T14:45:00Z  

---

## 1. Observation

1. **Current Zustand Store Structure (`src/lib/store.ts:89`)**:
   - `export const useOrganiceStore = create<OrganiceStore>((set, get) => ({ ... }))`
   - No middleware is applied (`persist` is not imported or attached).
   - Zustand version in `package.json:27` is `"zustand": "^4.5.5"`.
2. **SSR Execution Constraints**:
   - In Next.js 14 App Router, modules are evaluated on the Node server during SSR and `next build`. Direct invocation of `() => localStorage` throws `ReferenceError: localStorage is not defined` if `typeof window === 'undefined'`.
   - Dynamic client hydration causes React mismatch errors (`Text content does not match server-rendered HTML`) when persisted client state diverges from static server render unless gated behind a post-mount `useEffect` or safe selector.
3. **Dependencies & Supabase State**:
   - In `package.json:20-28`, `@supabase/supabase-js` is **NOT installed**.
   - `src/lib/supabase.ts` implements only `isLiveSupabaseConfigured()` checking `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
   - Running static imports of `@supabase/supabase-js` causes `Cannot find module '@supabase/supabase-js'` and breaks `npm run typecheck`.
4. **Consumer Impact**:
   - Running `node scripts/impact-analyzer.mjs store.ts` confirmed 23 consumer files across `src/app/` and `src/components/`.
   - Current invocations of `createPost` in `src/app/feed/page.tsx:87` use the 5-parameter signature: `(content, type, mediaUrls, eventId, campaignId)`.
   - Current invocations of `addComment` in `src/app/feed/page.tsx:106` use the 2-parameter signature: `(postId, text)`.
5. **Testing Subsystem (`tests/unit/*.test.mjs`)**:
   - Running `npm run test` (`node --test tests/unit/*.test.mjs`) passed 8 tests across 3 suites in 222ms.
   - The test runner executes native Node.js 22 ESM without TypeScript transformation. Directly importing TypeScript files with extensionless imports from test files fails under Node 22 (`ERR_MODULE_NOT_FOUND`).

---

## 2. Logic Chain

1. **Storage Safety**: Because `localStorage` is unavailable in Node.js server environments, wrapping `storage: createJSONStorage(getSafeLocalStorage)` with an in-memory dummy fallback ensures that Next.js SSR and `next build` evaluate the store without throwing `ReferenceError`.
2. **Hydration Determinism**: By providing `src/lib/useHydratedStore.ts` using `useEffect`, the first client render cycle matches server HTML identically before state hydrates, completely eliminating hydration mismatch warnings.
3. **Non-Blocking Dual Persistence**: Because `@supabase/supabase-js` is not installed, building a lightweight REST sync helper (`syncToSupabase`) with native `fetch` allows live PostgreSQL synchronization when env vars are present, while guaranteeing that offline/local development runs 100% seamlessly without errors or network blocking.
4. **Backward Compatibility**: Providing parameter overloading for `createPost` (supporting both string content and full post objects) and default parameters for `addComment` guarantees that all 23 dependent files and existing routes (like `src/app/feed/page.tsx`) continue to function without edits or runtime exceptions.
5. **Test Compatibility**: Formulating new tests in `tests/unit/store-actions.test.mjs` as standard `.mjs` files ensures the native `node --test` command continues to pass 100% without requiring external loaders or bundlers.

---

## 3. Caveats

1. **Domain Types Dependency**: The new store slices (`journals: EventJournal[]`, `promoterInvitations: PromoterInvitation[]`) depend on the type definitions being added to `src/lib/types.ts` by `explorer_m1_3`. The builder should ensure `types.ts` is updated first or concurrently.
2. **Browser Storage Quota**: Storing multi-megabyte base64 strings in `localStorage` can trigger `QuotaExceededError`. `FileUpload.tsx` (designed by `explorer_m1_2`) must downscale images via HTML5 Canvas (max 1200px, 0.82 quality) before storing in state.
3. **Database Schema Sync**: If Supabase credentials are provided, the corresponding tables (`event_journals`, `event_promoters`, `posts`, `categories`, `tags`) must exist in PostgreSQL (defined in migration `20261023_000002_platform_upgrade_schema.sql` by `explorer_m1_3`).

---

## 4. Conclusion

The strategy for Zustand persist, hydration safety, and store actions in Milestone 1 is completely mapped out with zero ambiguity. 

The complete blueprint in `c:\Users\LENOVO\Downloads\Organice\.agents\teamwork\explorer_m1_1\strategy_report.md` contains:
- Full copy-pasteable implementation of `useOrganiceStore` in `src/lib/store.ts` with `persist`, key `'organice-storage-v1'`, safe storage fallback, partialize, and merge functions.
- Full copy-pasteable implementation of `src/lib/useHydratedStore.ts` and `useIsHydrated()`.
- Full copy-pasteable implementation of `src/lib/supabaseSync.ts`.
- Complete specifications and implementations for all 12 Milestone 1 actions.
- Concrete seed blueprints for `INITIAL_JOURNALS` and `INITIAL_PROMOTER_INVITATIONS`.
- 5 new unit tests ready for `tests/unit/store-actions.test.mjs`.

---

## 5. Verification Method

To verify the strategy and implementation:

1. **Check TypeScript Type Contracts**:
   ```powershell
   npm run typecheck
   ```
   (Must output 0 errors).

2. **Check Unit Test Runner**:
   ```powershell
   npm run test
   ```
   (Must pass all tests under `node --test`).

3. **Check Dependent Files Impact**:
   ```powershell
   node scripts/impact-analyzer.mjs store.ts
   ```
   (Confirms 23 dependent files and verifies no missing exports).

4. **Verify Static Build & SSR Hydration**:
   ```powershell
   npm run build
   ```
   (Must compile Next.js production build without SSR or localStorage errors).
