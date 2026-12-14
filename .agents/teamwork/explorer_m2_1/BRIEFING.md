# BRIEFING — 2026-10-23T15:23:00Z

## Mission
Formulate the implementation plan and code blueprint for Global Search (Header live suggestions & /search page) per Requirement R2.

## 🔒 My Identity
- Archetype: explorer (teamwork_preview_explorer)
- Roles: investigation, synthesis, architecture blueprinting
- Working directory: c:\Users\LENOVO\Downloads\Organice\.agents\teamwork\explorer_m2_1
- Original parent: 01558a41-1c8e-4c94-a130-10258d0fa734
- Milestone: Milestone 2 (Global Search - Header live suggestions & /search page)

## 🔒 Key Constraints
- Read-only investigation — do NOT implement directly in source code
- Respect `fieldVisibility` and exclude private users from people suggestions/results
- Header search dropdown debounced (200-300ms) multi-entity suggestions
- Synchronize filter and search query state with URL search params (wrapped in Suspense)
- Group suggestions by entity type: Events, Organizations, People, Posts, Journals
- Dedicated Search Page with Category tabs and Faceted filters sidebar

## Current Parent
- Conversation ID: 01558a41-1c8e-4c94-a130-10258d0fa734
- Updated: 2026-10-23T15:23:00Z

## Investigation State
- **Explored paths**:
  - `src/components/layout/Header.tsx`
  - `src/app/search/` (does not exist yet)
  - `src/lib/types.ts`, `src/lib/store.ts`, `src/lib/data.ts`, `src/lib/useHydratedStore.ts`
  - `tests/e2e/test-harness.mjs`, `tests/e2e/tier1-features.test.mjs`, `tests/e2e/tier2-boundaries.test.mjs`, `tests/e2e/tier3-combinations.test.mjs`
  - `tests/unit/m1-persistence.test.mjs`
- **Key findings**:
  - Legacy header directly pushed to `/events?q=...` without debounce or multi-entity live suggestions.
  - Test harness defines `searchGlobal` and `searchPage` functional contracts.
  - Full privacy filtering logic requires checking both `fieldPrivacy.name === 'PRIVATE'` and `fieldVisibility.name === 'PRIVATE'`.
  - Next.js 14 requires `<Suspense>` wrapper around client components using `useSearchParams()`.
- **Unexplored areas**: None. Complete investigation and code blueprints produced.

## Key Decisions Made
- Designed standalone `src/lib/search.ts` engine containing shared indexing, searchPage, searchGlobal, normalizeTag, and isPersonaPrivate helpers.
- Replaced header submit with 250ms debounced live suggestions dropdown, keyboard navigation (ArrowDown/Up/Enter/Escape), click-away outside listener, and `/search?q=...` form routing.
- Designed `/search/page.tsx` with 7 category tabs, faceted filter sidebar (timeline, format, fee, verified, domain, tags), bidirectional URL param synchronization, and `<Suspense>` wrapper.
- Prepared `tests/unit/m2-search.test.mjs` to protect contracts under `npm run test`.

## Artifact Index
- DISPATCH.md — Dispatch instructions
- BRIEFING.md — Persistent working memory
- progress.md — Heartbeat and progress log
- strategy_report.md — Comprehensive findings and complete code blueprints
- handoff.md — 5-component handoff report
