# OrgaNice Design System & Direction

> **Living Community & Event Field Guide**: Editorial, community-led, clear, and operationally reliable.
> Built to connect organizations, event promoters, sponsors, organizing committees, and the general public without generic AI-slop patterns.

---

## 1. Brand Identity & Personality

OrgaNice is a general community and event connector hub. It helps organizations, event promoters, sponsors, organizing committees, and participants discover activities, confirm partnerships, organize events, and manage fundraising with trust and transparency. Campus and student organizations participate alongside independent communities, civic initiatives, and industry partners.

### Personality Principles

- **Credible**, without feeling bureaucratic.
- **Approachable**, without feeling childish.
- **Editorial and considered**, without becoming a magazine that hides useful actions.
- **Community-focused**, without becoming visually noisy.
- **Operationally serious** when users manage events, verification, or money.

### What We Avoid (Anti-Slop Standards)

- **No giant generic gradient heroes** with vague slogans like "Unlock your potential" or "All-in-one platform".
- **No decorative floating pills, glassmorphism, or blurred colored blobs**.
- **No identical rounded cards repeated blindly across every page**.
- **No fake metrics, fake browser mockups, fake testimonials, or made-up ratings**.
- **No ungrounded animations**, pulsing dots without state, or parallax distractions.
- **No tiny 10px illegible text** or low-contrast washed-out gray labels.
- **No emoji replacements** for functional icons or clear actions.

---

## 2. Color System & Semantic Token Hierarchy

OrgaNice preserves green as its defining identity while avoiding monochromatic "green-washing" by assigning strict semantic roles to every token:

| Semantic Token | Role & Meaning | Tailwind / Hex Token | Usage Guidelines |
| :--- | :--- | :--- | :--- |
| **Deep Forest Green** | High-priority actions & brand anchors | `emerald-900` / `#064E3B` | Primary CTAs, brand logomark, high-conviction mastheads |
| **Emerald** | Active states & interactive emphasis | `emerald-600` / `#059669` | Active navigation states, focus rings, verified institutional badges |
| **Leaf Green** | Positive & environmental content | `emerald-500` / `#10B981` | Confirmed ledger status, progress indicators, sustainability tags |
| **Soft Sage & Pale Mint** | Restrained highlights & subtle badges | `#EEF5F0` / `#ECFDF5` | Selected row backgrounds, subtle callouts, active nav pills |
| **Warm Off-White** | Main application canvas | `#F9FAF8` | Page background canvas; calm, non-glaring editorial surface |
| **White** | Primary content surfaces | `#FFFFFF` | Cards, tables, composers, modals, and structured panels |
| **Charcoal** | Primary text & headings | `#111827` / `#0F172A` | High-contrast headings, titles, and primary body copy |
| **Muted Slate** | Supporting text & metadata | `#475569` / `#64748B` | Timestamps, secondary descriptions, and table labels |
| **Limited Accents** | Meaningful categories & statuses | Amber `#D97706`, Blue `#0284C7`, Coral `#E11D48` | Pending reviews (Amber), Academic/Tech domains (Blue), Urgent/Error states (Coral) |

---

## 3. Typography & Hierarchy

Organice uses a modern, clean system sans-serif stack (`Inter`, `-apple-system`, `BlinkMacSystemFont`, `"Segoe UI"`, `Roboto`, `sans-serif`) optimized for editorial scanning and data clarity.

- **Display Headings**: 28px–36px (`text-2xl` to `text-3xl`), font-bold, -0.02em tracking.
- **Section Headings**: 20px–24px (`text-xl`), font-bold, -0.01em tracking.
- **Subheadings / Card Titles**: 15px–18px (`text-base` to `text-lg`), font-semibold.
- **Body Copy**: 14px–16px (`text-sm` to `text-base`), comfortable 1.5–1.6 line height.
- **Supporting Labels**: 12px–13px (`text-xs`), font-medium. (Never 10px as standard reading text).
- **Tabular Figures**: Monetary amounts (e.g. `Rp 75,000,000`) and statistics use `font-mono` or `tabular-nums` for vertical alignment.

---

## 4. Spacing, Borders & Depth

- **Radius**: Restrained scale (`rounded-lg` for inputs/buttons, `rounded-xl` for cards, `rounded-2xl` only for top-level headers). No oversized pills on square elements.
- **Borders**: Clean `border border-slate-200` (`#E2E8F0`) defining structure, not heavy dropshadows.
- **Shadows**:
  - `shadow-subtle`: `0 1px 2px 0 rgba(15, 23, 42, 0.04)`
  - `shadow-card`: `0 1px 3px 0 rgba(15, 23, 42, 0.06), 0 1px 2px -1px rgba(15, 23, 42, 0.06)`
  - `shadow-elevated`: for dialogs, dropdowns, and flyout sheets only.
- **Whitespace**: 16px, 24px, 32px, 48px rhythm. Content dictates density; finance is dense and legible, event discovery is open and visual.

---

## 5. Imagery & Iconography

- **Poster Art**: Event discovery foregrounds rich 16:9 or 4:3 poster imagery with high visual prominence.
- **Local Fallbacks**: All external images have graceful local CSS/SVG fallbacks with identifiable entity initials.
- **Icons**: Standardized on `lucide-react`, 16px–20px (`w-4 h-4` to `w-5 h-5`), always accompanied by visible labels or accessible `aria-label`.

---

## 6. Energy, Rhythm & Motion

- **Energy**: Calm, confident, and editorial. Livelier on discovery moments (hackathon posters, awards), quiet and precise on financial ledgers and verification forms.
- **Rhythm**: Varied editorial page composition:
  - Events: Hero poster highlight, faceted filters, comprehensive schedule details.
  - Organizations: Institutional masthead, leadership roster, verified credentials, recruitment state.
  - Finance: Transparent dual-tracking tables, itemized expense breakdowns, auditable receipts.
- **Motion**: Functional micro-interactions only (`duration-150` to `duration-200` ease-out). Respects `prefers-reduced-motion`. No perpetual ambient bouncing or scroll-jacking.

### Connected discovery refinement — 9 November 2026

Preserve the desktop sidebar, global header, center feed and right-hand event/organization panels. On desktop Home, the shell occupies the viewport and the labelled center stream scrolls independently. The right panel remains anchored; it has its own overflow only when needed to keep all actions reachable. At smaller widths use normal document scrolling and the existing mobile drawer. The user's explicit fixed-panel request takes precedence over the earlier document-scroll recommendation.

Campus highlights use an editorial white surface, a compact rank and factual metrics, readable headings and actual item media. Do not create views from likes or label registrations as likes. The top five are a public browser-local demo ranking, with a disclosed formula and zero for missing counters. Private audiences do not enter this shared preview.

Use the [WAI carousel pattern](https://www.w3.org/WAI/ARIA/apg/patterns/carousel/) for meaningful names, rotation controls, focus/hover stopping and announcements. The user's 10 November clarification takes precedence over the earlier manual-start design: the top five advance automatically every four seconds, without numbered picker buttons. Each transition slides the incoming preview across the full width as the previous item exits, including last-to-first rotation. The 400ms transform uses shared CSS duration/easing variables. Rotation pauses offscreen/in background tabs, stops on keyboard focus until explicitly restarted, and is disabled by reduced motion. Outgoing content is inert and hidden from assistive technology. Keep primary carousel controls 44px; [WCAG 2.2 target guidance](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) distinguishes the minimum target requirement from the larger enhanced target.

Current-web quality is demonstrated through responsiveness, keyboard access, visible states, truthful data and measured performance. This does not establish whole-site accessibility compliance or performance budgets; the remaining acceptance work stays in the combined plan.

Live organization pages preserve the same shell and use a clear institutional masthead, real recruitment/member counts, mission/vision copy and organization-scoped events. Management uses readable, wrapping fields, explicit role labels, status filters and a private change history. Primary controls are at least 44px tall; native confirmation dialogs restore focus. Hidden profiles use private labels and opaque references. Do not invent ratings or expose member contacts to make the directory look populated. Long-content directory/profile/management checks cover the five documented widths; this does not close site-wide acceptance.

---

## 7. The Core Review Question

> *If the OrgaNice logo and name were hidden, would the product still feel like an authentic campus and community field guide rather than a generic SaaS dashboard?*
>
> **Yes.** Because the information architecture foregrounds real student organizations, verified dean endorsements, itemized club ledgers, and community event posters rather than generic charts, artificial widgets, and placeholder marketing fluff.
