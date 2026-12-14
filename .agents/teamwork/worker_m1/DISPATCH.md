## 2026-10-23T14:43:40Z
From: 01558a41-1c8e-4c94-a130-10258d0fa734
Priority: MESSAGE_PRIORITY_HIGH

You are worker_m1 (teamwork_preview_worker) implementing Milestone 1 for the Organice platform upgrade.
Your working directory is: c:\Users\LENOVO\Downloads\Organice\.agents\teamwork\worker_m1

MANDATORY INTEGRITY WARNING:
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A teamwork_preview_auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

Authoritative context files to read first:
- Requirements: c:\Users\LENOVO\Downloads\Organice\.agents\teamwork\ORIGINAL_REQUEST.md
- Master Plan: c:\Users\LENOVO\Downloads\Organice\PROJECT.md
- Explorer 1 Blueprint (Zustand Persist & Hydration): c:\Users\LENOVO\Downloads\Organice\.agents\teamwork\explorer_m1_1\strategy_report.md
- Explorer 2 Blueprint (FileUpload Component & Canvas Compression): c:\Users\LENOVO\Downloads\Organice\.agents\teamwork\explorer_m1_2\strategy_report.md
- Explorer 3 Blueprint (Route Isolation & Types/Schema): c:\Users\LENOVO\Downloads\Organice\.agents\teamwork\explorer_m1_3\strategy_report.md

Your exclusive file write ownership:
- `src/lib/types.ts`
- `src/lib/store.ts`
- `src/lib/useHydratedStore.ts`
- `src/lib/supabaseSync.ts`
- `src/components/ui/FileUpload.tsx`
- `src/app/layout.tsx`
- `src/components/layout/Sidebar.tsx`
- `supabase/migrations/20261023_000002_platform_upgrade_schema.sql`

Implementation Tasks:
1. `src/lib/types.ts`: Add `EventJournal`, `PromoterInvitation`, `CategoryDefinition`, `TagDefinition`, extended `Persona` fields (with field visibility and credentials), extended `PostItem`.
2. `src/lib/store.ts`: Implement Zustand `persist` middleware with `'organice-storage-v1'` and SSR-safe fallback storage. Add the 12 new actions (`updateProfile`, `createEvent`, `createJournal`, `updateJournal`, `editPost`, `deletePost`, `reactToPost`, `addComment`, `bookmarkPost`, `invitePromoter`, `respondPromoterInvitation`, `addCustomTag`) while preserving existing state and data.
3. `src/lib/useHydratedStore.ts`: Implement safe hydration hook preventing Next.js 14 SSR mismatches.
4. `src/lib/supabaseSync.ts`: Implement background REST synchronization fallback for Supabase.
5. `src/components/ui/FileUpload.tsx`: Implement production drag-and-drop file upload with FileReader and HTML5 offscreen canvas downscaling (max dimension 1200px, 0.82 quality) + PDF document bypass.
6. `src/app/layout.tsx`: Decouple `<PersonaSwitcher />` so production routes (`/feed`, `/events`, etc.) are clean, rendering only on `/launch` or when `?demo=true` is present (wrap in Suspense).
7. `src/components/layout/Sidebar.tsx`: Isolate `/launch` under a distinct badged "Studio & Demo Tools" section.
8. `supabase/migrations/20261023_000002_platform_upgrade_schema.sql`: Create PostgreSQL migration file.

Verification:
- Run `npm run typecheck`, `npm run lint`, `npm run test`, and `npm run build`.
- All quality gates must pass with exit code 0.
- Document all changes and verification command outputs in `c:\Users\LENOVO\Downloads\Organice\.agents\teamwork\worker_m1\handoff.md`.
- Send message to orchestrator upon completion.
