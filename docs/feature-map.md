# Organice — Feature Map & Dependency Matrix

This document provides a comprehensive mapping of every core feature in Organice, identifying entry points, underlying services, state stores, dependent components, and relevant test suites.

Before modifying any file, consult this map and run `npm run impact <component-name>` to evaluate potential side effects.

---

## 1. Feature Directory & Dependency Table

| Feature Domain | Route / Entry Point | Primary Components | Services & Store | Database Tables | Automated Tests |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Authentication & RBAC** | `/login`, `/onboarding` | `PersonaSwitcher.tsx`, `Header.tsx` | `useStore`, `src/features/authentication` | `profiles`, `org_memberships` | `tests/unit/rbac.test.mjs` |
| **Organization Profiles** | `/organizations`, `/org/[slug]` | `src/app/org/[slug]/page.tsx` | `useStore`, `src/lib/data.ts` | `organizations`, `org_memberships` | `tests/unit/verification.test.mjs` |
| **Institutional Verification** | `/verification`, `/admin` | `src/app/verification/page.tsx` | `src/features/verification` | `verification_applications` | `tests/unit/verification.test.mjs` |
| **Events & Registrations** | `/events`, `/events/[id]` | `src/app/events/[id]/page.tsx` | `src/features/events` | `events`, `event_registrations`, `event_reviews` | `tests/unit/rbac.test.mjs` |
| **Fundraising & Donations** | `/fundraising/[id]` | `QrisDisplay.tsx` | `src/features/fundraising` | `fundraising_campaigns`, `donations` | `tests/unit/financial-ledger.test.mjs` |
| **Financial Ledger & Audit** | `/dashboard/finance` | `src/app/dashboard/finance/page.tsx` | `src/features/finance` | `financial_records`, `donations` | `tests/unit/financial-ledger.test.mjs` |
| **Community Feed & Posts** | `/feed` | `src/app/feed/page.tsx` | `useStore`, `src/lib/data.ts` | `posts` | `tests/unit/rbac.test.mjs` |
| **Direct Messaging** | `/messages` | `src/app/messages/page.tsx` | `useStore` | `messages` | `npm run check` |
| **AI Copilot Assistant** | Global Drawer | `CopilotDrawer.tsx`, `/api/ai` | `src/app/api/ai/route.ts` | — | `npm run check` |

---

## 2. Core Shared Component Dependencies

Modifying shared layout or UI components has a high blast radius. Always check the affected features:

### `Sidebar.tsx`
- **Location**: `src/components/layout/Sidebar.tsx`
- **Dependent Routes**:
  - Global layout (`src/app/layout.tsx`)
  - Event details (`src/app/events/[id]/page.tsx`)
  - Campaign details (`src/app/fundraising/[id]/page.tsx`)
- **Key Personas Affected**: All 8 roles.
- **Verification Command**: `npm run impact Sidebar && npm run check`

### `PersonaSwitcher.tsx`
- **Location**: `src/components/layout/PersonaSwitcher.tsx`
- **Dependent Routes**: Header and global authentication context.
- **Key Personas Affected**: Switches between Platform Admin, Org Owner, Treasurer, etc.

### `store.ts` (Zustand Global State)
- **Location**: `src/lib/store.ts`
- **Dependent Modules**: All pages consuming `useStore()`.
- **Pre-flight Checks**: Verify type compliance with `npm run typecheck`.

---

## 3. Impact Assessment Protocol

Before applying any code changes:
1. **Analyze Reference**: Run `node scripts/impact-analyzer.mjs <target>` to list all dependent files.
2. **Review Interfaces**: Ensure TypeScript interfaces in `src/lib/types.ts` remain backward compatible.
3. **Run Quality Gate**: Ensure `npm run check` passes before committing.
