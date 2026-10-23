# Organice Platform Development Rules & Standards

## 1. Domain Model & RBAC Principles
- **8 Granular Roles**: Platform Administrator, Institution Administrator, Organization Owner, Organization Administrator, Treasurer, Event Manager, Organization Member, General User.
- **Strict Separation of Privileges**: Never display private financial transaction records, reconciliation controls, or verification document downloads to unauthenticated or unauthorized personas.
- **Verification Integrity**: A verified organization badge signifies vetted institutional representation (via authenticated official letterhead), NOT an audit guarantee of every financial statement or event quality. Disclose this distinction prominently.
- **Financial Dual-Tracking**: Every donation belongs to either `MANUAL_UNVERIFIED` (pending treasurer reconciliation) or `GATEWAY_VERIFIED` (payment provider webhook). Never combine them into a false "audited" total.

## 2. Visual Design & UI Polish (Swiss-Minimalist)
- **Palette**: Slate-900 typography, Slate-50 background canvas, crisp `#E2E8F0` borders, Emerald-600 accents for trust elements.
- **Layout**: Clean left navigation sidebar on desktop, responsive drawer on mobile.
- **Components**: Reusable, accessible, no oversized cards or flashy decorative glassmorphism. Prioritize scannability, clear data tables, and high readability.

## 3. Data Integrity & Demonstrative Fidelity
- When external services (live Supabase, live payment gateway, live LLM API) lack credentials, provide clear fallback indicators and rich, fully interactive mock data.
- Never show empty or broken views; always provide helpful empty states with action CTAs.
