# Handoff Report: Clickable Tag Chips & Search Integration (R2 & R5)

**Agent**: `explorer_m2_3` (teamwork_preview_explorer)  
**Date**: 2026-10-23  
**Handoff Type**: Hard (Task Complete)  
**Primary Deliverable**: `c:\Users\LENOVO\Downloads\Organice\.agents\teamwork\explorer_m2_3\strategy_report.md`

---

## 1. Observation

1. **Current Tag Rendering in `src/app/events/[id]/page.tsx`**:
   - Lines 228-235:
     ```tsx
     {event.tags.map((t, idx) => (
       <span
         key={idx}
         className="text-[11px] bg-slate-100 text-slate-700 px-2.5 py-1 rounded-md font-medium"
       >
         #{t}
       </span>
     ))}
     ```
   - These are static `<span>` elements with no click handlers, no routing, and no hover affordances.

2. **Current Tag Searching in `src/app/events/page.tsx`**:
   - Line 52:
     ```tsx
     evt.tags.some((t) => t.toLowerCase().includes(search.toLowerCase()));
     ```
   - Event items have tags in data (`INITIAL_EVENTS`), but the rendered event cards (lines 198-216) do not display these tags visually.

3. **Current Normalization Contract in `tests/e2e/test-harness.mjs`**:
   - Lines 140-147:
     ```js
     export function normalizeTag(tag) {
       if (!tag || typeof tag !== 'string') return '';
       return tag
         .trim()
         .toLowerCase()
         .replace(/[^a-z0-9]+/g, '-')
         .replace(/^-+|-+$/g, '');
     }
     ```
   - And `tests/e2e/tier1-features.test.mjs` (lines 406-411):
     ```js
     assert.equal(normalizeTag('Machine Learning & AI'), 'machine-learning-ai');
     assert.equal(normalizeTag('  Next.JS 14!  '), 'next-js-14');
     assert.equal(normalizeTag('WEB3---DEFI'), 'web3-defi');
     assert.equal(normalizeTag(''), '');
     ```

4. **Component System in `src/components/ui/`**:
   - `Badge.tsx`, `Button.tsx`, `Card.tsx`, `FileUpload.tsx`, `Input.tsx`, `index.ts`.
   - `clsx` and `tailwind-merge` are standard utility dependencies across UI components.
   - `TagChip.tsx` is currently absent from `src/components/ui/`.

5. **Existing Quality Gates**:
   - `npm run typecheck` exits with code 0 (`tsc --noEmit`).
   - `npm run test` exits with code 0 (20/20 unit tests pass).
   - `node --test tests/e2e/*.test.mjs` exits with code 0 (111/111 tests pass).

---

## 2. Logic Chain

1. **Requirement R5 Mandate**:
   - R5 mandates "Dedicated topic hub pages (`/tags/[slug]`) and clickable chip navigation connecting posts, events, and organizations."
   - Observation 1 demonstrates that existing tags are static `<span>` elements that do not route anywhere.
   - Observation 2 demonstrates that discovery cards omit tag pills, hiding the topic connections from users.
   - Therefore, a reusable, universally accessible `<TagChip />` component is required to replace static spans and enrich cards.

2. **Unified URL & Slug Resolution**:
   - Observation 3 shows the exact opaque-box E2E expectations for tag normalization.
   - A single shared function in `src/lib/utils.ts` (`normalizeTag`) ensures that clicking a chip with `tag="Machine Learning & AI"` resolves to `/tags/machine-learning-ai`, matching both the topic hub dynamic route (`/tags/[slug]`) and faceted search filters (`/search?tag=machine-learning-ai`).

3. **Multi-Mode Flexibility**:
   - In standard content presentation (`events/[id]`, event cards, org profiles, feed posts), `<TagChip />` renders an accessible Next.js `<Link>`.
   - In faceted filter sidebars and search query bars (Requirement R2), `<TagChip />` must toggle filters in place via an `onClick` callback without full page navigation.
   - In form inputs and active filter bars, `<TagChip />` requires an `onRemove` callback with an accessible `X` icon button.
   - These three interaction modes are unified into one polymorphic component (`TagChip.tsx`).

4. **Backward Compatibility & Regression Prevention**:
   - Observation 5 confirms all existing unit and E2E suites currently pass.
   - The proposed component and surface modifications introduce non-breaking additive props and graceful fallbacks (e.g. `(post as any).tags || extractHashtags(post.content)`), ensuring zero disruption to existing tests.

---

## 3. Caveats

- **Topic Hub Dynamic Route**: `<TagChip />` targets `/tags/[slug]` by default. While `TagChip` handles URL encoding and navigation, the destination route page (`src/app/tags/[slug]/page.tsx`) is designed concurrently by peer agent `explorer_m2_2`.
- **Search Page Query Param Sync**: On `/search`, `TagChip` can trigger `onClick` or navigate to `/search?tag=...`. The search page implementation is coordinated with peer agent `explorer_m2_1`.

---

## 4. Conclusion

The architectural investigation and implementation plan for Clickable Tag Chips & Search Integration (R2 & R5) is complete. The full drop-in code blueprints for:
- `src/lib/utils.ts` (`normalizeTag`, `formatTagDisplay`, `extractHashtags`)
- `src/components/ui/TagChip.tsx` (Swiss-minimalist, Emil Kowalski micro-interactions, remove/active states)
- `src/components/ui/index.ts` (Export)
- `src/app/events/[id]/page.tsx`
- `src/app/events/page.tsx`
- `src/app/feed/page.tsx`
- `src/app/organizations/page.tsx` & `src/app/org/[slug]/page.tsx`
- `tests/unit/m2-tags.test.mjs`

have been documented in detail in `strategy_report.md`.

---

## 5. Verification Method

Once implemented, the changes can be independently verified via:

1. **TypeScript Typecheck**:
   ```bash
   npm run typecheck
   ```
   Must pass with zero diagnostic errors.

2. **Linting Check**:
   ```bash
   npm run lint
   ```
   Must pass with zero lint errors or warnings.

3. **Unit Tests (including new M2 Tag tests)**:
   ```bash
   npm run test
   ```
   All unit tests must pass.

4. **E2E Test Suite**:
   ```bash
   node --test tests/e2e/*.test.mjs
   ```
   All 111 tests across Tiers 1-4 must remain 100% green, especially Tests 3.4, 5.2, 5.4, 5.5, and Scenario 4.3.
