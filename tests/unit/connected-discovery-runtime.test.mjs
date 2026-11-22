import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadTypescript } from '../helpers/load-typescript.mjs';

const { computePostHype, computeEventHype, computeTopHypeItems } = loadTypescript('src/lib/ranking/hype.ts');
const { searchGlobal, searchPage } = loadTypescript('src/lib/search.ts');
const { getTagHubContent } = loadTypescript('src/lib/tags.ts');
const { profileLink } = loadTypescript('src/lib/profile-links.ts');

test('hype uses recorded counts, finite bounded inputs and public audiences without invented views', () => {
  assert.deepEqual(computePostHype({ likes: 2, commentsCount: 1, sharesCount: 1 }), { views: 0, likes: 2, hypeScore: 28 });
  assert.deepEqual(computeEventHype({ registeredCount: 3 }), { views: 0, likes: 3, hypeScore: 15 });
  for (const value of [NaN, Infinity, -1, '200', null, undefined]) {
    assert.deepEqual(computePostHype({ views: value, likes: value, sharesCount: value, commentsCount: value }), { views: 0, likes: 0, hypeScore: 0 });
  }
  const post = { id: 'p', authorName: 'Campus', content: 'Update', tags: [], views: 10, likes: 0 };
  const copy = structuredClone(post);
  const result = computeTopHypeItems([post, { ...post, id: 'private', audience: 'MEMBERS', views: 999999 }], []);
  assert.equal(result.length, 1);
  assert.equal(result[0].href, '/feed#p');
  assert.deepEqual(post, copy);
  assert.equal(computeTopHypeItems([post], [], -1).length, 0);
});

const pool = {
  events: [{ id: 'event', organizerId: 'org', title: 'Build Day', category: 'WORKSHOP', tags: ['Artificial Intelligence'] }],
  organizations: [{ id: 'org', name: 'Builders', category: 'General' }, { id: 'private-org', name: 'Other', category: 'General' }],
  personas: [
    { id: 'public', name: 'Public', skills: ['Artificial Intelligence'] },
    { id: 'private', name: 'Private', skills: ['Secret Rare Skill'], eventPreferences: ['Secret Rare Topic'], fieldVisibility: { skills: 'PRIVATE', eventPreferences: 'CONNECTIONS_ONLY' } },
  ],
  posts: [
    { id: 'post', authorName: 'Builders', organizationId: 'org', content: 'A workshop with #ArtificialIntelligence', tags: ['Artificial Intelligence'], audience: 'CAMPUS' },
    { id: 'private-post', authorName: 'Other', organizationId: 'private-org', content: '#SecretRareTopic', tags: ['Secret Rare Topic'], audience: 'MEMBERS' },
  ],
  journals: [{ id: 'journal', eventId: 'event', title: 'Our report', status: 'PUBLISHED' }, { id: 'draft', eventId: 'event', title: 'Draft report', status: 'DRAFT' }],
  campaigns: [{ id: 'campaign', title: 'Build fund', category: 'Artificial Intelligence' }],
  customTags: ['secret-rare-skill', 'secret-rare-topic'],
};

test('canonical topic search joins event tags to public organizations and published journals in every tab', () => {
  const matches = searchGlobal(pool, '#artificial-intelligence');
  assert.deepEqual(matches.organizations.map(item => item.id), ['org']);
  assert.deepEqual(matches.journals.map(item => item.id), ['journal']);
  for (const [tab, id] of [['Events', 'event'], ['Organizations', 'org'], ['People', 'public'], ['Posts', 'post'], ['Journals', 'journal'], ['Fundraising', 'campaign']]) {
    assert.deepEqual(searchPage(pool, { query: '#artificial-intelligence', tagFilter: 'Artificial Intelligence', categoryTab: tab }).map(item => item.id), [id], tab);
  }
  const hub = getTagHubContent('artificial-intelligence', pool);
  assert.deepEqual(hub.journals.map(item => item.id), ['journal']);
  assert.deepEqual(hub.organizations.map(item => item.id), ['org']);
});

test('private interests, private post tags and draft journals cannot enter search results or topic suggestions', () => {
  for (const query of ['#secret-rare-skill', '#secret-rare-topic']) {
    const result = searchGlobal(pool, query);
    for (const group of Object.values(result)) assert.deepEqual(group, []);
    assert.deepEqual(searchPage(pool, { tagFilter: query }), []);
  }
});

test('profile links support legacy handles and full URLs while rejecting scripts, relative paths and credentials', () => {
  assert.equal(profileLink('github', '@sarah'), 'https://github.com/sarah');
  assert.equal(profileLink('github', 'https://github.com/sarah'), 'https://github.com/sarah');
  assert.equal(profileLink('linkedin', 'sarah'), 'https://www.linkedin.com/in/sarah');
  assert.equal(profileLink('instagram', '@sarah'), 'https://www.instagram.com/sarah');
  assert.equal(profileLink('website', 'campus.example/about'), 'https://campus.example/about');
  for (const value of ['javascript:alert(1)', 'data:text/html,hello', '/settings', 'https://user:pass@example.com']) assert.equal(profileLink('website', value), undefined);
});
