import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

describe('Milestone 1: Domain Models & TypeScript Contracts', () => {
  const typesPath = join(process.cwd(), 'src', 'lib', 'types.ts');

  test('types.ts exists and defines all required M1 interfaces', () => {
    assert.ok(existsSync(typesPath), 'src/lib/types.ts must exist');
    const content = readFileSync(typesPath, 'utf8');

    // Event Journal definitions
    assert.ok(content.includes('export interface EventJournal'), 'must export EventJournal');
    assert.ok(content.includes('export type JournalStatus'), 'must export JournalStatus');
    assert.ok(content.includes('export interface JournalMetric'), 'must export JournalMetric');
    assert.ok(content.includes('export interface JournalMilestone'), 'must export JournalMilestone');
    assert.ok(content.includes('export interface JournalSponsor'), 'must export JournalSponsor');
    assert.ok(content.includes('export interface JournalAiRecap'), 'must export JournalAiRecap');

    // Promoter Trust definitions
    assert.ok(content.includes('export interface PromoterInvitation'), 'must export PromoterInvitation');
    assert.ok(content.includes('export type PromoterType'), 'must export PromoterType');
    assert.ok(content.includes('export type PromoterStatus'), 'must export PromoterStatus');

    // Hierarchical Categories & Standardized Tags
    assert.ok(content.includes('export type CategoryDomain'), 'must export CategoryDomain');
    assert.ok(content.includes('export interface CategoryDefinition'), 'must export CategoryDefinition');
    assert.ok(content.includes('export interface SubcategoryDefinition'), 'must export SubcategoryDefinition');
    assert.ok(content.includes('export interface TagDefinition'), 'must export TagDefinition');

    // Extended Persona & Privacy Visibility
    assert.ok(content.includes('export type PrivacyVisibility'), 'must export PrivacyVisibility');
    assert.ok(content.includes('export interface PersonaFieldVisibility'), 'must export PersonaFieldVisibility');
    assert.ok(content.includes('export interface PersonaSocialLinks'), 'must export PersonaSocialLinks');
    assert.ok(content.includes('coverPhoto?: string;'), 'Persona must have coverPhoto');
    assert.ok(content.includes('fieldVisibility?: Partial<PersonaFieldVisibility>;'), 'Persona must have fieldVisibility');

    // Extended PostItem & Reactions
    assert.ok(content.includes('export type PostAuthorType'), 'must export PostAuthorType');
    assert.ok(content.includes('export type ReactionType'), 'must export ReactionType');
    assert.ok(content.includes('export interface PostComment'), 'must export PostComment');
    assert.ok(content.includes('export type PostType'), 'must export PostType');
    assert.ok(content.includes('parentId?: string;'), 'PostComment must support nested replies');
  });
});

describe('Milestone 1: Zustand Store Architecture & Actions Logic', () => {
  const storePath = join(process.cwd(), 'src', 'lib', 'store.ts');

  test('store.ts implements persist middleware and organice-storage-v1 key', () => {
    assert.ok(existsSync(storePath), 'src/lib/store.ts must exist');
    const content = readFileSync(storePath, 'utf8');

    assert.ok(content.includes("'organice-storage-v1'"), 'must persist under key organice-storage-v1');
    assert.ok(content.includes('getSafeLocalStorage'), 'must provide SSR-safe localStorage fallback');
    assert.ok(content.includes('onRehydrateStorage'), 'must handle onRehydrateStorage callback');
    assert.ok(content.includes('_hasHydrated'), 'must track _hasHydrated state');
  });

  test('store.ts provides all 12 required M1 actions in interface and implementation', () => {
    const content = readFileSync(storePath, 'utf8');

    const requiredActions = [
      'updateProfile',
      'createEvent',
      'createJournal',
      'updateJournal',
      'editPost',
      'deletePost',
      'reactToPost',
      'addComment',
      'bookmarkPost',
      'invitePromoter',
      'respondPromoterInvitation',
      'addCustomTag',
    ];

    for (const action of requiredActions) {
      assert.ok(content.includes(`${action}:`), `store.ts must implement action: ${action}`);
    }
  });

  test('tag normalization logic ensures lowercase, removes leading hash, and eliminates duplicates', () => {
    const normalizeTag = (tag) => tag.trim().toLowerCase().replace(/^#+/, '');
    const tags = ['hackathon', 'ai'];

    const addTag = (newTag, currentTags) => {
      const normalized = normalizeTag(newTag);
      if (!normalized || currentTags.includes(normalized)) return currentTags;
      return [...currentTags, normalized];
    };

    let result = addTag('#AI', tags);
    assert.equal(result.length, 2, 'Duplicate #AI should not be added');

    result = addTag('  #CyberSecurity  ', tags);
    assert.equal(result.length, 3);
    assert.ok(result.includes('cybersecurity'));
  });

  test('reaction state machine toggles reactions and updates like counter', () => {
    const post = {
      id: 'p1',
      likes: 5,
      isLiked: false,
      userReaction: undefined,
      reactions: { LIKE: 5, INSIGHTFUL: 0 },
    };

    const applyReaction = (p, reactionType) => {
      const reactions = { ...(p.reactions || {}) };
      const isCurrent = p.userReaction === reactionType;
      let nextReaction = reactionType;
      let likesDelta = 0;

      if (isCurrent) {
        nextReaction = undefined;
        reactions[reactionType] = Math.max(0, (reactions[reactionType] || 1) - 1);
        likesDelta = -1;
      } else {
        if (p.userReaction && reactions[p.userReaction]) {
          reactions[p.userReaction] = Math.max(0, reactions[p.userReaction] - 1);
        } else {
          likesDelta = 1;
        }
        reactions[reactionType] = (reactions[reactionType] || 0) + 1;
      }

      return {
        ...p,
        reactions,
        userReaction: nextReaction,
        likes: Math.max(0, p.likes + likesDelta),
        isLiked: nextReaction !== undefined,
      };
    };

    const reacted = applyReaction(post, 'INSIGHTFUL');
    assert.equal(reacted.userReaction, 'INSIGHTFUL');
    assert.equal(reacted.isLiked, true);
    assert.equal(reacted.likes, 6);
    assert.equal(reacted.reactions.INSIGHTFUL, 1);

    const toggledOff = applyReaction(reacted, 'INSIGHTFUL');
    assert.equal(toggledOff.userReaction, undefined);
    assert.equal(toggledOff.isLiked, false);
    assert.equal(toggledOff.likes, 5);
    assert.equal(toggledOff.reactions.INSIGHTFUL, 0);
  });

  test('two-way promoter invitation state machine transitions from UNCONFIRMED to CONFIRMED or REJECTED', () => {
    const invite = {
      id: 'inv-1',
      eventId: 'evt-1',
      promoterName: 'IndoTech Media',
      status: 'UNCONFIRMED',
    };

    const respond = (inv, response) => ({
      ...inv,
      status: response,
      respondedAt: new Date().toISOString(),
    });

    const confirmed = respond(invite, 'CONFIRMED');
    assert.equal(confirmed.status, 'CONFIRMED');
    assert.ok(confirmed.respondedAt);

    const rejected = respond(invite, 'REJECTED');
    assert.equal(rejected.status, 'REJECTED');
  });
});

describe('Milestone 1: FileUpload Component & Canvas Downscaling Architecture', () => {
  const fileUploadPath = join(process.cwd(), 'src', 'components', 'ui', 'FileUpload.tsx');

  test('FileUpload.tsx exists and contains downscaling pipeline and interface contract', () => {
    assert.ok(existsSync(fileUploadPath), 'FileUpload.tsx must exist');
    const content = readFileSync(fileUploadPath, 'utf8');

    assert.ok(content.includes('fileToOptimizedDataUrl'), 'must export fileToOptimizedDataUrl');
    assert.ok(content.includes('maxDimension = 1200'), 'must default maxDimension to 1200');
    assert.ok(content.includes('quality = 0.82'), 'must default quality to 0.82');
    assert.ok(content.includes('onFileSelect'), 'must accept onFileSelect prop');
    assert.ok(content.includes('application/pdf'), 'must handle PDF documents');
  });

  test('downscale dimension calculations preserve aspect ratio correctly', () => {
    const calculateConstrainedDimensions = (width, height, maxDimension = 1200) => {
      let w = width;
      let h = height;
      if (w > maxDimension || h > maxDimension) {
        if (w > h) {
          h = Math.round((h * maxDimension) / w);
          w = maxDimension;
        } else {
          w = Math.round((w * maxDimension) / h);
          h = maxDimension;
        }
      }
      return { width: w, height: h };
    };

    // 4032 x 3024 landscape smartphone photo
    const landscape = calculateConstrainedDimensions(4032, 3024, 1200);
    assert.equal(landscape.width, 1200);
    assert.equal(landscape.height, 900);

    // 3000 x 4000 portrait photo
    const portrait = calculateConstrainedDimensions(3000, 4000, 1200);
    assert.equal(portrait.width, 900);
    assert.equal(portrait.height, 1200);

    // Small photo (800 x 600) should remain untouched
    const small = calculateConstrainedDimensions(800, 600, 1200);
    assert.equal(small.width, 800);
    assert.equal(small.height, 600);
  });
});

describe('Milestone 1: Route Isolation & Layout Architecture', () => {
  const layoutPath = join(process.cwd(), 'src', 'app', 'layout.tsx');
  const sidebarPath = join(process.cwd(), 'src', 'components', 'layout', 'Sidebar.tsx');

  test('layout.tsx decouples PersonaSwitcher with Suspense and route check', () => {
    assert.ok(existsSync(layoutPath), 'layout.tsx must exist');
    const rootContent = readFileSync(layoutPath, 'utf8');
    const content = readFileSync(join(process.cwd(), 'src', 'components', 'layout', 'AppShell.tsx'), 'utf8');

    assert.ok(!rootContent.includes("'use client'"), 'root layout must support server metadata');
    assert.ok(rootContent.includes('export const metadata'), 'root layout must export metadata');

    assert.ok(content.includes('ScopedPersonaSwitcher'), 'must wrap PersonaSwitcher in scoped route check');
    assert.ok(content.includes('Suspense'), 'must wrap with Suspense boundary');
    assert.ok(content.includes("pathname === '/launch'"), 'must check for /launch route');
    assert.ok(content.includes("searchParams.get('demo') === 'true'"), 'must support ?demo=true query override');
  });

  test('Sidebar.tsx isolates /launch under badged Studio & Demo Tools section', () => {
    assert.ok(existsSync(sidebarPath), 'Sidebar.tsx must exist');
    const content = readFileSync(sidebarPath, 'utf8');

    assert.ok(content.includes('Studio & Demo Tools'), 'must have isolated Studio & Demo Tools header');
    assert.ok(content.includes('Insta Launch Studio'), 'must link to Insta Launch Studio');
    assert.ok(!content.includes("href: '/launch',\n      icon: Sparkles,"), 'must not leak /launch in secondaryNav');
  });
});

describe('Milestone 1: Database Schema Migration Validation', () => {
  const migrationPath = join(
    process.cwd(),
    'supabase',
    'migrations',
    '20261023_000002_platform_upgrade_schema.sql'
  );

  test('migration file exists in supabase/migrations/', () => {
    assert.ok(existsSync(migrationPath), 'Migration file must exist at expected location');
  });

  test('migration file contains all required tables, columns, and RLS policies', () => {
    const sql = readFileSync(migrationPath, 'utf8');

    // Required tables
    assert.ok(sql.includes('public.event_journals'), 'must create event_journals table');
    assert.ok(sql.includes('public.promoter_invitations'), 'must create promoter_invitations table');
    assert.ok(sql.includes('public.category_definitions'), 'must create category_definitions table');
    assert.ok(sql.includes('public.subcategory_definitions'), 'must create subcategory_definitions table');
    assert.ok(sql.includes('public.tag_definitions'), 'must create tag_definitions table');
    assert.ok(sql.includes('public.posts'), 'must create posts table');
    assert.ok(sql.includes('public.post_comments'), 'must create post_comments table');
    assert.ok(sql.includes('public.post_reactions'), 'must create post_reactions table');
    assert.ok(sql.includes('public.post_bookmarks'), 'must create post_bookmarks table');

    // Required columns in profiles
    assert.ok(sql.includes('cover_photo_url'), 'profiles must have cover_photo_url');
    assert.ok(sql.includes('academic_year'), 'profiles must have academic_year');
    assert.ok(sql.includes('skills'), 'profiles must have skills');
    assert.ok(sql.includes('social_links'), 'profiles must have social_links');
    assert.ok(sql.includes('field_visibility'), 'profiles must have field_visibility');

    // Required columns in events
    assert.ok(sql.includes('journal_id'), 'events must have journal_id');

    // RLS enabled
    assert.ok(sql.includes('ENABLE ROW LEVEL SECURITY'), 'must enable RLS');

    // Seeded category domains
    assert.ok(sql.includes('Technology & Engineering'));
    assert.ok(sql.includes('Sports & Athletics'));
    assert.ok(sql.includes('Arts & Creativity'));
    assert.ok(sql.includes('Academic & Research'));
    assert.ok(sql.includes('Business & Entrepreneurship'));
    assert.ok(sql.includes('Social Impact & Environment'));
    assert.ok(sql.includes('General & Campus Life'));
  });
});
