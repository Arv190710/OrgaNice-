import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadTypescript } from '../helpers/load-typescript.mjs';

const { rankFeed, canViewPost, isFollowedPost, postTimestamp } = loadTypescript('src/lib/ranking/rankFeed.ts');
const { computeTopHypeItems } = loadTypescript('src/lib/ranking/hype.ts');
const { searchGlobal, searchPage } = loadTypescript('src/lib/search.ts');
const { getTagHubContent } = loadTypescript('src/lib/tags.ts');
const now = Date.parse('2026-11-08T12:00:00Z');
const makePost = (id, authorId, extra = {}) => ({
  id, authorId, authorName: authorId, authorHandle: `@${authorId}`, authorAvatar: '', authorRole: 'Student',
  isVerifiedOrg: false, content: 'Campus update', type: 'GENERAL', likes: 0, isLiked: false,
  commentsCount: 0, sharesCount: 0, createdAt: '2026-11-08T10:00:00Z', ...extra,
});
const context = (extra = {}) => ({
  viewer: { id: 'viewer', eventPreferences: ['robotics'], skills: [] },
  connections: [], memberships: [], follows: [], userFollows: [], events: [], campaigns: [], now, ...extra,
});

test('cold-start ranking is deterministic, finite and explains each item without mutating its input', () => {
  const posts = [makePost('old', 'one', { createdAt: '2026-11-01T10:00:00Z' }), makePost('new', 'two')];
  const copy = structuredClone(posts);
  const ranked = rankFeed(posts, context());
  assert.equal(ranked[0].item.id, 'new');
  assert.deepEqual(posts, copy);
  assert.deepEqual(rankFeed(posts, context()), ranked);
  for (const entry of ranked) {
    assert.ok(Number.isFinite(entry.score));
    assert.ok(entry.reason.length > 0);
    assert.equal(entry.terms.quality, 0, 'do not invent impression denominators');
  }
});

test('a relevant followed author outranks an irrelevant verification badge', () => {
  const relevant = makePost('relevant', 'peer', { content: 'Robotics workshop' });
  const verified = makePost('verified', 'verified-org', { isVerifiedOrg: true });
  const ranked = rankFeed([verified, relevant], context({ userFollows: [{ userId: 'viewer', targetUserId: 'peer' }] }));
  assert.equal(ranked[0].item.id, 'relevant');
  assert.match(ranked[0].reason, /Because you follow peer/);
});

test('connections-only and members-only audiences enforce consent and active membership', () => {
  const peer = makePost('connection', 'peer', { audience: 'CONNECTIONS' });
  const members = makePost('members', 'peer', { audience: 'MEMBERS', organizationId: 'org' });
  assert.equal(canViewPost(peer, context()), false);
  assert.equal(canViewPost(peer, context({ connections: [{ userId: 'viewer', targetUserId: 'peer', status: 'PENDING' }] })), false);
  assert.equal(canViewPost(peer, context({ connections: [{ userId: 'viewer', targetUserId: 'peer', status: 'CONNECTED' }] })), true);
  assert.equal(canViewPost(members, context({ memberships: [{ userId: 'viewer', organizationId: 'org', status: 'PENDING' }] })), false);
  assert.equal(canViewPost(members, context({ memberships: [{ userId: 'viewer', organizationId: 'org', status: 'ACTIVE' }] })), true);
  assert.deepEqual(rankFeed([peer, members], context()), []);
});

test('Following requires explicit follows and retains chronological ordering', () => {
  const ctx = context({
    userFollows: [{ userId: 'viewer', targetUserId: 'peer' }],
    connections: [{ userId: 'viewer', targetUserId: 'connection-only', status: 'CONNECTED' }],
  });
  const posts = [makePost('old', 'peer', { createdAt: '2026-11-01T10:00:00Z' }), makePost('connected', 'connection-only'), makePost('new', 'peer'), makePost('org-post', 'peer', { organizationId: 'org', authorType: 'ORGANIZATION' })];
  const following = posts.filter((post) => isFollowedPost(post, ctx)).sort((a, b) => postTimestamp(b) - postTimestamp(a));
  assert.deepEqual(following.map((post) => post.id), ['new', 'old']);
});

test('seen items are demoted and expired or muted content is excluded', () => {
  const posts = [makePost('seen', 'one'), makePost('unseen', 'two'), makePost('expired', 'three', { campaignId: 'campaign', type: 'CAMPAIGN' }), makePost('muted', 'muted')];
  const result = rankFeed(posts, context({ seenPostIds: ['seen'], mutedAuthorIds: ['muted'], campaigns: [{ id: 'campaign', deadline: '2026-11-01', status: 'ACTIVE' }] }));
  assert.deepEqual(result.map((entry) => entry.item.id), ['unseen', 'seen']);
});

test('author bursts are diversified when other authors are available', () => {
  const posts = [1, 2, 3, 4].map((n) => makePost(`spam-${n}`, 'same', { content: 'Robotics' }));
  posts.push(makePost('other', 'other'), makePost('another', 'another'));
  const result = rankFeed(posts, context());
  for (let i = 2; i < result.length - 1; i++) {
    assert.ok(new Set(result.slice(i - 2, i + 1).map((entry) => entry.item.authorId)).size > 1);
  }
});

test('a tiny engagement sample does not beat an established high-quality sample', () => {
  const result = rankFeed([makePost('tiny', 'one', { likes: 1 }), makePost('established', 'two', { likes: 80 })], context({ impressions: { tiny: 1, established: 100 } }));
  assert.equal(result[0].item.id, 'established');
});

test('public search and tag hubs never expose restricted posts or draft journals', () => {
  const pool = {
    events: [], organizations: [], personas: [], campaigns: [],
    posts: [makePost('public', 'one', { content: 'robotics' }), makePost('private', 'two', { content: 'robotics', audience: 'CONNECTIONS' })],
    journals: [{ id: 'draft', status: 'DRAFT', title: 'robotics', summary: 'robotics' }, { id: 'published', status: 'PUBLISHED', title: 'robotics', summary: 'robotics' }],
  };
  assert.deepEqual(searchGlobal(pool, 'robotics').posts.map((item) => item.id), ['public']);
  assert.deepEqual(searchGlobal(pool, 'robotics').journals.map((item) => item.id), ['published']);
  assert.deepEqual(searchPage(pool, { query: '', categoryTab: 'Posts' }).map((item) => item.id), ['public']);
  assert.deepEqual(getTagHubContent('robotics', pool).posts.map((item) => item.id), ['public']);
  assert.deepEqual(getTagHubContent('robotics', pool).journals.map((item) => item.id), ['published']);
});

test('computeTopHypeItems ranks the top 5 posts and events by hype score (views + weighted likes)', () => {
  const posts = [
    makePost('p1', 'u1', { views: 4000, likes: 200, commentsCount: 10, sharesCount: 10 }),
    makePost('p2', 'u2', { views: 800, likes: 20, commentsCount: 2, sharesCount: 1 }),
    makePost('p3', 'u3', { views: 2500, likes: 120, commentsCount: 5, sharesCount: 4 }),
  ];
  const events = [
    {
      id: 'e1',
      title: 'Mega Campus Fest',
      slug: 'mega-fest',
      posterUrl: '/images/fallback.svg',
      organizerId: 'org-1',
      organizerName: 'BEM',
      organizerLogo: '/images/fallback.svg',
      isOrganizerVerified: true,
      category: 'CONCERT',
      description: 'Annual gala',
      date: '2026-12-19',
      time: '18:00',
      location: 'Main Hall',
      isOnline: false,
      registrationDeadline: '2026-12-15',
      fee: 0,
      maxParticipants: 2000,
      registeredCount: 1500,
      registeredUserIds: [],
      tags: ['Music Festival'],
      views: 6000,
    },
    {
      id: 'e2',
      title: 'AI Hackathon',
      slug: 'ai-hack',
      posterUrl: '/images/fallback.svg',
      organizerId: 'org-1',
      organizerName: 'Tech Club',
      organizerLogo: '/images/fallback.svg',
      isOrganizerVerified: true,
      category: 'COMPETITION',
      description: '36h build',
      date: '2026-11-14',
      time: '08:00',
      location: 'Hall B',
      isOnline: false,
      registrationDeadline: '2026-11-05',
      fee: 0,
      maxParticipants: 400,
      registeredCount: 300,
      registeredUserIds: [],
      tags: ['Hackathon', 'AI'],
      views: 3500,
    },
    {
      id: 'e3',
      title: 'Small Meetup',
      slug: 'small-meetup',
      posterUrl: '/images/fallback.svg',
      organizerId: 'org-1',
      organizerName: 'Tech Club',
      organizerLogo: '/images/fallback.svg',
      isOrganizerVerified: false,
      category: 'ACADEMIC',
      description: 'Study group',
      date: '2026-11-20',
      time: '16:00',
      location: 'Room 101',
      isOnline: false,
      registrationDeadline: '2026-11-19',
      fee: 0,
      maxParticipants: 30,
      registeredCount: 10,
      registeredUserIds: [],
      tags: ['Study'],
      views: 120,
    },
  ];

  const top5 = computeTopHypeItems(posts, events, 5);
  assert.equal(top5.length, 5);
  assert.equal(top5[0].entityId, 'e1');
  assert.equal(top5[0].rank, 1);
  assert.ok(top5[0].hypeScore > top5[1].hypeScore);
  assert.ok(!top5.some((item) => item.entityId === 'e3'), 'lowest hype item is excluded from top 5');
});

test('searchGlobal and searchPage support #tag queries and cross-entity tag filtering', () => {
  const pool = {
    events: [{ id: 'evt-1', title: 'HackFest', category: 'COMPETITION', description: 'Build', organizerName: 'Tech', tags: ['Artificial Intelligence', 'Hackathon'], fee: 0, isOnline: false, isOrganizerVerified: true }],
    organizations: [{ id: 'org-1', name: 'Robotics Guild', category: 'Technology & Robotics', mission: 'Build robots', description: 'Robotics club', verifiedStatus: 'VERIFIED' }],
    personas: [{ id: 'u-1', name: 'Sarah', handle: '@sarah', roleTitle: 'Student', skills: ['TypeScript'], eventPreferences: ['Hackathon', 'Robotics'], isInstitutionVerified: true }],
    posts: [makePost('post-1', 'u-1', { content: 'Ready for #hackathon season!', tags: ['hackathon', 'open-source'] })],
    journals: [],
    campaigns: [],
    customTags: ['hackathon', 'robotics', 'open-source'],
  };

  const hashSearch = searchGlobal(pool, '#hackathon');
  assert.equal(hashSearch.events.length, 1);
  assert.equal(hashSearch.posts.length, 1);
  assert.equal(hashSearch.people.length, 1);
  assert.ok(hashSearch.tags.includes('hackathon'));

  const filteredAll = searchPage(pool, { query: '', categoryTab: 'All', tagFilter: 'robotics' });
  assert.ok(filteredAll.some((item) => item.entityType === 'Organization' && item.id === 'org-1'));
  assert.ok(filteredAll.some((item) => item.entityType === 'People' && item.id === 'u-1'));
});
