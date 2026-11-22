import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

describe('Organice Improvements: User Profiles & Role Independence', () => {
  const typesPath = join(process.cwd(), 'src', 'lib', 'types.ts');
  const dataPath = join(process.cwd(), 'src', 'lib', 'data.ts');
  const profilePath = join(process.cwd(), 'src', 'app', 'profile', '[id]', 'page.tsx');

  test('types.ts defines OrganizationMembership and EventParticipation contracts', () => {
    assert.ok(existsSync(typesPath), 'types.ts must exist');
    const content = readFileSync(typesPath, 'utf8');

    assert.ok(content.includes('export interface OrganizationMembership'), 'must define OrganizationMembership');
    assert.ok(content.includes('export type MembershipStatus'), 'must define MembershipStatus');
    assert.ok(content.includes('export interface EventParticipation'), 'must define EventParticipation');
    assert.ok(content.includes('export type EventParticipationRole'), 'must define EventParticipationRole');
    assert.ok(content.includes('export type EventParticipationStatus'), 'must define EventParticipationStatus');
  });

  test('data.ts seeds multi-organization memberships and event-specific roles', () => {
    assert.ok(existsSync(dataPath), 'data.ts must exist');
    const content = readFileSync(dataPath, 'utf8');

    assert.ok(content.includes('INITIAL_MEMBERSHIPS'), 'must export INITIAL_MEMBERSHIPS');
    assert.ok(content.includes('INITIAL_EVENT_PARTICIPATIONS'), 'must export INITIAL_EVENT_PARTICIPATIONS');

    // Multi-organization: Sarah in Tech Innovators + Green Earth
    assert.ok(content.includes('mem-sarah-tech') && content.includes('mem-sarah-green'), 'Sarah must have multiple memberships');

    // Event-specific roles: Competitor, Volunteer, Event Organizer, Judge
    assert.ok(content.includes("'Competitor'"), 'must support Competitor role');
    assert.ok(content.includes("'Volunteer'"), 'must support Volunteer role');
    assert.ok(content.includes("'Event Organizer'"), 'must support Event Organizer role');
    assert.ok(content.includes("'Judge'"), 'must support Judge role');
  });

  test('User Profile page implements 4 required tabs and displays distinct roles', () => {
    assert.ok(existsSync(profilePath), 'Profile page must exist');
    const route = readFileSync(profilePath, 'utf8');
    assert.ok(route.includes('getVisibleProfile') && route.includes('<DemoProfile'), 'Profile route must keep demo and validated live data separate');
    const content = readFileSync(join(process.cwd(), 'src/components/profile/DemoProfile.tsx'), 'utf8');

    // 4 required tabs
    assert.ok(content.includes("'OVERVIEW'"), 'Must implement OVERVIEW tab');
    assert.ok(content.includes("'ORGANIZATIONS'"), 'Must implement ORGANIZATIONS tab');
    assert.ok(content.includes("'EVENTS'"), 'Must implement EVENTS tab');
    assert.ok(content.includes("'POSTS'"), 'Must implement POSTS tab');

    // Event-specific role rendering
    assert.ok(content.includes('Event Role:'), 'Must display individual event-specific role');

    // Membership organization cards
    assert.ok(content.includes('membership.role'), 'Must display organization-specific role');
    assert.ok(content.includes('membership.status'), 'Must display membership status');

    // Fallback profile page
    const fallbackPath = join(process.cwd(), 'src', 'app', 'profile', 'page.tsx');
    assert.ok(existsSync(fallbackPath), 'src/app/profile/page.tsx fallback must exist');
  });
});

describe('Organice Improvements: Sidebar & Upper Header Integration', () => {
  const sidebarPath = join(process.cwd(), 'src', 'components', 'layout', 'Sidebar.tsx');
  const headerPath = join(process.cwd(), 'src', 'components', 'layout', 'Header.tsx');

  test('Sidebar removes duplicate Messages and Notifications from secondaryNav', () => {
    assert.ok(existsSync(sidebarPath), 'Sidebar must exist');
    const content = readFileSync(sidebarPath, 'utf8');

    const secNavIndex = content.indexOf('const secondaryNav = [');
    const secNavEnd = content.indexOf('];', secNavIndex);
    const secNavContent = content.substring(secNavIndex, secNavEnd);

    assert.ok(!secNavContent.includes("name: 'Messages'"), 'secondaryNav must NOT include Messages');
    assert.ok(!secNavContent.includes("name: 'Notifications'"), 'secondaryNav must NOT include Notifications');
  });

  test('Sidebar links to dedicated /fundraising index page', () => {
    const content = readFileSync(sidebarPath, 'utf8');
    assert.ok(content.includes("href: '/fundraising'"), 'Fundraising in Sidebar must point to /fundraising');
  });

  test('Upper Header preserves accessible Messages and Notifications', () => {
    assert.ok(existsSync(headerPath), 'Header must exist');
    const content = readFileSync(headerPath, 'utf8');

    assert.ok(content.includes("router.push('/notifications')") && content.includes('NotificationPanel'), 'Header must provide Notifications page access and a working preview');
    assert.ok(content.includes('href="/messages"'), 'Header must provide Messages access');
  });
});

describe('Organice Improvements: Social Feed De-cluttering', () => {
  const feedPath = join(process.cwd(), 'src', 'components', 'feed', 'DemoFeed.tsx');

  test('Feed removes embedded donation preview cards from posts', () => {
    assert.ok(existsSync(feedPath), 'Feed page must exist');
    const content = readFileSync(feedPath, 'utf8');

    assert.ok(!content.includes('Embedded Campaign Preview Card'), 'Feed must not include embedded campaign cards in posts');
  });

  test('Feed right sidebar removes standalone fundraising preview card', () => {
    const content = readFileSync(feedPath, 'utf8');

    assert.ok(!content.includes('Active Campaigns Card'), 'Feed right sidebar must not include active campaigns card');
    assert.ok(content.includes('Upcoming Competitions') || content.includes('Upcoming Events'), 'Feed right sidebar should show upcoming events/competitions');

    // Ensure no duplicate Upcoming Competitions cards
    const occurrences = (content.match(/<UpcomingEvents events=\{events\} \/>/g) || []).length;
    assert.equal(occurrences, 1, 'Upcoming Competitions card must only appear once in feed without duplicate');
  });

  test('Feed navigation does not duplicate fundraising tabs', () => {
    const content = readFileSync(feedPath, 'utf8');

    assert.ok(!content.includes("setActiveTab('CAMPAIGNS')"), 'Feed must not include CAMPAIGNS tab button');
  });
});

describe('Organice Improvements: Dedicated Organization-Specific Fundraising', () => {
  const fundraisingPath = join(process.cwd(), 'src', 'app', 'fundraising', 'page.tsx');

  test('Dedicated fundraising page exists with organization selector and filtering', () => {
    assert.ok(existsSync(fundraisingPath), 'Fundraising index page must exist');
    const content = readFileSync(fundraisingPath, 'utf8');

    assert.ok(content.includes('Select Organization:'), 'Must provide an organization selector');
    assert.ok(content.includes('c.organizationId === selectedOrgId'), 'Must strictly filter campaigns by selected organization');
    assert.ok(content.includes('targetAmount'), 'Must display campaign target amount');
    assert.ok(content.includes('currentAmount'), 'Must display campaign collected amount');
    assert.ok(content.includes('deadline'), 'Must display campaign deadline');
  });

  test('Database schema records status for org_memberships and role/status for event_registrations', () => {
    const schemaPath = join(process.cwd(), 'src', 'supabase', 'schema.sql');
    assert.ok(existsSync(schemaPath), 'schema.sql must exist');
    const sql = readFileSync(schemaPath, 'utf8');

    assert.ok(sql.includes('status TEXT NOT NULL DEFAULT \'ACTIVE\''), 'org_memberships must record membership status');
    assert.ok(sql.includes('role TEXT NOT NULL DEFAULT \'PARTICIPANT\''), 'event_registrations must record event role');
  });
});
