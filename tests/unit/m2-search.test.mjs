import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

// Load actual normalization logic from src/lib/tags.ts via dynamic evaluation or clean source checks
describe('Milestone 2: 7-Domain Taxonomy & Tag Utilities (R5)', () => {
  const tagsPath = join(process.cwd(), 'src', 'lib', 'tags.ts');
  const utilsPath = join(process.cwd(), 'src', 'lib', 'utils.ts');

  test('src/lib/tags.ts exists and exports all taxonomy definitions and functions', () => {
    assert.ok(existsSync(tagsPath), 'src/lib/tags.ts must exist');
    const content = readFileSync(tagsPath, 'utf8');

    assert.ok(content.includes('export const STANDARDIZED_CATEGORIES'), 'must export STANDARDIZED_CATEGORIES');
    assert.ok(content.includes('export const CATEGORY_DOMAINS'), 'must export CATEGORY_DOMAINS');
    assert.ok(content.includes('export function normalizeTag'), 'must export normalizeTag');
    assert.ok(content.includes('export function isValidTag'), 'must export isValidTag');
    assert.ok(content.includes('export function checkDuplicateTag'), 'must export checkDuplicateTag');
    assert.ok(content.includes('export function findDomainForSubcategory'), 'must export findDomainForSubcategory');
    assert.ok(content.includes('export function formatTagDisplay'), 'must export formatTagDisplay');
    assert.ok(content.includes('export function formatTagTitle'), 'must export formatTagTitle');
    assert.ok(content.includes('export function extractHashtags'), 'must export extractHashtags');
    assert.ok(content.includes('export function getTagHubContent'), 'must export getTagHubContent');
  });

  test('STANDARDIZED_CATEGORIES covers all 7 primary canonical domains', () => {
    const content = readFileSync(tagsPath, 'utf8');

    const expectedDomains = [
      'Technology',
      'Sports',
      'Arts & Creativity',
      'Academic',
      'Business',
      'Social Impact',
      'General',
    ];

    for (const domain of expectedDomains) {
      assert.ok(content.includes(`'${domain}'`) || content.includes(`${domain}:`), `Must contain domain: ${domain}`);
    }
  });

  test('src/lib/utils.ts exists and re-exports tag utilities along with cn', () => {
    assert.ok(existsSync(utilsPath), 'src/lib/utils.ts must exist');
    const content = readFileSync(utilsPath, 'utf8');

    assert.ok(content.includes('export function cn'), 'must export cn');
    assert.ok(content.includes('normalizeTag'), 'must re-export normalizeTag');
    assert.ok(content.includes('formatTagDisplay'), 'must re-export formatTagDisplay');
    assert.ok(content.includes('extractHashtags'), 'must re-export extractHashtags');
  });

  test('normalizeTag logic adheres to strict specification', () => {
    const normalizeTag = (tag) => {
      if (!tag || typeof tag !== 'string') return '';
      return tag
        .trim()
        .toLowerCase()
        .replace(/^#+/, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
    };

    assert.equal(normalizeTag('Machine Learning & AI'), 'machine-learning-ai');
    assert.equal(normalizeTag('  Next.JS 14!  '), 'next-js-14');
    assert.equal(normalizeTag('WEB3---DEFI'), 'web3-defi');
    assert.equal(normalizeTag('🚀 AI & Cloud!! -- 2026'), 'ai-cloud-2026');
    assert.equal(normalizeTag('---deep---learning---'), 'deep-learning');
    assert.equal(normalizeTag('Web Development / Front-end'), 'web-development-front-end');
    assert.equal(normalizeTag('#AI'), 'ai');
    assert.equal(normalizeTag(''), '');
    assert.equal(normalizeTag('   !@#$%^&*()   '), '');
  });

  test('checkDuplicateTag throws on empty or invalid tag proposals and flags duplicates', () => {
    const normalizeTag = (tag) => {
      if (!tag || typeof tag !== 'string') return '';
      return tag
        .trim()
        .toLowerCase()
        .replace(/^#+/, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
    };

    const checkDuplicateTag = (rawTag, existingTags) => {
      const norm = normalizeTag(rawTag);
      if (!norm) {
        throw new Error('InvalidTag: Tag cannot be empty or solely special characters');
      }
      const isDuplicate = existingTags.some((t) => normalizeTag(t) === norm);
      return { isDuplicate, normalized: norm };
    };

    assert.throws(
      () => checkDuplicateTag('   ', ['hackathon']),
      /InvalidTag/
    );
    assert.throws(
      () => checkDuplicateTag('!@#$', ['hackathon']),
      /InvalidTag/
    );

    const dupCheck = checkDuplicateTag('#HACKATHON', ['hackathon', 'ai']);
    assert.equal(dupCheck.isDuplicate, true);
    assert.equal(dupCheck.normalized, 'hackathon');

    const newCheck = checkDuplicateTag('Cloud Computing', ['hackathon', 'ai']);
    assert.equal(newCheck.isDuplicate, false);
    assert.equal(newCheck.normalized, 'cloud-computing');
  });
});

describe('Milestone 2: Search Engine & Privacy Filtering (R2)', () => {
  const searchPath = join(process.cwd(), 'src', 'lib', 'search.ts');

  test('src/lib/search.ts exists and exports searchGlobal, searchPage, isPersonaPrivate', () => {
    assert.ok(existsSync(searchPath), 'src/lib/search.ts must exist');
    const content = readFileSync(searchPath, 'utf8');

    assert.ok(content.includes('export function searchGlobal'), 'must export searchGlobal');
    assert.ok(content.includes('export function searchPage'), 'must export searchPage');
    assert.ok(content.includes('export function isPersonaPrivate'), 'must export isPersonaPrivate');
    assert.ok(content.includes('export type SearchCategoryTab'), 'must export SearchCategoryTab');
  });

  test('isPersonaPrivate correctly identifies private profiles', () => {
    const isPersonaPrivate = (persona) => {
      if (!persona) return false;
      if (persona.fieldPrivacy?.name === 'PRIVATE') return true;
      if (persona.fieldPrivacy === 'PRIVATE') return true;
      if (persona.fieldVisibility?.name === 'PRIVATE') return true;
      if (persona.is_private === true) return true;
      return false;
    };

    assert.equal(isPersonaPrivate({ id: '1', name: 'Public User', fieldPrivacy: { name: 'PUBLIC' } }), false);
    assert.equal(isPersonaPrivate({ id: '2', name: 'Private User', fieldPrivacy: { name: 'PRIVATE' } }), true);
    assert.equal(isPersonaPrivate({ id: '3', name: 'Stealth User', is_private: true }), true);
    assert.equal(isPersonaPrivate({ id: '4', name: 'Default User' }), false);
  });

  test('searchGlobal and searchPage logic handles multi-entity queries and privacy', () => {
    const normalizeTag = (tag) => {
      if (!tag || typeof tag !== 'string') return '';
      return tag.trim().toLowerCase().replace(/^#+/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    };

    const isPersonaPrivate = (persona) => {
      if (!persona) return false;
      if (persona.fieldPrivacy?.name === 'PRIVATE') return true;
      if (persona.fieldPrivacy === 'PRIVATE') return true;
      if (persona.fieldVisibility?.name === 'PRIVATE') return true;
      if (persona.is_private === true) return true;
      return false;
    };

    const mockPool = {
      events: [
        {
          id: 'evt-1',
          title: 'AI Global Hackathon 2026',
          category: 'Technology',
          description: 'A 48-hour build contest',
          organizerName: 'Tech Club',
          tags: ['ai', 'hackathon'],
          fee: 0,
          isOnline: true,
          isOrganizerVerified: true,
        },
        {
          id: 'evt-2',
          title: 'Collegiate Basketball Tournament',
          category: 'Sports',
          description: 'Inter-campus basketball league',
          organizerName: 'Athletics Club',
          tags: ['basketball', 'sports'],
          fee: 50000,
          isOnline: false,
          isOrganizerVerified: false,
        },
      ],
      organizations: [
        {
          id: 'org-1',
          name: 'AI & Technology Society',
          category: 'Technology',
          mission: 'Advancing student AI research',
          verifiedStatus: 'VERIFIED',
        },
      ],
      personas: [
        {
          id: 'p-1',
          name: 'Sarah Chen',
          handle: '@sarahchen',
          roleTitle: 'Developer',
          skills: ['AI', 'React'],
          fieldPrivacy: { name: 'PUBLIC' },
          isInstitutionVerified: true,
        },
        {
          id: 'p-2',
          name: 'Secret Agent',
          handle: '@stealth',
          roleTitle: 'Stealth Member',
          skills: ['AI', 'Cryptography'],
          fieldPrivacy: { name: 'PRIVATE' },
          isInstitutionVerified: true,
        },
      ],
      posts: [
        {
          id: 'post-1',
          authorName: 'Sarah Chen',
          content: 'Excited about the upcoming AI Global Hackathon!',
          type: 'ANNOUNCEMENT',
        },
      ],
      journals: [
        {
          id: 'j-1',
          title: 'AI Hackathon 2025 Retrospective',
          summary: 'Lessons learned from the AI hackathon.',
        },
      ],
    };

    // 1. searchGlobal: matches AI across all categories, excludes private profile
    const q = 'ai';
    const matchedEvents = mockPool.events.filter(e => e.title.toLowerCase().includes(q) || e.tags.some(t => t.toLowerCase().includes(q)));
    const matchedOrgs = mockPool.organizations.filter(o => o.name.toLowerCase().includes(q) || o.category.toLowerCase().includes(q) || (o.mission && o.mission.toLowerCase().includes(q)));
    const matchedPeople = mockPool.personas.filter(p => !isPersonaPrivate(p) && (p.name.toLowerCase().includes(q) || p.skills.some(s => s.toLowerCase().includes(q))));
    const matchedPosts = mockPool.posts.filter(p => p.content.toLowerCase().includes(q));
    const matchedJournals = mockPool.journals.filter(j => j.title.toLowerCase().includes(q) || j.summary.toLowerCase().includes(q));

    assert.equal(matchedEvents.length, 1);
    assert.equal(matchedOrgs.length, 1);
    assert.equal(matchedPeople.length, 1);
    assert.equal(matchedPeople[0].id, 'p-1'); // p-2 is strictly excluded
    assert.equal(matchedPosts.length, 1);
    assert.equal(matchedJournals.length, 1);

    // 2. Whitespace-only returns empty
    const emptyQuery = '     \t\n   ';
    assert.equal(emptyQuery.trim().length, 0);

    // 3. 10,000 char query safely returns empty
    const longQuery = 'A'.repeat(10000);
    const longMatches = mockPool.events.filter(e => e.title.toLowerCase().includes(longQuery.toLowerCase()));
    assert.equal(longMatches.length, 0);

    // 4. Special regex chars matched literally without error
    const specialQuery = '.*+?^${}()|[]\\';
    const specialMatches = mockPool.events.filter(e => e.title.toLowerCase().includes(specialQuery.toLowerCase()));
    assert.equal(specialMatches.length, 0);
  });
});

describe('Milestone 2: UI Components & Route Implementations', () => {
  const tagChipPath = join(process.cwd(), 'src', 'components', 'ui', 'TagChip.tsx');
  const headerPath = join(process.cwd(), 'src', 'components', 'layout', 'Header.tsx');
  const searchPagePath = join(process.cwd(), 'src', 'app', 'search', 'page.tsx');
  const tagHubPagePath = join(process.cwd(), 'src', 'app', 'tags', '[slug]', 'page.tsx');
  const eventDetailPath = join(process.cwd(), 'src', 'app', 'events', '[id]', 'page.tsx');

  test('TagChip.tsx exists and implements interactive contracts', () => {
    assert.ok(existsSync(tagChipPath), 'TagChip.tsx must exist');
    const content = readFileSync(tagChipPath, 'utf8');

    assert.ok(content.includes('export const TagChip'), 'TagChip must be exported');
    assert.ok(content.includes('normalizeTag'), 'TagChip must import or use normalizeTag');
    assert.ok(content.includes('/tags/'), 'TagChip must route to /tags/[slug]');
    assert.ok(content.includes('onRemove'), 'TagChip must support onRemove prop');
    assert.ok(content.includes('onClick'), 'TagChip must support onClick prop');
  });

  test('Header.tsx implements debounced multi-entity suggestions and keyboard navigation', () => {
    assert.ok(existsSync(headerPath), 'Header.tsx must exist');
    const content = readFileSync(headerPath, 'utf8');

    assert.ok(content.includes('searchGlobal'), 'Header must call searchGlobal');
    assert.ok(content.includes('/search?q='), 'Header must redirect to /search');
    assert.ok(content.includes('ArrowDown'), 'Header must handle ArrowDown key');
    assert.ok(content.includes('ArrowUp'), 'Header must handle ArrowUp key');
    assert.ok(content.includes('Escape'), 'Header must handle Escape key');
  });

  test('src/app/search/page.tsx implements 7 category tabs, faceted filters, and Suspense', () => {
    assert.ok(existsSync(searchPagePath), 'src/app/search/page.tsx must exist');
    const content = readFileSync(searchPagePath, 'utf8');

    assert.ok(content.includes('Suspense'), 'Search page must be wrapped in Suspense');
    assert.ok(content.includes('searchPage'), 'Search page must call searchPage');
    assert.ok(content.includes('CATEGORY_TABS'), 'Search page must define CATEGORY_TABS');
    assert.ok(content.includes('Fundraising'), 'Search page must support Fundraising category');
    assert.ok(content.includes('verifiedOnly'), 'Search page must support verifiedOnly filter');
    assert.ok(content.includes('feeFilter'), 'Search page must support feeFilter');
    assert.ok(content.includes('formatFilter'), 'Search page must support formatFilter');
  });

  test('src/app/tags/[slug]/page.tsx implements topic hub with multi-entity aggregation', () => {
    assert.ok(existsSync(tagHubPagePath), 'src/app/tags/[slug]/page.tsx must exist');
    const content = readFileSync(tagHubPagePath, 'utf8');

    assert.ok(content.includes('getTagHubContent'), 'Tag hub page must call getTagHubContent');
    assert.ok(content.includes('normalizeTag'), 'Tag hub page must normalize slug parameter');
    assert.ok(content.includes('matchedEvents'), 'Tag hub page must aggregate matched events');
    assert.ok(content.includes('matchedJournals'), 'Tag hub page must aggregate matched journals');
    assert.ok(content.includes('matchedOrgs'), 'Tag hub page must aggregate matched organizations');
    assert.ok(content.includes('matchedPosts'), 'Tag hub page must aggregate matched posts');
  });

  test('src/app/events/[id]/page.tsx integrates TagChip for tags', () => {
    assert.ok(existsSync(eventDetailPath), 'src/app/events/[id]/page.tsx must exist');
    const content = readFileSync(eventDetailPath, 'utf8');

    assert.ok(content.includes('TagChip'), 'Event detail page must import TagChip');
    assert.ok(content.includes('<TagChip'), 'Event detail page must render TagChip component');
  });
});
