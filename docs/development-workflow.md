# Organice — Professional Development & Version Control Workflow

## 1. Core Principles
1. **GitHub is the Central Source of Truth**: All application code, configuration templates, database migrations, documentation, and tests reside on GitHub.
2. **Every Change Must Be Trackable**: Every meaningful modification must have a clear commit SHA, author, and Conventional Commit message.
3. **Zero Accidental Overwrites**: Never overwrite working code or discard uncommitted developer work.
4. **Targeted Reversibility**: Changes can be inspected and reversed at the component or file level without nuking unrelated progress.

---

## 2. Branching Strategy

```text
main (Production Ready)
  │
  ├── develop (Integration Branch)
  │     ├── feature/event-discovery
  │     ├── feature/fundraising-dashboard
  │     └── fix/organization-sidebar
  │
  └── hotfix/login-redirect (Urgent production fixes)
```

- **`main`**: Protected branch containing stable, production-ready code. Commits to `main` must come through tested PRs or approved release merges.
- **`develop`**: Integration branch for completed and validated development tasks.
- **`feature/*`**: Dedicated branches for individual features (e.g. `feature/event-filters`, `feature/qris-webhook`).
- **`fix/*`**: Branches for bug fixes (e.g. `fix/sidebar-contrast`, `fix/avatar-fallback`).
- **`hotfix/*`**: Urgent fixes applied directly against production.

---

## 3. Conventional Commit Standards

Every commit must follow Conventional Commits:

| Prefix | Usage | Example |
| :--- | :--- | :--- |
| `feat:` | New feature or user capability | `feat(events): add category and online filter controls` |
| `fix:` | Bug fix or regression patch | `fix(sidebar): correct active menu contrast on dark theme` |
| `refactor:` | Code restructuring without behavioral change | `refactor(fundraising): extract CampaignProgress component` |
| `style:` | Pure styling / spacing adjustments | `style(profile): polish card padding for mobile screens` |
| `test:` | Adding or modifying automated tests | `test(finance): add tests for manual donation reconciliation` |
| `docs:` | Documentation changes | `docs(architecture): update component hierarchy and tokens` |
| `chore:` | Build scripts, dependencies, or configuration | `chore(ci): configure GitHub Actions validation workflow` |

> Never use ambiguous messages such as `updates`, `changes`, or `fixed stuff`.

---

## 4. Change Summary Standard

For every meaningful change, maintain the following record in commit descriptions and PR bodies:

```markdown
### Change Summary
- **Change ID / Commit SHA**: <sha>
- **Date & Time**: <iso-timestamp>
- **Feature Affected**: <feature>
- **Files Added / Modified / Deleted**: <list-of-files>
- **Reason for Change**: <concise-explanation>
- **Previous Behavior**: <how-it-behaved-prior>
- **New Behavior**: <how-it-behaves-now>
- **Tests Performed & Results**: <e.g., npm run check: 8 tests passed, 0 errors>
- **Dependencies Affected**: <blast-radius-evaluation>
- **Instructions for Restoring Previous Behavior**: <command-or-patch-to-rollback>
```

---

## 5. Automated Push & Synchronization Workflow

```mermaid
flowchart TD
    A["Developer or AI Edits Code"] --> B["Impact Analysis (npm run impact <target>)"]
    B --> C["Local Quality Gate (npm run check)"]
    C -->|Fails| D["Fix Errors Locally"]
    D --> C
    C -->|Passes| E["Stage & Commit with Conventional Message"]
    E --> F["Push to GitHub Development Branch"]
    F --> G["GitHub Actions CI Workflow Runs"]
    G -->|Passes| H["Pull Request Merged to main"]
    G -->|Fails| I["Alert Developer / AI Fixes Issue"]
    I --> C
```

---

## 6. AI Development Instructions

When implementing user instructions, follow these standing rules:

### Before Coding:
1. Inspect the relevant files and git status (`git status`).
2. Identify affected features using `node scripts/impact-analyzer.mjs <target>` and `docs/feature-map.md`.
3. Check for uncommitted user changes. Never reset or overwrite uncommitted changes without explicit confirmation.
4. Review previous commits using `node scripts/rollback.mjs --list 5`.

### During Coding:
1. Work within the smallest reasonable scope.
2. Reuse existing shared components (`src/components/ui/`) before creating duplicates.
3. Keep business logic in features/services and separate from presentation components.
4. Do not perform unrelated refactoring.

### After Coding:
1. Run `npm run check` (runs TypeScript typecheck, ESLint, unit tests, and Next.js build).
2. Generate the concise Change Summary.
3. Commit with Conventional Commits and push to the designated branch.
