# Organice — Organization Hub & Social Platform

Organice is an institutional organization hub and social platform uniting universities, student organizations, communities, event organizers, treasurers, and general users.

Designed with a clean Swiss-minimalist aesthetic, eight-role demonstration workflows, transparent financial records, and institutional representation badges. The default community workspace is an interactive browser-local demo. A separate Supabase integration supports accounts, profile/customization/privacy settings and participation history, live connections and private follows, organizations, live events, attendance/reviews and journals; the remaining multi-user workspaces and hosted acceptance are in progress.

---

## 🚀 Quick Start

### 1. Prerequisites
- Node.js 22 (used for local verification)
- pnpm 12.18.0 via Corepack; npm can run the project scripts

### 2. Installation
```bash
# Clone the repository
git clone https://github.com/Arv190710/OrgaNice-.git
cd OrgaNice-

# Install dependencies
corepack enable
pnpm install --frozen-lockfile
```

### 3. Environment Setup
Copy the environment template:
```bash
cp .env.example .env.local
```
> `NEXT_PUBLIC_DATA_MODE=demo` is the default: sample changes persist in this browser. `live` enables configured Supabase accounts, live connections/private follows, organization discovery/editing/recruitment/memberships, event discovery/publishing and registration. Unfinished community workspaces show an explicit notice. Keys alone never switch modes. See [account setup and limitations](docs/authentication.md). Card processing and AI audit endpoints remain unavailable; manual demo contributions stay pending until local review.

### 4. Local Development
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 🛠️ Developer Scripts & Quality Gates

Organice enforces automated quality gates for every change:

| Command | Description |
| :--- | :--- |
| `npm run check` | **Full Quality Gate**: runs typecheck, lint, unit tests, and production build |
| `npm run typecheck` | Validates TypeScript types with `tsc --noEmit` |
| `npm run lint` | Checks ESLint and Next.js Core Web Vitals |
| `npm run test` | Runs unit tests (RBAC, financial tracking, verification) |
| `npm run test:browser` | Runs Chromium flows, responsive screenshots, and a scoped axe check |
| `npm run test:auth-browser` | Tests account/session wiring against an isolated local provider fixture |
| `npm run test:auth-browser:production` | Builds live mode separately and runs account/organization flows with the production server |
| `npm run build` | Compiles optimized Next.js production build |
| `npm run impact <target>` | Analyzes dependencies and blast radius for a given component or file |
| `npm run rollback:preview` | Previews changes and diffs between commits for targeted rollback |

Install the browser once with `pnpm exec playwright install chromium` (`--with-deps chromium` on Linux CI). Browser tests start a local server on port 3100. Screenshots/traces are written to `test-results/`, and the HTML report to `playwright-report/`.

The unit command includes store/ranking tests and real PostgreSQL migration tests for consent, privacy, all eight roles' finance access, publishing, membership, registration and verification transitions. The harness supplies a test auth identity function; it does not verify a hosted deployment. The account browser suite likewise uses a protocol fixture, not real email/Google accounts.

The complete combined execution brief is [docs/revamp-plan.md](docs/revamp-plan.md); visual direction is in [DESIGN.md](DESIGN.md) and current verification/remaining work is in [docs/revamp-delivery.md](docs/revamp-delivery.md). The revamp remains in progress. Existing routes and the sidebar/header/content layout are preserved.

The current runtime is Next.js 16.4.5 with React 19.3.1 and Turbopack. `typecheck` generates route types before running TypeScript; `lint` uses ESLint's flat configuration with zero warnings. Configured live mode supports profile/customization/privacy settings, safe public profiles, live network actions/private follows, organization discovery/editing and audited membership management, event discovery/publication/participation/calendar, attributed attendance, completed-participant reviews and revision-checked journal editing/publication. Other community workspaces remain under integration.

---

## 🌿 Branching Model & Version Control

- **`main`**: Production-ready, stable release code. Direct pushes are restricted.
- **`develop`**: Integration branch for completed feature development.
- **`feature/*`**: Feature branches (e.g., `feature/event-discovery`).
- **`fix/*`**: Bug fix branches (e.g., `fix/sidebar-contrast`).
- **`hotfix/*`**: Production emergency hotfixes.

### Commit Conventions
Follow [Conventional Commits](https://www.conventionalcommits.org/):
- `feat(scope): ...` for new capabilities
- `fix(scope): ...` for bug fixes
- `refactor(scope): ...` for structural refactoring
- `style(scope): ...` for visual adjustments
- `test(scope): ...` for automated test additions
- `docs(scope): ...` for documentation
- `chore(scope): ...` for build or config maintenance

---

## 🏛️ Architecture & Documentation

Comprehensive architectural guides and specifications:

- 📐 [Architecture & Design Tokens](docs/architecture.md)
- 🗺️ [Feature Map & Dependency Matrix](docs/feature-map.md)
- 🗄️ [Database Schema & RLS Policies](docs/database-schema.md)
- 🔄 [Development & Synchronization Workflow](docs/development-workflow.md)
- 🛡️ [Targeted Rollback & Feature Recovery Guide](docs/rollback-guide.md)
- 📜 [Audit Ledger & Changelog](docs/changelog.md)

---

## 🔒 Security & Row Level Security (RLS)
- Private environment files (`.env*.local`, `secrets.json`, `*.pem`) are strictly excluded via `.gitignore`.
- Row Level Security (RLS) is enabled across all tables in `supabase/migrations/`.
- Financial records are private to Treasurers, Organization Owners, and Institution Admins.

---

## 📄 License
Private & Confidential — Organice Platform 2026.
