# Organice — Organization Hub & Social Platform

Organice is an institutional organization hub and social platform uniting universities, student organizations, communities, event organizers, treasurers, and general users.

Designed with a clean Swiss-minimalist aesthetic, strict 8-role RBAC security, transparent financial ledgers, and institutional verification badges.

---

## 🚀 Quick Start

### 1. Prerequisites
- Node.js 18+ (tested on Node.js 20 & 22)
- npm 9+

### 2. Installation
```bash
# Clone the repository
git clone https://github.com/Arv190710/OrgaNice-.git
cd OrgaNice-

# Install dependencies
npm ci
```

### 3. Environment Setup
Copy the environment template:
```bash
cp .env.example .env.local
```
> Note: Organice runs out of the box in **Interactive Demonstrative Mode** even without external API credentials. If Supabase keys are configured, it synchronizes seamlessly with live PostgreSQL.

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
| `npm run build` | Compiles optimized Next.js production build |
| `npm run impact <target>` | Analyzes dependencies and blast radius for a given component or file |
| `npm run rollback:preview` | Previews changes and diffs between commits for targeted rollback |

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
