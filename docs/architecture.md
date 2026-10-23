# Organice — Architecture & System Design

## 1. Overview
Organice is an organization hub and social platform uniting institutions, student organizations, communities, event organizers, sponsors, and general users.

The platform is built with a **Feature-Based Modular Architecture** on Next.js 14 (App Router) with TypeScript, Tailwind CSS, Zustand, and Supabase PostgreSQL with Row Level Security (RLS).

---

## 2. Directory Layout & Layer Responsibilities

```text
Organice/
├── .agents/                      # Platform guidelines and specialized AI assistant rules
├── .github/                      # GitHub workflows, templates, and CI automation
│   ├── workflows/
│   │   ├── ci.yml                # Automated CI: Typecheck, Lint, Test, Next.js Build
│   │   ├── preview.yml           # Staging and feature preview verification
│   │   └── release.yml           # Production release quality gates & manifest
│   ├── PULL_REQUEST_TEMPLATE.md  # Change attribution and quality gate checklist
│   └── ISSUE_TEMPLATE/           # Bug report and feature request templates
│
├── docs/                         # Developer documentation & system records
│   ├── architecture.md           # System architecture, tokens, and component structure
│   ├── feature-map.md            # Feature index, entry points, dependencies & tests
│   ├── database-schema.md        # PostgreSQL schema, relations, and RLS policies
│   ├── development-workflow.md   # Branching model, Conventional Commits & AI instructions
│   ├── rollback-guide.md         # 6-step targeted recovery and rollback instructions
│   └── changelog.md              # Versioned change record & audit ledger
│
├── public/                       # Static public assets served directly
│   ├── fonts/                    # Web fonts
│   ├── icons/                    # Category and UI SVG vector icons
│   └── images/                   # Fallback poster, avatars, and empty-state illustrations
│
├── scripts/                      # Automation & developer utilities
│   ├── impact-analyzer.mjs       # Dependency and blast-radius analyzer
│   └── rollback.mjs              # Targeted file recovery and commit revert engine
│
├── src/
│   ├── app/                      # Next.js 14 App Router routes & layouts
│   │   ├── (auth)/login/         # Authentication & persona onboarding
│   │   ├── admin/                # Platform Administration dashboard
│   │   ├── dashboard/            # Organization & Treasurer financial dashboards
│   │   ├── events/               # Event discovery & registration details
│   │   ├── feed/                 # Community timeline & posts
│   │   ├── fundraising/          # Crowdfunding campaigns & QRIS donation checkout
│   │   ├── messages/             # Real-time community messaging
│   │   ├── notifications/        # Activity notifications
│   │   ├── org/                  # Organization profile & verification showcase
│   │   └── verification/         # Official institutional verification application
│   │
│   ├── components/
│   │   ├── ai/                   # AI Copilot assistant drawer
│   │   ├── fundraising/          # QRIS payment modal & receipt uploaders
│   │   ├── layout/               # Header, Sidebar, and PersonaSwitcher
│   │   └── ui/                   # Reusable atomic UI components (Button, Badge, Card, Input)
│   │
│   ├── features/                 # Isolated domain feature logic
│   │   ├── authentication/       # RBAC privileges, session guards & persona types
│   │   ├── events/               # Event filtering, deadline calculations, review logic
│   │   ├── finance/              # Income/Expense ledger calculations & categorization
│   │   ├── fundraising/          # Campaign progress & dual-tracking donation totals
│   │   └── verification/         # Verification statuses & badge styling logic
│   │
│   └── lib/                      # Core data, state, mock stores, and Supabase client
│       ├── data.ts               # Demonstrative seed database for instant local preview
│       ├── store.ts              # Zustand client state management
│       ├── supabase.ts           # Hybrid Supabase PostgreSQL client with fallback
│       └── types.ts              # Global TypeScript domain definitions
│
├── supabase/                     # Database migrations, seed data, and schema tests
│   ├── migrations/               # Version-controlled SQL schema migrations
│   ├── seed/                     # Development seed data
│   └── tests/                    # Database RLS policy tests
│
└── tests/
    └── unit/                     # Unit test suites (RBAC, financial tracking, verification)
```

---

## 3. Design System & Design Tokens

### Color Palette
- **Canvas / Background**: Slate-50 (`#F8FAFC`)
- **Card Surfaces**: Pure White (`#FFFFFF`)
- **Borders & Dividers**: Slate-200 (`#E2E8F0`)
- **Primary Text**: Slate-900 (`#0F172A`)
- **Muted Text**: Slate-500 (`#64748B`)
- **Primary Brand**: Sky-600 (`#0284C7`)
- **Trust & Verification**: Emerald-600 (`#059669`)
- **Warning & Attention**: Amber-500 (`#D97706`)
- **Destructive & Danger**: Rose-600 (`#E11D48`)

### Typography
- **Heading 1**: 24px - 30px, Semibold / Bold, `-0.02em` letter spacing
- **Heading 2**: 20px - 24px, Semibold
- **Heading 3**: 16px - 18px, Medium
- **Body Regular**: 14px, Normal, leading 1.5
- **Small / Captions**: 12px, Medium

### Elevation & Borders
- **Standard Border Radius**: `rounded-xl` (12px) for cards, `rounded-lg` (8px) for buttons/inputs.
- **Card Shadows**: Subtle `shadow-sm` (`0 1px 2px 0 rgb(0 0 0 / 0.05)`).
- **Modals & Drawers**: `shadow-xl` with dark backdrop `bg-slate-900/40 backdrop-blur-sm`.
