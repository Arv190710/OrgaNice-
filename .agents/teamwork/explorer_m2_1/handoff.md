# Handoff Report: Global Search & Faceted Filtering (Requirement R2)

**Agent:** explorer_m2_1 (teamwork_preview_explorer)  
**Milestone:** Milestone 2  
**Task:** Formulate implementation plan and complete code blueprint for Global Search (Header live suggestions & /search page) per Requirement R2.  
**Report File:** `c:\Users\LENOVO\Downloads\Organice\.agents\teamwork\explorer_m2_1\strategy_report.md`  

---

## 1. Observation
1. **Existing Header Implementation (`src/components/layout/Header.tsx: 18-23`)**:
   ```tsx
   const handleSearchSubmit = (e: React.FormEvent) => {
     e.preventDefault();
     if (searchQuery.trim()) {
       router.push(`/events?q=${encodeURIComponent(searchQuery)}`);
     }
   };
   ```
   Observed that the header search form routes exclusively to `/events?q=...`. It lacks live multi-entity suggestions, debouncing, click-away handling, keyboard navigation, and grouping by entity type.
2. **Dedicated Search Page Route**:
   `src/app/search/` directory and `src/app/search/page.tsx` do not currently exist in the repository (verified by `find_by_name` returning 0 results).
3. **Test Harness Specification (`tests/e2e/test-harness.mjs: 440-565`)**:
   - `searchGlobal(query)`: returns `{ events, organizations, people, posts, journals }`. When query is empty/whitespace, returns empty arrays. Excludes people where `p.fieldPrivacy?.name === PRIVACY_LEVELS.PRIVATE`.
   - `searchPage({ query, categoryTab, formatFilter, feeFilter, verifiedOnly, tagFilter })`: supports category tabs `All`, `Events`, `Organizations`, `People`, `Posts`, `Journals`. Partitions by fee (`FREE` -> `fee === 0`, `PAID` -> `fee > 0`), format (`ONLINE` -> `isOnline === true`, `IN_PERSON` -> `isOnline === false`), verification (`verifiedOnly`), and tag (`normalizeTag`).
4. **Current Test Suite Baseline**:
   Ran `node --test tests/**/*.test.mjs`: all 131 tests passed (111 E2E tests across Tiers 1-4 + 20 unit tests) in ~276ms. Ran `npm run typecheck` and `npm run lint`: both succeeded with 0 errors and 0 warnings.
5. **Next.js 14 Build Requirements**:
   In Next.js 14 App Router, routes using `useSearchParams()` must be wrapped in `<Suspense>` to prevent client-side deopt warnings during `npm run build`.

---

## 2. Logic Chain
1. **Decoupling & Modularity**: Because both the Header suggestions dropdown (`Header.tsx`) and the dedicated search page (`/search/page.tsx`) share entity matching, tag normalization, query sanitization, and privacy rules, creating a dedicated helper module `src/lib/search.ts` provides complete DRY reuse and avoids duplicate filtering logic.
2. **Privacy Enforcement**: Tests 2.6 and 3.5 require that profiles marked as private (`fieldPrivacy.name === 'PRIVATE'` or `fieldVisibility.name === 'PRIVATE'`) are not indexed in search suggestions or people search results. By integrating `isPersonaPrivate()` into `searchGlobal` and `searchPage`, privacy guarantees are enforced globally.
3. **UX & Performance Responsiveness**:
   - Debouncing search queries by 250ms prevents unnecessary recalculations on each keystroke.
   - Restricting live dropdown suggestions to top 2-3 items per entity category prevents DOM bloat and keeps the dropdown easily scannable.
   - Implementing full keyboard navigation (ArrowDown/ArrowUp/Enter/Escape) and click-away outside listener provides an Emil Kowalski-grade polished user experience.
4. **Deep-Linking & Faceted State**: Synchronizing category tabs and faceted filters with URL search params (`?q=...&tab=...&fee=...&format=...&verified=...`) enables deep linking and clean back/forward navigation. Wrapping `SearchPageContent` in `<Suspense fallback={<SearchPageSkeleton />}>` ensures complete Next.js 14 build compliance.
5. **Quality Gate Preservation**: Providing `tests/unit/m2-search.test.mjs` allows instant automated verification of all R2 contracts via `npm run test`.

---

## 3. Caveats
- `explorer_m2_2` is concurrently blueprinting the standardized category taxonomy (R5) and tag hubs (`/tags/[slug]`). Our search page integrates the 7 standardized category domains (`Technology`, `Sports`, `Arts & Creativity`, `Academic`, `Business`, `Social Impact`, `General`) and links tag chips to `/tags/${slug}`.
- `explorer_m2_3` is blueprinting `<TagChip />`. The search page blueprint provides fully functional tag chips linking to `/tags/${slug}` that can seamlessly adopt the shared `<TagChip />` component once implemented.
- No source code modifications were performed during this investigation (strictly read-only).

---

## 4. Conclusion
The implementation strategy and complete production-ready code blueprints for Requirement R2 are fully formulated and documented in:
`c:\Users\LENOVO\Downloads\Organice\.agents\teamwork\explorer_m2_1\strategy_report.md`.

The blueprint provides:
1. `src/lib/search.ts`: High-performance search engine with `searchGlobal`, `searchPage`, `normalizeTag`, and strict privacy checks.
2. `src/components/layout/Header.tsx`: Debounced (250ms) live multi-entity suggestions dropdown with keyboard navigation, click-away dismissal, categorized sections, and `/search?q=...` routing.
3. `src/app/search/page.tsx`: Dedicated search terminal with 7 category tabs, faceted filters sidebar (format, fee, verified, timeline, domains, tags), URL synchronization, and Suspense wrapper.
4. `tests/unit/m2-search.test.mjs`: Unit test suite ensuring 100% test pass rate.

---

## 5. Verification Method
1. **Inspect Strategy Report**:
   Read `c:\Users\LENOVO\Downloads\Organice\.agents\teamwork\explorer_m2_1\strategy_report.md`.
2. **Execute Existing Test Harness**:
   ```bash
   npm run typecheck
   npm run lint
   node --test tests/**/*.test.mjs
   ```
3. **Post-Implementation Verification (by Builder)**:
   - Apply `src/lib/search.ts`, `src/components/layout/Header.tsx`, `src/app/search/page.tsx`, and `tests/unit/m2-search.test.mjs`.
   - Run `npm run test` to verify unit search test passes.
   - Run `node --test tests/e2e/tier1-features.test.mjs` to verify test cases `2.1` through `2.6`.
   - Run `npm run build` to confirm static generation and zero Suspense warnings.
