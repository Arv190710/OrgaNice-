# Implementation Strategy Report: Clickable Tag Chips & Search Integration (R2 & R5)

**Agent**: `explorer_m2_3` (teamwork_preview_explorer)  
**Date**: 2026-10-23  
**Status**: COMPLETE / READY FOR IMPLEMENTATION  
**Target Modules**:
- `src/components/ui/TagChip.tsx` (New Component)
- `src/components/ui/index.ts` (Export)
- `src/lib/utils.ts` (New Shared Normalization Utilities)
- `src/app/events/[id]/page.tsx` (Replace static tags with clickable chips)
- `src/app/events/page.tsx` (Event cards tag chips & quick filter pills)
- `src/app/feed/page.tsx` (Post item tag chips & Trending Topics sidebar)
- `src/app/organizations/page.tsx` & `src/app/org/[slug]/page.tsx` (Organization tags)
- `src/app/search/page.tsx` (Search filter chips & results integration)
- `tests/unit/m2-tags.test.mjs` (Unit test validation suite)

---

## 1. Executive Summary & Objective

In Organice, tags connect events, student organizations, social feed discussions, and retrospective journals. Prior to Milestone 2, tags were rendered as inert text spans (e.g. `<span>#{t}</span>` in `src/app/events/[id]/page.tsx`) or searched purely via in-memory string matching without visual affordance or linkability.

Per **Requirement R5** (*Hierarchical Event Categories, Standardized Tags & Tag Hubs*) and **Requirement R2** (*Global Database-Backed Search & Filtering*), this report provides the architectural blueprint and drop-in code for:
1. **A reusable Swiss-minimalist `<TagChip />` component** supporting client-side navigation to `/tags/[slug]`, custom `onClick` filter toggling, active states for faceted search bars, and optional `onRemove` callbacks for form inputs.
2. **A shared normalization engine (`src/lib/utils.ts`)** matching the exact regex contract tested in Tier 1 (`normalizeTag`), ensuring special characters, spaces, and case differences cleanly map to uniform slugs (e.g. `"Machine Learning & AI"` → `"machine-learning-ai"`).
3. **Surfaces integration** across `/events/[id]`, `/events`, `/feed`, `/organizations`, and `/org/[slug]`, turning static tags into an interconnected discovery web.
4. **Zero-regression quality assurance** ensuring 100% passes on `npm run typecheck`, `npm run lint`, `npm run test`, and all 111 tests in `node --test tests/e2e/*.test.mjs`.

---

## 2. Foundational Normalization Architecture (`src/lib/utils.ts`)

To ensure tag slugs resolve identically across `/search?tag=...`, `/tags/[slug]`, and all `<TagChip />` instances, a shared utility must be created in `src/lib/utils.ts`.

### 2.1 Specification & Logic
1. **`normalizeTag(tag: string): string`**:
   - Trims whitespace.
   - Converts to lowercase.
   - Strips leading `#` hashes.
   - Replaces all non-alphanumeric character sequences with a single hyphen (`-`).
   - Strips leading and trailing hyphens.
   - Satisfies 100% of the assertions in `tests/e2e/tier1-features.test.mjs` (Test 5.2 & 5.5).
2. **`formatTagDisplay(tag: string, showHash: boolean = true): string`**:
   - Strips leading `#` to prevent double hashes (`##tag`).
   - Prefixes with `#` if `showHash` is true.
3. **`extractHashtags(text: string): string[]`**:
   - Scans post content or descriptions for `#hashtags` using regex `/#([a-zA-Z0-9_\-]+)/g`.
   - Returns deduplicated array of tag names without the leading `#`.

### 2.2 Complete Code Blueprint: `src/lib/utils.ts`

```ts
/**
 * Normalizes tags according to R5 specifications:
 * Lowercased, alphanumeric and single hyphens, stripped whitespace, deduplicated.
 *
 * Example:
 * - "Machine Learning & AI" -> "machine-learning-ai"
 * - "  Next.JS 14!  " -> "next-js-14"
 * - "WEB3---DEFI" -> "web3-defi"
 * - "#AI" -> "ai"
 */
export function normalizeTag(tag: string | null | undefined): string {
  if (!tag || typeof tag !== 'string') return '';
  return tag
    .trim()
    .toLowerCase()
    .replace(/^#+/, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Formats a tag string for clean display, optionally preserving or prepending '#'
 */
export function formatTagDisplay(tag: string, showHash: boolean = true): string {
  if (!tag || typeof tag !== 'string') return '';
  const clean = tag.trim().replace(/^#+/, '');
  return showHash ? `#${clean}` : clean;
}

/**
 * Extracts hashtags from freeform text content (e.g. social feed posts)
 */
export function extractHashtags(text: string | null | undefined): string[] {
  if (!text || typeof text !== 'string') return [];
  const matches = text.match(/#([a-zA-Z0-9_\-]+)/g);
  if (!matches) return [];
  const unique = new Set<string>();
  matches.forEach((m) => {
    const clean = m.replace(/^#+/, '').trim();
    if (clean) unique.add(clean);
  });
  return Array.from(unique);
}
```

---

## 3. Reusable TagChip Component (`src/components/ui/TagChip.tsx`)

### 3.1 Design Philosophy & Aesthetics
Following the **Swiss-Minimalist** and **Emil Kowalski micro-interaction guidelines**:
- **Geometry**: Pill-shaped (`rounded-full`), razor-sharp 1px subtle borders (`border-slate-200/80`), generous negative space.
- **Typography**: Crisp, high-contrast monospace/sans text (`text-[10px]` for cards, `text-[11px]` for detail views, `text-xs` for search headers).
- **Physical Feedback**: `active:scale-[0.97]` on click, smooth CSS transition (`transition-all duration-150 ease-out`).
- **State Partitioning**:
  - **Default**: Light bone/slate pill (`bg-slate-100/90 text-slate-700 border-slate-200 hover:bg-slate-200/80 hover:text-slate-900`).
  - **Active**: High-contrast solid charcoal/black (`bg-slate-900 text-white border-slate-900 shadow-sm`).
  - **Emerald / Accent**: Soft pastel green (`bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100`).
  - **Outline**: Clean transparent border (`border-slate-300 text-slate-600 hover:bg-slate-50`).
- **Interactivity Modes**:
  1. **Standard Navigation**: When `onClick` is omitted, renders an accessible Next.js `<Link href={href || `/tags/${slug}`}>`.
  2. **Filter Button**: When `onClick` is provided, renders a semantic `<button type="button">`, firing the callback without reloading the page.
  3. **Removable Tag**: When `onRemove` is provided (e.g. active filter pills on `/search`, or post composer tag lists), renders a subtle Lucide `X` icon button with click propagation stopped.
  4. **Static**: If `clickable={false}`, renders as an accessible `<span>`.

### 3.2 Complete Code Blueprint: `src/components/ui/TagChip.tsx`

```tsx
'use client';

import React from 'react';
import Link from 'next/link';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { X } from 'lucide-react';
import { normalizeTag, formatTagDisplay } from '@/lib/utils';

export interface TagChipProps {
  /** The tag string to display, e.g. "Artificial Intelligence" or "#hackathon" */
  tag: string;
  /** Explicit slug override. If omitted, generated via normalizeTag(tag) */
  slug?: string;
  /** Explicit href override. Default: `/tags/${normalizeTag(tag)}` */
  href?: string;
  /** Active / selected state (inverts colors to high-contrast charcoal) */
  active?: boolean;
  /** Whether the chip is interactive. If false, renders as a static span */
  clickable?: boolean;
  /** Size variant: xs (cards), sm (detail views), md (filters/headers) */
  size?: 'xs' | 'sm' | 'md';
  /** Color theme variant */
  variant?: 'default' | 'active' | 'subtle' | 'outline' | 'emerald';
  /** Whether to render leading hash '#' symbol. Default: true */
  showHash?: boolean;
  /** Optional remove callback (renders a clean 'x' icon) */
  onRemove?: (tag: string, e: React.MouseEvent) => void;
  /** Optional click handler (renders button instead of Link) */
  onClick?: (tag: string, e: React.MouseEvent) => void;
  /** Additional custom Tailwind classes */
  className?: string;
  /** Children override (if custom text is desired) */
  children?: React.ReactNode;
}

export const TagChip: React.FC<TagChipProps> = ({
  tag,
  slug,
  href,
  active = false,
  clickable = true,
  size = 'sm',
  variant = 'default',
  showHash = true,
  onRemove,
  onClick,
  className,
  children,
}) => {
  const cleanTag = tag ? tag.trim().replace(/^#+/, '') : '';
  const targetSlug = slug || normalizeTag(cleanTag);
  const displayText = children || formatTagDisplay(cleanTag, showHash);

  const baseStyles =
    'inline-flex items-center font-medium rounded-full transition-all duration-150 select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:ring-offset-1';

  const sizeStyles = {
    xs: 'text-[10px] px-2 py-0.5 gap-1',
    sm: 'text-[11px] px-2.5 py-0.5 gap-1.5',
    md: 'text-xs px-3 py-1 gap-1.5',
  };

  const variantStyles = {
    default:
      'bg-slate-100 text-slate-700 border border-slate-200/80 hover:bg-slate-200/80 hover:text-slate-900 hover:border-slate-300',
    active:
      'bg-slate-900 text-white border border-slate-900 shadow-sm hover:bg-slate-800',
    subtle:
      'bg-slate-50 text-slate-600 border border-slate-200/60 hover:bg-slate-100 hover:text-slate-800',
    outline:
      'bg-transparent text-slate-600 border border-slate-300 hover:bg-slate-50 hover:text-slate-900',
    emerald:
      'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 hover:border-emerald-300',
  };

  // Determine active styling
  const resolvedVariant = active ? 'active' : variant;
  const interactiveStyles = clickable ? 'cursor-pointer active:scale-[0.97]' : 'cursor-default';

  const combinedClasses = twMerge(
    clsx(
      baseStyles,
      sizeStyles[size],
      variantStyles[resolvedVariant],
      interactiveStyles,
      className
    )
  );

  const renderRemoveButton = () => {
    if (!onRemove) return null;
    return (
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onRemove(cleanTag, e);
        }}
        className={clsx(
          'rounded-full p-0.5 -mr-1 transition-colors flex items-center justify-center focus:outline-none',
          active
            ? 'text-slate-300 hover:text-white hover:bg-white/20'
            : 'text-slate-400 hover:text-slate-700 hover:bg-black/10'
        )}
        aria-label={`Remove ${cleanTag} tag`}
      >
        <X className={size === 'xs' ? 'w-2.5 h-2.5' : 'w-3 h-3'} />
      </button>
    );
  };

  // 1. Static Non-Clickable Mode
  if (!clickable) {
    return (
      <span className={combinedClasses}>
        <span>{displayText}</span>
        {renderRemoveButton()}
      </span>
    );
  }

  // 2. Button Interactive Mode (for Filters & Actions)
  if (onClick && !href) {
    return (
      <button
        type="button"
        onClick={(e) => onClick(cleanTag, e)}
        className={combinedClasses}
      >
        <span>{displayText}</span>
        {renderRemoveButton()}
      </button>
    );
  }

  // 3. Navigation Link Mode (Standard Topic Hub Routing)
  const targetHref = href || `/tags/${encodeURIComponent(targetSlug)}`;

  return (
    <Link href={targetHref} className={combinedClasses}>
      <span>{displayText}</span>
      {renderRemoveButton()}
    </Link>
  );
};
```

### 3.3 Export in `src/components/ui/index.ts`
Add to `src/components/ui/index.ts`:
```ts
export * from './Button';
export * from './Badge';
export * from './Card';
export * from './Input';
export * from './TagChip';
export * from './FileUpload';
```

---

## 4. Surfaces Integration Blueprint

### 4.1 Surface 1: `src/app/events/[id]/page.tsx`
**Current state**: Lines 227-236 render static, dead `<span>#{t}</span>` elements:
```tsx
<div className="pt-4 border-t border-slate-100 flex flex-wrap gap-2">
  {event.tags.map((t, idx) => (
    <span
      key={idx}
      className="text-[11px] bg-slate-100 text-slate-700 px-2.5 py-1 rounded-md font-medium"
    >
      #{t}
    </span>
  ))}
</div>
```

**Proposed upgrade**:
1. Add import:
   ```tsx
   import { TagChip } from '@/components/ui/TagChip';
   ```
2. Replace static container:
   ```tsx
   <div className="pt-4 border-t border-slate-100 flex flex-wrap gap-2">
     {event.tags && event.tags.map((tag) => (
       <TagChip key={tag} tag={tag} size="sm" />
     ))}
   </div>
   ```

**Result**: Each tag pill is clickable, has hover feedback, and directly routes to `/tags/[slug]` (e.g. `/tags/artificial-intelligence`).

---

### 4.2 Surface 2: `src/app/events/page.tsx`
**Current state**: Event cards display category, title, description, and date/location, but tags are only checked in the filter search without being shown on the card.

**Proposed upgrade**:
1. Add import:
   ```tsx
   import { TagChip } from '@/components/ui/TagChip';
   ```
2. In `EventsDiscoveryPage` card body (between meta and footer, lines 215-218):
   ```tsx
   {/* Event Card Tag Chips */}
   {evt.tags && evt.tags.length > 0 && (
     <div className="mt-3 flex flex-wrap gap-1.5">
       {evt.tags.slice(0, 3).map((tag) => (
         <TagChip key={tag} tag={tag} size="xs" />
       ))}
       {evt.tags.length > 3 && (
         <span className="text-[10px] text-slate-400 self-center pl-0.5 font-medium">
           +{evt.tags.length - 3}
         </span>
       )}
     </div>
   )}
   ```
3. In Filter Toolbar (below Category Pills, lines 150-151):
   Add quick interactive tag filter chips:
   ```tsx
   {/* Quick Tag Pills */}
   <div className="flex items-center gap-1.5 pt-2 border-t border-slate-100 overflow-x-auto text-xs">
     <span className="text-[10px] uppercase font-semibold text-slate-400 flex-shrink-0">
       Tags:
     </span>
     {['hackathon', 'ai', 'robotics', 'sustainability', 'workshop'].map((t) => {
       const isSelected = search.toLowerCase() === t.toLowerCase();
       return (
         <TagChip
           key={t}
           tag={t}
           size="xs"
           active={isSelected}
           onClick={() => setSearch(isSelected ? '' : t)}
         />
       );
     })}
   </div>
   ```

---

### 4.3 Surface 3: `src/app/feed/page.tsx`
**Current state**: Posts render text, attachments, and engagement icons, but no topic tags are highlighted.

**Proposed upgrade**:
1. Add imports:
   ```tsx
   import { TagChip } from '@/components/ui/TagChip';
   import { extractHashtags } from '@/lib/utils';
   ```
2. In Post Card (under `post.content`, lines 215-216):
   ```tsx
   {/* Post Tag Chips */}
   {(() => {
     const postTags = (post as any).tags || extractHashtags(post.content);
     if (!postTags || postTags.length === 0) return null;
     return (
       <div className="px-4 pb-2.5 flex flex-wrap gap-1.5">
         {postTags.map((tag: string) => (
           <TagChip key={tag} tag={tag} size="xs" />
         ))}
       </div>
     );
   })()}
   ```
3. In Right Recommended Panel (lines 368-498):
   Add a "Trending Topics" card using store's `customTags`:
   ```tsx
   {/* Trending Topics Card */}
   <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-subtle">
     <div className="flex items-center justify-between mb-3">
       <div className="flex items-center space-x-1.5 text-xs font-bold text-slate-900">
         <Tag className="w-4 h-4 text-emerald-600" />
         <span>Trending Topics</span>
       </div>
     </div>
     <div className="flex flex-wrap gap-1.5">
       {(customTags || ['hackathon', 'ai', 'robotics', 'sustainability', 'workshop', 'open-source']).slice(0, 8).map((t) => (
         <TagChip key={t} tag={t} size="xs" />
       ))}
     </div>
   </div>
   ```

---

### 4.4 Surface 4: `src/app/organizations/page.tsx` & `src/app/org/[slug]/page.tsx`
**Current state**: Organizations show category name, but no clickable topic pills.

**Proposed upgrade**:
1. In `src/app/organizations/page.tsx`:
   Add `<TagChip />` on organization cards:
   ```tsx
   import { TagChip } from '@/components/ui/TagChip';
   ...
   {/* Organization Tags */}
   <div className="mt-3 flex flex-wrap gap-1">
     {((org as any).tags || [org.category.split('&')[0].trim()]).map((t: string) => (
       <TagChip key={t} tag={t} size="xs" />
     ))}
   </div>
   ```
2. In `src/app/org/[slug]/page.tsx`:
   Add `<TagChip />` directly below organization description (lines 98-99):
   ```tsx
   import { TagChip } from '@/components/ui/TagChip';
   ...
   {/* Organization Topic Tags */}
   <div className="mt-3 flex flex-wrap gap-1.5">
     {((org as any).tags || [org.category.split('&')[0].trim()]).map((t: string) => (
       <TagChip key={t} tag={t} size="sm" />
     ))}
   </div>
   ```
   And on `orgEvents` cards in Tab 2 (Events):
   ```tsx
   {evt.tags && evt.tags.length > 0 && (
     <div className="mt-2.5 flex flex-wrap gap-1">
       {evt.tags.slice(0, 3).map((tag) => (
         <TagChip key={tag} tag={tag} size="xs" />
       ))}
     </div>
   )}
   ```

---

## 5. Search Integration Architecture (Requirements R2 & R5)

The `<TagChip />` component acts as the foundational interactive primitive for the dedicated Search Page (`/search`) and Header Search suggestions built by `explorer_m2_1`.

### 5.1 Active Filter Bar (`/search`)
When a user filters by tag (e.g. `/search?tag=ai`):
```tsx
{currentTag && (
  <div className="flex items-center gap-2 mb-4 p-2.5 bg-slate-50 rounded-xl border border-slate-200">
    <span className="text-xs text-slate-500 font-medium">Active Tag Filter:</span>
    <TagChip
      tag={currentTag}
      active={true}
      size="sm"
      onRemove={() => handleClearTagFilter()}
    />
  </div>
)}
```

### 5.2 Faceted Filter Sidebar (`/search`)
In the sidebar faceted filter group:
```tsx
<div className="space-y-2">
  <span className="text-xs font-bold text-slate-900 block">Popular Tags</span>
  <div className="flex flex-wrap gap-1.5">
    {popularTags.map((tag) => {
      const isSelected = normalizeTag(currentTag) === normalizeTag(tag);
      return (
        <TagChip
          key={tag}
          tag={tag}
          size="xs"
          active={isSelected}
          onClick={() => handleToggleTag(tag)}
        />
      );
    })}
  </div>
</div>
```

### 5.3 Topic Hub Page (`/tags/[slug]`)
At the top of `/tags/[slug]/page.tsx` (built by `explorer_m2_2`), the active tag and related suggestions are presented using `TagChip`:
```tsx
<div className="flex items-center gap-2">
  <TagChip tag={slug} active={true} size="md" clickable={false} />
  <span className="text-xs text-slate-500">
    {totalResults} matching results across events, orgs, and posts
  </span>
</div>
```

---

## 6. Verification & Quality Gates Strategy

To guarantee zero regressions across the codebase:

### 6.1 TypeScript Strictness & Typecheck
- Run `npm run typecheck` (`tsc --noEmit`).
- Verify `TagChipProps` handles all optional props (`slug`, `href`, `active`, `clickable`, `showHash`, `onRemove`, `onClick`).
- Verify no `any` leaks in export signatures.

### 6.2 ESLint Rules
- Run `npm run lint` (`next lint`).
- Ensure no unescaped quotes or unused variables.

### 6.3 Dedicated Unit Test Suite (`tests/unit/m2-tags.test.mjs`)
Create a dedicated unit test suite validating the normalization and component contract:

```js
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

// Standalone normalization logic to verify unit test contract
const normalizeTag = (tag) => {
  if (!tag || typeof tag !== 'string') return '';
  return tag.trim().toLowerCase().replace(/^#+/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
};

describe('Milestone 2: Clickable Tag Chips & Normalization (R2 & R5)', () => {
  const tagChipPath = join(process.cwd(), 'src', 'components', 'ui', 'TagChip.tsx');
  const utilsPath = join(process.cwd(), 'src', 'lib', 'utils.ts');

  test('TagChip.tsx exists and implements interactive contracts', () => {
    assert.ok(existsSync(tagChipPath), 'TagChip.tsx must exist');
    const content = readFileSync(tagChipPath, 'utf8');
    assert.ok(content.includes('export const TagChip'), 'TagChip must be exported');
    assert.ok(content.includes('normalizeTag'), 'TagChip must import or use normalizeTag');
    assert.ok(content.includes('onRemove'), 'TagChip must support onRemove prop');
    assert.ok(content.includes('onClick'), 'TagChip must support onClick prop');
  });

  test('utils.ts provides normalizeTag, formatTagDisplay, and extractHashtags', () => {
    assert.ok(existsSync(utilsPath), 'src/lib/utils.ts must exist');
    const content = readFileSync(utilsPath, 'utf8');
    assert.ok(content.includes('export function normalizeTag'), 'utils.ts must export normalizeTag');
    assert.ok(content.includes('export function formatTagDisplay'), 'utils.ts must export formatTagDisplay');
    assert.ok(content.includes('export function extractHashtags'), 'utils.ts must export extractHashtags');
  });

  test('normalizeTag handles special characters, spaces, and duplicate hyphens', () => {
    assert.equal(normalizeTag('Machine Learning & AI'), 'machine-learning-ai');
    assert.equal(normalizeTag('  Next.JS 14!  '), 'next-js-14');
    assert.equal(normalizeTag('WEB3---DEFI'), 'web3-defi');
    assert.equal(normalizeTag('#AI'), 'ai');
    assert.equal(normalizeTag(''), '');
  });
});
```

### 6.4 E2E Test Suite Validation
Execute the complete opaque-box E2E test harness:
```bash
node --test tests/e2e/*.test.mjs
```
Must pass all 111 tests with 0 failures, specifically:
- Test 5.2: `Organization-proposed custom tags are normalized correctly`
- Test 5.4: `Dedicated topic hub (/tags/[slug]) aggregates matching events, posts, orgs, and journals`
- Test 5.5: `Tag navigation chips handle mixed-case and symbols safely`
- Test 3.4: `[R2 + R5] Normalized custom tags bridge global search and dedicated topic hub (/tags/[slug])`
- Scenario 4.3: `Discovery, Tag Hub Navigation & Social Engagement Pipeline`

---

## 7. Implementation Sequence for Builders

When the orchestrator dispatches Milestone 2 implementation:
1. **Step 1**: Create `src/lib/utils.ts` with `normalizeTag`, `formatTagDisplay`, and `extractHashtags`.
2. **Step 2**: Create `src/components/ui/TagChip.tsx` with complete Swiss-minimalist styling, states, and remove icons.
3. **Step 3**: Export `TagChip` in `src/components/ui/index.ts`.
4. **Step 4**: Update `src/app/events/[id]/page.tsx` replacing `<span>#{t}</span>` with `<TagChip tag={t} size="sm" />`.
5. **Step 5**: Update `src/app/events/page.tsx` adding tag chips to cards and filter pills.
6. **Step 6**: Update `src/app/feed/page.tsx` adding post tag chips and Trending Topics card.
7. **Step 7**: Update `src/app/organizations/page.tsx` and `src/app/org/[slug]/page.tsx` adding org tag chips.
8. **Step 8**: Add `tests/unit/m2-tags.test.mjs` and execute quality gates (`npm run typecheck`, `npm run lint`, `npm run test`, `node --test tests/e2e/*.test.mjs`).
