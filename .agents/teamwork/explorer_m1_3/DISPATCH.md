## 2026-10-23T14:35:19Z
You are explorer_m1_3 (teamwork_preview_explorer) for Milestone 1.
Your working directory is: c:\Users\LENOVO\Downloads\Organice\.agents\teamwork\explorer_m1_3
Read the authoritative requirements in: c:\Users\LENOVO\Downloads\Organice\.agents\teamwork\ORIGINAL_REQUEST.md
Read the project architecture in: c:\Users\LENOVO\Downloads\Organice\PROJECT.md
Read previous survey findings in: c:\Users\LENOVO\Downloads\Organice\.agents\teamwork\explorer_survey_1\survey_report.md

Mission: Detail the implementation plan for Route / Demo Isolation and Domain Types / Schema for Milestone 1.
Investigate:
1. Persona Demo & Route Isolation:
   - How to decouple `<PersonaSwitcher />` in `src/app/layout.tsx` so it does NOT render on production routes (`/feed`, `/events`, `/organizations`, `/profile`, `/verification`). Scoped to `/launch` or when `?demo=true`.
   - Update `src/components/layout/Sidebar.tsx` to separate or badge `/launch` cleanly.
2. Domain Type Extensions in `src/lib/types.ts`:
   - `EventJournal` (id, eventId, organizationId, title, summary, content, coverUrl, galleryUrls, metrics, milestones, sponsors, lessonsLearned, aiRecap, publishedAt, status).
   - `PromoterInvitation` & `PromoterType` (`EVENT_PROMOTER`, `MEDIA_PARTNER`, `COMMUNITY_PARTNER`, `SPONSOR`, `VENUE_PARTNER`, `ACADEMIC_PARTNER`) and status (`CONFIRMED`, `UNCONFIRMED`, `REJECTED`).
   - Hierarchical `CategoryDefinition` (7 domains: Technology, Sports, Arts & Creativity, Academic, Business, Social Impact, General) and `TagDefinition`.
   - Extended `Persona` with `coverPhoto`, `academicYear`, `skills`, `socialLinks`, `eventPreferences`, `isInstitutionVerified`, and `fieldVisibility` (`PUBLIC`, `CONNECTIONS_ONLY`, `PRIVATE`).
   - Extended `PostItem` with `authorType` (`PERSONAL` | `ORGANIZATION`), `reactions` map/array, and `parentId` for comments.
3. Database Schema Migration:
   - Create `supabase/migrations/20261023_000002_platform_upgrade_schema.sql` adding missing tables and columns with proper RLS policies.

Do NOT modify source files directly. Write your strategy report and concrete definitions blueprint to:
c:\Users\LENOVO\Downloads\Organice\.agents\teamwork\explorer_m1_3\strategy_report.md
Send message to orchestrator when complete.
