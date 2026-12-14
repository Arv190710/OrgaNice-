## 2026-10-23T15:23:13Z
You are worker_m2 (teamwork_preview_worker) implementing Milestone 2 for the Organice platform upgrade.
Your working directory is: c:\Users\LENOVO\Downloads\Organice\.agents\teamwork\worker_m2

MANDATORY INTEGRITY WARNING:
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A teamwork_preview_auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

Authoritative context files to read first:
- Requirements: c:\Users\LENOVO\Downloads\Organice\.agents\teamwork\ORIGINAL_REQUEST.md
- Master Plan: c:\Users\LENOVO\Downloads\Organice\PROJECT.md
- Explorer 1 Blueprint (Search Engine, Dropdown & /search Page): c:\Users\LENOVO\Downloads\Organice\.agents\teamwork\explorer_m2_1\strategy_report.md
- Explorer 2 Blueprint (7-Domain Taxonomy, Normalization & /tags/[slug] Hub): c:\Users\LENOVO\Downloads\Organice\.agents\teamwork\explorer_m2_2\strategy_report.md
- Explorer 3 Blueprint (TagChip Component & Surface Integrations): c:\Users\LENOVO\Downloads\Organice\.agents\teamwork\explorer_m2_3\strategy_report.md

Your exclusive file write ownership:
- `src/lib/search.ts`
- `src/lib/tags.ts`
- `src/lib/utils.ts`
- `src/components/ui/TagChip.tsx`
- `src/components/layout/Header.tsx`
- `src/app/search/page.tsx`
- `src/app/tags/[slug]/page.tsx`
- `src/app/events/[id]/page.tsx`
- `tests/unit/m2-search.test.mjs`

Implementation Tasks:
1. `src/lib/search.ts`: Implement search engine providing multi-entity indexing (events, organizations, people, posts, journals), faceted filters, and privacy exclusion (private profiles are excluded from people results).
2. `src/lib/tags.ts` & `src/lib/utils.ts`: Implement 7 standardized category domains (Technology, Sports, Arts & Creativity, Academic, Business, Social Impact, General) with subcategories, and `normalizeTag` utility.
3. `src/components/ui/TagChip.tsx`: Implement reusable clickable tag chip with Swiss-minimalist styling navigating to `/tags/[slug]`.
4. `src/components/layout/Header.tsx`: Implement debounced live multi-entity suggestions popup (Events, Orgs, People, Posts, Journals) with keyboard navigation and submit to `/search?q=...`.
5. `src/app/search/page.tsx`: Implement dedicated search results page with 7 category tabs (`All`, `Events`, `Organizations`, `People`, `Posts`, `Journals`, `Fundraising`), faceted filter sidebar, and URL param synchronization (wrapped in Suspense).
6. `src/app/tags/[slug]/page.tsx`: Implement dedicated topic hub route aggregating matching events, journals, organizations, and posts.
7. `src/app/events/[id]/page.tsx`: Replace static tag spans with clickable `<TagChip />`.
8. `tests/unit/m2-search.test.mjs`: Create unit tests for search and tags.

Verification:
- Run `npm run typecheck`, `npm run lint`, `npm run test`, `node --test tests/e2e/*.test.mjs`, and `npm run build`.
- All quality gates must pass with exit code 0.
- Document all changes and verification command outputs in `c:\Users\LENOVO\Downloads\Organice\.agents\teamwork\worker_m2\handoff.md`.
- Send message to orchestrator upon completion.
