# Organice — Targeted Rollback & Feature Recovery Guide

## 1. Overview
This guide defines the standardized process for safely restoring specific features, components, or files without reverting unrelated changes or destabilizing the repository.

---

## 2. The 6-Step Recovery Protocol

```mermaid
flowchart LR
    S1["1. Identify Target"] --> S2["2. Inspect History"]
    S2 --> S3["3. Preview Scope"]
    S3 --> S4["4. Targeted Recovery"]
    S4 --> S5["5. Validate Quality Gate"]
    S5 --> S6["6. Commit & Sync"]
```

### Step 1 — Identify the Target
Determine the exact component, route, or behavior requested for restoration.
- Example: "The organization card layout", "Sidebar navigation", "Fundraising progress bar".
- Identify the suspected commit or timeframe using `git log` or `npm run rollback:preview`.

### Step 2 — Inspect the Previous Version
Inspect the difference between HEAD and historical commits:
```bash
# View recent commits
node scripts/rollback.mjs --list 10

# Preview diff for a specific file or commit
node scripts/rollback.mjs --preview <commit-sha> src/components/layout/Sidebar.tsx
```

Identify:
- Which files changed.
- Whether shared dependencies (e.g. types or global store) are involved.
- Whether database schema migrations are affected.

### Step 3 — Preview the Proposed Recovery
Before applying changes, summarize:
- **Target Feature**: e.g., Sidebar navigation
- **Suspected Commit**: e.g., `a1b2c3d`
- **Files Affected**: e.g., `src/components/layout/Sidebar.tsx`
- **Recovery Method**: Isolated file restoration / focused patch / git revert
- **Side Effects Check**: Dependencies confirmed intact via `npm run impact <target>`

### Step 4 — Perform a Targeted Recovery
Choose the safest method:

#### Method A: Restore an Isolated File
When the regression is contained within one file and its earlier version remains compatible:
```bash
node scripts/rollback.mjs --restore-file src/components/layout/Sidebar.tsx <commit-sha>
```
*Note: This leaves all other modified files untouched.*

#### Method B: Revert an Entire Atomic Commit
When a single commit represents an isolated feature that must be completely undone:
```bash
git revert --no-edit <commit-sha>
```

#### Method C: Focused Component Patch
When a commit bundled good improvements with a broken component, manually restore only the target component JSX or logic while preserving the other enhancements.

#### Method D: Multi-File Feature Recovery
When a feature depends on types, services, and UI components together:
```bash
git checkout <commit-sha> -- src/features/events/ src/app/events/
```

#### Method E: Database Recovery
Never run destructive drops or rollback production tables blindly. Apply a **forward-only corrective migration** in `supabase/migrations/` and back up existing data before any schema update.

### Step 5 — Validate the Recovery
Run the quality gate to guarantee zero regressions:
```bash
npm run check
```
Verifies:
- TypeScript type checking (`npm run typecheck`)
- ESLint rules (`npm run lint`)
- Unit test suite (`npm run test`)
- Next.js production build (`npm run build`)

### Step 6 — Commit the Recovery
Create a focused commit:
```bash
git commit -m "fix(sidebar): restore previous navigation layout"
git push origin <branch-name>
```

---

## 3. Natural-Language Command Reference

The AI agent interprets instructions and maps them to recovery actions:

| User Prompt | Interpretation | Action Taken |
| :--- | :--- | :--- |
| *"Restore the sidebar to how it worked before the last redesign."* | Isolate `src/components/layout/Sidebar.tsx` and restore from pre-redesign commit. | `git checkout <sha> -- src/components/layout/Sidebar.tsx` followed by `npm run check`. |
| *"Undo the changes to the fundraising dashboard, but keep the new event discovery page."* | Selective feature recovery. Restore `src/app/fundraising/` and `src/features/fundraising/` while preserving `src/app/events/`. | Targeted checkout of fundraising directory only. |
| *"Compare the current financial dashboard with yesterday's version."* | Diff preview. | `git diff HEAD~1 -- src/app/dashboard/finance/page.tsx`. |
| *"The event registration button broke after the latest update. Fix it without changing anything else."* | Targeted fix of the registration CTA in `src/app/events/[id]/page.tsx`. | Inspect diff, patch only the onClick / status handler, run `npm run test`. |
