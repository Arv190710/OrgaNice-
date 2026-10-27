# Test Infrastructure & Strategy Specification — Organice Platform

## 1. Test Philosophy & Principles

The Organice E2E test track operates on a **requirement-driven, opaque-box** verification philosophy:
1. **Opaque-Box Verification**: Tests interact with public contracts, domain state machines, data hydration invariants, search/filter engines, permission boundaries, and realistic user actions rather than private component implementation details.
2. **Authoritative Specification Grounding**: Every test assertion maps directly to requirements in `ORIGINAL_REQUEST.md` (R1–R8) and architecture contracts in `PROJECT.md`.
3. **No Facade or Trivial Tests**: All tests evaluate real computational logic, schema constraints, validation rules, state mutations, and error handling. No tests are written that trivially pass without exercising state logic.
4. **Self-Contained & Deterministic**: Each test isolates its initial state, executes deterministically across Node.js environments, avoids cross-test leaks, and cleans up after itself.
5. **Progressive Testability**: The harness supports testing core features in isolation and in complex multi-persona end-to-end pipelines.

---

## 2. Feature Inventory Mapped to Requirements (R1–R8)

| Requirement | Domain | Features In-Scope | Verification Focus |
|---|---|---|---|
| **R1** | Data Persistence & Environment Separation | • Dual-mode Zustand persistence (`localStorage` / IndexedDB)<br>• Next.js hydration safety & state recovery<br>• Route & persona demo isolation (`/launch` vs `/feed`, `/events`)<br>• Client-side file upload (FileReader, DataURL, downscaling) | State survival across reloads, demo tool containment, data URL generation and quota safety |
| **R2** | Global Database-Backed Search & Filtering | • Global search header with debounced grouped suggestions<br>• `/search` page with category tabs (`All`, `Events`, `Orgs`, `People`, `Posts`, `Journals`)<br>• Faceted filters (date, format, fee, verification, tags)<br>• Privacy-preserving search indexing | Exact token matching, multi-field filtering, facet conjunctions, hidden private profiles |
| **R3** | Facebook-Inspired Social Feed & Post Lifecycle | • Multi-format post composer (General, Event, Journal, Competition, Fundraising)<br>• Full lifecycle: create, edit, delete, react, comment, nested replies, bookmark, share<br>• Identity toggle (Personal user vs Managed Organization letterhead) | Post mutations, emoji reactions, thread nesting, author identity attribution |
| **R4** | Event Journals & Retrospectives | • Organization leader retrospective journal creation & drafts<br>• Dedicated reading experience at `/journals/[id]`<br>• Gallery, milestones, metrics, sponsors, lessons learned<br>• Bidirectional linking between Event and Journal | Linking integrity (`journalId` <-> `eventId`), milestone timelines, recap generation |
| **R5** | Hierarchical Categories, Standardized Tags & Hubs | • 7 standardized categories (Tech, Sports, Arts, Academic, Business, Social Impact, General)<br>• Editable subcategories & organization custom tag proposal<br>• Tag normalization (slugification, deduplication)<br>• Dedicated topic hub pages (`/tags/[slug]`) and clickable chips | Hierarchy traversal, tag normalization, cross-entity aggregation by slug |
| **R6** | Promoter Trust Indicators & Confirmation Workflow | • Promoter types (Event, Media, Community, Sponsor, Venue, Academic)<br>• Two-way invitation workflow (`UNCONFIRMED` -> `CONFIRMED` / `REJECTED`)<br>• Partner notification alerts<br>• Event Trust Information Panel on `/events/[id]` | State machine transitions, trust indicators, past journal track record display |
| **R7** | Profile Customization & Granular Privacy Controls | • Extended profile fields (avatar, cover, bio, institution, academic year, skills, social links)<br>• 3-tier privacy visibility (`PUBLIC`, `CONNECTIONS_ONLY`, `PRIVATE`)<br>• Distinction: self-reported institution vs verified institutional affiliation<br>• Settings state mutation with persistence | Granular field hiding per viewer role, affiliation verification status, settings persistence |
| **R8** | UI/UX Refinement, Accessibility & Navigation Consistency | • Swiss-minimalist layout & Emil Kowalski micro-interaction rules<br>• Elimination of decorative/placeholder buttons<br>• Responsive layout contracts (mobile/tablet/desktop navigation)<br>• Standardized interactive card components | Functional event handler verification, modal contracts, action dispatch fidelity |

---

## 3. Test Architecture & Directory Layout

The E2E test runner uses Node.js's native test harness (`node:test` and `node:assert/strict`) requiring zero external test dependencies, executing with maximum speed and deterministic reliability:

```
c:\Users\LENOVO\Downloads\Organice\
├── tests/
│   ├── unit/                         # Component and unit tests
│   │   ├── financial-ledger.test.mjs
│   │   ├── rbac.test.mjs
│   │   └── verification.test.mjs
│   └── e2e/                          # Requirement-driven E2E test suites
│       ├── test-harness.mjs          # Shared opaque-box testing harness & state contracts
│       ├── tier1-features.test.mjs   # Tier 1: Core Feature Coverage (>=5 tests per R1-R8)
│       ├── tier2-boundaries.test.mjs # Tier 2: Boundary & Corner Cases (>=5 tests per R1-R8)
│       ├── tier3-combinations.test.mjs # Tier 3: Cross-Feature Interactions & Pairwise Tests
│       └── tier4-scenarios.test.mjs  # Tier 4: Real-World Multi-Persona Workflows
├── TEST_INFRA.md                     # Test infrastructure specification (this document)
└── TEST_READY.md                     # Test execution readiness report & checklist
```

### Shared Test Harness (`tests/e2e/test-harness.mjs`)
Provides:
- **Persistent Storage Simulator**: Emulates `localStorage` persistence, JSON serialization/deserialization, quota checks, and hydration cycles matching Next.js 14 App Router patterns.
- **Opaque-Box Platform Client**: Exposes high-level platform operations mimicking user interactions (store mutations, search engine evaluations, post and comment handling, promoter invitation state machine, tag normalization, and privacy filtering).
- **Assertion Helpers**: Invariant checkers for data integrity, bidirectional linking, and role-based privacy projection.

---

## 4. Tier Coverage Thresholds

| Test Tier | Focus & Methodology | Minimum Cases Per Feature | Minimum Total Cases | Success Criteria |
|---|---|---|---|---|
| **Tier 1: Feature Coverage** | Happy paths and baseline functional contracts for each requirement R1 through R8 | $\ge 5$ cases / requirement | $\ge 40$ test cases | 100% pass rate; all primary features verified |
| **Tier 2: Boundary & Corner Cases** | Extreme values, empty strings, max capacities, payload limits, unauthorized actions, duplicate detection, and invalid inputs | $\ge 5$ cases / requirement | $\ge 40$ test cases | 100% pass rate; exact rejection and edge handling |
| **Tier 3: Cross-Feature Combinations** | Pairwise interactions between modules (e.g. Search + Tag Hubs, Identity Toggle + Promoter Trust, Privacy + Search Indexing) | Multi-feature combinations | $\ge 15$ test cases | 100% pass rate; zero regression on integration |
| **Tier 4: Real-World Scenarios** | Complete, realistic, multi-step user workflows encompassing end-to-end journeys across multiple personas | Multi-step journeys | $\ge 6$ comprehensive scenarios | 100% pass rate; realistic user goals achieved |

**Overall Suite Minimum**: $\ge 101$ comprehensive test cases across Tiers 1–4.

---

## 5. Execution Commands

- **Run all E2E tests**:
  ```bash
  node --test tests/e2e/*.test.mjs
  ```
- **Run individual tiers**:
  ```bash
  node --test tests/e2e/tier1-features.test.mjs
  node --test tests/e2e/tier2-boundaries.test.mjs
  node --test tests/e2e/tier3-combinations.test.mjs
  node --test tests/e2e/tier4-scenarios.test.mjs
  ```
- **Run entire test suite (Unit + E2E)**:
  ```bash
  node --test tests/**/*.test.mjs
  ```
