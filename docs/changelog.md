# Organice — Version Control Changelog & Audit Ledger

All meaningful changes to Organice are documented in this audit ledger, recording commit SHAs, timestamps, features affected, behaviors before and after, and recovery instructions.

---

## [1.1.0] — 2026-10-23

### Commit SHA: `eb734e17ed13f5e6f782ce6acb652129df084b5e`
- **Date & Time**: 2026-10-23T20:30:00+07:00
- **Feature Affected**: GitHub Automation, Clean Architecture, CI Workflows & Quality Gates
- **Files Added / Modified**:
  - Added `.github/workflows/ci.yml`, `.github/workflows/preview.yml`, `.github/workflows/release.yml`
  - Added `.github/PULL_REQUEST_TEMPLATE.md`, `.github/ISSUE_TEMPLATE/*`
  - Added `supabase/migrations/20261023_000001_initial_schema.sql`, `supabase/seed/seed.sql`, `supabase/tests/schema.test.sql`
  - Added `public/images/*`, `public/icons/*`
  - Added `src/components/ui/` (Button, Badge, Card, Input)
  - Added `src/features/` (events, fundraising, finance, verification, authentication)
  - Added `tests/unit/` (rbac.test.mjs, financial-ledger.test.mjs, verification.test.mjs)
  - Added `scripts/impact-analyzer.mjs`, `scripts/rollback.mjs`
  - Added `docs/architecture.md`, `docs/feature-map.md`, `docs/database-schema.md`, `docs/development-workflow.md`, `docs/rollback-guide.md`, `docs/changelog.md`
  - Configured ESLint with `.eslintrc.json`, added `typecheck`, `test`, `check`, `impact`, `rollback` scripts to `package.json`
- **Reason for Change**: Implement professional GitHub version control, automated CI gates, feature-based modular codebase architecture, and targeted rollback workflows.
- **Previous Behavior**: Project was an uncommitted local workspace without automated CI, migration tracking, or isolated feature services.
- **New Behavior**: Complete end-to-end version control workflow with automated typechecking, linting, testing, and production builds passing with 0 errors.
- **Tests Performed & Results**:
  - `npm run typecheck`: 0 errors
  - `npm run lint`: 0 warnings/errors
  - `npm run test`: 8/8 unit tests passed (RBAC, financial tracking, verification)
  - `npm run build`: Production Next.js build compiled successfully (20 static/dynamic routes)
- **Dependencies Affected**: None. Fully backward-compatible; existing pages, mock data, and routing preserved.
- **Instructions for Restoring Previous Behavior**:
  - Revert via git: `git revert <sha>` or restore individual files via `node scripts/rollback.mjs --restore-file <path>`.
