import { before, after, beforeEach, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { createDatabase, actAs } from '../helpers/database.mjs';
import { loadTypescript } from '../helpers/load-typescript.mjs';

const discovery = loadTypescript('src/lib/discovery.ts');

let db;
const ownerId = '91000000-0000-4000-8000-000000000001';
const memberId = '91000000-0000-4000-8000-000000000002';
const outsiderId = '91000000-0000-4000-8000-000000000003';
const adminId = '91000000-0000-4000-8000-000000000004';
const publicOrgId = '92000000-0000-4000-8000-000000000001';
const privateOrgId = '92000000-0000-4000-8000-000000000002';
const publicEventId = '93000000-0000-4000-8000-000000000001';
const secondaryEventId = '93000000-0000-4000-8000-000000000002';
const privateEventId = '93000000-0000-4000-8000-000000000003';

before(async () => {
  db = await createDatabase();
  for (const [id, email, name, handle, role] of [
    [ownerId, 'owner@tag.test', 'Rina Tan', 'rina-tan', 'GENERAL_USER'],
    [memberId, 'member@tag.test', 'Dimas Pratama', 'dimas-pratama', 'GENERAL_USER'],
    [outsiderId, 'outsider@tag.test', 'Samantha Lee', 'samantha-lee', 'GENERAL_USER'],
    [adminId, 'admin@tag.test', 'Admin Reviewer', 'admin-reviewer', 'PLATFORM_ADMIN'],
  ]) {
    await db.query(
      `INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES ($1, $2, $3::jsonb)`,
      [id, email, JSON.stringify({ full_name: name })]
    );
    await db.query(`UPDATE public.profiles SET handle = $2, role = $3 WHERE id = $1`, [id, handle, role]);
  }

  await db.query("SELECT set_config('request.jwt.claim.sub', $1, false)", [adminId]);

  await db.query(
    `INSERT INTO public.organizations (id, name, slug, category, verified_status, is_public, mission)
     VALUES
      ($1, 'GreenFuture Community', 'greenfuture-community', 'Environment', 'VERIFIED', true, 'Urban sustainability in Jakarta'),
      ($2, 'Hidden Lab', 'hidden-lab', 'Technology', 'NOT_VERIFIED', false, 'Internal projects')`,
    [publicOrgId, privateOrgId]
  );

  await db.query(
    `INSERT INTO public.org_memberships (organization_id, user_id, role, status)
     VALUES
      ($1, $2, 'ORG_OWNER', 'ACTIVE'),
      ($1, $3, 'ORG_MEMBER', 'ACTIVE'),
      ($4, $2, 'ORG_OWNER', 'ACTIVE')`,
    [publicOrgId, ownerId, memberId, privateOrgId]
  );

  await db.query(
    `INSERT INTO public.events (id, organization_id, title, slug, category, description, event_date, event_time, location, is_online, registration_deadline, fee, max_participants, registration_roles)
     VALUES
      ($1, $2, 'Green City Run 2026', 'green-city-run-2026', 'SPORTS', 'Community sustainability run', '2027-06-20', '07:00', 'Monas, Central Jakarta', false, '2027-06-19T12:00:00Z', 0, 200, ARRAY['PARTICIPANT','VOLUNTEER']),
      ($3, $2, 'AI Builders Workshop', 'ai-builders-workshop', 'WORKSHOP', 'Hands-on robotics and programming studio', '2027-07-02', '10:00', 'Bandung Digital Hub', false, '2027-07-01T12:00:00Z', 0, 80, ARRAY['PARTICIPANT']),
      ($4, $5, 'Private Tech Briefing', 'private-tech-briefing', 'ACADEMIC', 'Members only briefing', '2027-07-10', '14:00', 'Secret Lab', false, '2027-07-09T12:00:00Z', 0, 20, ARRAY['PARTICIPANT'])`,
    [publicEventId, publicOrgId, secondaryEventId, privateEventId, privateOrgId]
  );

  await db.query("SELECT set_config('request.jwt.claim.sub', '', false)");
});

after(async () => {
  if (db) await db.close();
});

beforeEach(async () => {
  await db.exec('BEGIN');
});

afterEach(async () => {
  await db.exec('ROLLBACK');
});

test('tag normalization deduplicates case variants and rejects anonymous mutation', async () => {
  await actAs(db, null);
  await db.exec('SAVEPOINT anon_deny');
  await assert.rejects(
    db.query("SELECT public.create_or_find_tag('UrbanGardening', 'Environment')"),
    /permission denied|Sign in required/
  );
  await db.exec('ROLLBACK TO SAVEPOINT anon_deny');

  await actAs(db, outsiderId);
  const first = await db.query("SELECT public.create_or_find_tag('#UrbanGardening', 'Environment') AS res");
  const dup = await db.query("SELECT public.create_or_find_tag('urbangardening', 'Environment') AS res");
  const spaced = await db.query("SELECT public.create_or_find_tag('  Clean   Energy ', 'Environment') AS res");
  const spacedDup = await db.query("SELECT public.create_or_find_tag('clean-energy', 'Environment') AS res");
  assert.equal(first.rows[0].res.slug, 'urbangardening');
  assert.equal(first.rows[0].res.name, 'UrbanGardening');
  assert.equal(dup.rows[0].res.slug, 'urbangardening');
  assert.equal(dup.rows[0].res.created, false);
  assert.equal(spaced.rows[0].res.slug, 'clean-energy');
  assert.equal(spacedDup.rows[0].res.created, false);
});

test('set_event_tags requires publish_events_and_posts permission and preserves private boundaries', async () => {
  await actAs(db, memberId);
  await db.exec('SAVEPOINT member_deny');
  await assert.rejects(
    db.query('SELECT public.set_event_tags($1, $2)', [publicEventId, ['UrbanGardening', 'Environment']]),
    /Active event management permission required/
  );
  await db.exec('ROLLBACK TO SAVEPOINT member_deny');

  await actAs(db, ownerId);
  const res = await db.query(
    'SELECT public.set_event_tags($1, $2) AS res',
    [publicEventId, ['Environment', 'Urban Gardening', 'urban   gardening', 'Jakarta']]
  );
  assert.deepEqual(res.rows[0].res.tags, ['environment', 'jakarta', 'urban-gardening']);

  // Also tag private event under private org
  await db.query('SELECT public.set_event_tags($1, $2)', [privateEventId, ['environment', 'secret-tag']]);

  // Outsider sees public event via tag hub, never sees hidden private event
  await actAs(db, outsiderId);
  const hub = await db.query("SELECT public.discover_tag_hub('environment') AS hub");
  const eventIds = hub.rows[0].hub.events.map((e) => e.id);
  assert.ok(eventIds.includes(publicEventId));
  assert.ok(!eventIds.includes(privateEventId));
  const relatedSlugs = hub.rows[0].hub.relatedTags.map((t) => t.slug);
  assert.ok(relatedSlugs.includes('sustainability'));
});

test('event bookmarks are viewer-scoped and never leak across users', async () => {
  await actAs(db, outsiderId);
  const saved = await db.query('SELECT public.toggle_event_bookmark($1, true) AS res', [publicEventId]);
  assert.equal(saved.rows[0].res.saved, true);

  const metaForOutsider = await db.query('SELECT public.event_discovery_meta($1) AS meta', [[publicEventId, privateEventId]]);
  assert.equal(metaForOutsider.rows.length, 1);
  assert.equal(metaForOutsider.rows[0].meta.bookmarked, true);

  await actAs(db, memberId);
  const metaForMember = await db.query('SELECT public.event_discovery_meta($1) AS meta', [[publicEventId]]);
  assert.equal(metaForMember.rows[0].meta.bookmarked, false);
  assert.equal(metaForMember.rows[0].meta.bookmarkCount, 1);
});

test('discovery preferences persist location and interest priorities without breaking 14-key profile settings', async () => {
  await actAs(db, outsiderId);
  const prefs = await db.query(
    "SELECT public.save_discovery_preferences('Jakarta', '{\"environment\":\"PRIMARY\",\"technology\":\"SECONDARY\"}'::jsonb, false) AS prefs"
  );
  assert.equal(prefs.rows[0].prefs.preferredLocation, 'Jakarta');
  assert.equal(prefs.rows[0].prefs.interestPriorities.environment, 'PRIMARY');
  assert.equal(prefs.rows[0].prefs.notifyFollowedTags, false);

  const vp = await db.query('SELECT public.visible_profile($1) AS profile', [outsiderId]);
  assert.equal(vp.rows[0].profile.preferredLocation, 'Jakarta');
  assert.equal(vp.rows[0].profile.interestPriorities.environment, 'PRIMARY');
  assert.equal(vp.rows[0].profile.notifyFollowedTags, false);
});

test('merge_tags requires PLATFORM_ADMIN and migrates event, post, and interest history', async () => {
  await actAs(db, ownerId);
  await db.query("SELECT public.create_or_find_tag('GreenTech', 'Environment')");
  await db.query('SELECT public.set_event_tags($1, $2)', [publicEventId, ['greentech', 'running']]);

  // Non-admin blocked
  await db.exec('SAVEPOINT non_admin_merge');
  await assert.rejects(
    db.query("SELECT public.merge_tags('greentech', 'environment')"),
    /Platform admin approval required/
  );
  await db.exec('ROLLBACK TO SAVEPOINT non_admin_merge');

  // User follows GreenTech before merge
  await actAs(db, outsiderId);
  await db.query("UPDATE public.profiles SET event_preferences = ARRAY['GreenTech', 'Volunteering'] WHERE id = $1", [outsiderId]);
  await db.query("SELECT public.save_discovery_preferences('Jakarta', '{\"greentech\":\"PRIMARY\"}'::jsonb, true)");

  // Admin merges GreenTech into Environment
  await actAs(db, adminId);
  const merged = await db.query("SELECT public.merge_tags('greentech', 'environment') AS res");
  assert.equal(merged.rows[0].res.mergedFrom, 'greentech');
  assert.equal(merged.rows[0].res.mergedInto, 'environment');

  // Old slug resolves to Environment and retains historical event link
  const hubAfter = await db.query("SELECT public.discover_tag_hub('greentech') AS hub");
  assert.equal(hubAfter.rows[0].hub.slug, 'environment');
  assert.ok(hubAfter.rows[0].hub.events.some((e) => e.id === publicEventId));

  // User preference preserved under merged canonical tag
  await actAs(db, outsiderId);
  const vp = await db.query('SELECT public.visible_profile($1) AS profile', [outsiderId]);
  assert.ok(vp.rows[0].profile.eventPreferences.includes('Environment'));
  assert.equal(vp.rows[0].profile.interestPriorities.environment, 'PRIMARY');
});

test('buildDiscoveryRecommendations weights primary interests, location, and isolates Discover Something New', async () => {
  const sampleEvents = [
    {
      id: publicEventId,
      organization_id: publicOrgId,
      organization_name: 'GreenFuture Community',
      organization_slug: 'greenfuture-community',
      organizer_verified: true,
      is_public: true,
      title: 'Green City Run 2026',
      slug: 'green-city-run-2026',
      poster_url: null,
      category: 'SPORTS',
      description: 'Community sustainability run',
      event_date: '2027-06-20',
      event_time: '07:00',
      location: 'Monas, Central Jakarta',
      is_online: false,
      registration_deadline: '2027-06-19T12:00:00Z',
      fee: 0,
      max_participants: 200,
      registered_count: 15,
      registration_roles: ['PARTICIPANT'],
      viewer_role: null,
      viewer_status: null,
      can_manage: false,
      journal_id: null,
      revision: 1,
      cancelled_at: null,
      cancellation_reason: null,
      tags: ['environment', 'running'],
      bookmarkCount: 4,
    },
    {
      id: secondaryEventId,
      organization_id: publicOrgId,
      organization_name: 'Tech Innovators Club',
      organization_slug: 'tech-innovators',
      organizer_verified: true,
      is_public: true,
      title: 'AI Builders Workshop',
      slug: 'ai-builders-workshop',
      poster_url: null,
      category: 'WORKSHOP',
      description: 'Hands-on robotics studio',
      event_date: '2027-07-02',
      event_time: '10:00',
      location: 'Bandung Digital Hub',
      is_online: false,
      registration_deadline: '2027-07-01T12:00:00Z',
      fee: 0,
      max_participants: 80,
      registered_count: 40,
      registration_roles: ['PARTICIPANT'],
      viewer_role: null,
      viewer_status: null,
      can_manage: false,
      journal_id: null,
      revision: 1,
      cancelled_at: null,
      cancellation_reason: null,
      tags: ['ai', 'robotics'],
      bookmarkCount: 1,
    },
  ];

  const envPrimary = discovery.buildDiscoveryRecommendations(sampleEvents, {
    interests: ['Environment'],
    interestPriorities: { environment: 'PRIMARY' },
    preferredLocation: 'Jakarta',
  });

  assert.equal(envPrimary.popularInInterests.length, 1);
  assert.equal(envPrimary.popularInInterests[0].event.id, publicEventId);
  assert.match(envPrimary.popularInInterests[0].reason || '', /Because you follow #Environment/);
  assert.equal(envPrimary.upcomingNearYou.length, 1);
  assert.equal(envPrimary.upcomingNearYou[0].event.id, publicEventId);
  assert.equal(envPrimary.discoverSomethingNew.length, 1);
  assert.equal(envPrimary.discoverSomethingNew[0].event.id, secondaryEventId);
  assert.equal(envPrimary.discoverSomethingNew[0].isOutsideInterests, true);
});

test('upload_profile_avatar and get_profile_avatar validate mime, size, and auth cleanly', async () => {
  await actAs(db, null);
  await db.exec('SAVEPOINT sp_avatar_anon');
  await assert.rejects(
    db.query("SELECT public.upload_profile_avatar('image/png', 'iVBORw0KGgo=', 12)"),
    /permission denied|Sign in required/
  );
  await db.exec('ROLLBACK TO SAVEPOINT sp_avatar_anon');

  await actAs(db, outsiderId);
  await db.exec('SAVEPOINT sp_avatar_svg');
  await assert.rejects(
    db.query("SELECT public.upload_profile_avatar('image/svg+xml', 'PHN2Zz4=', 5)"),
    /Unsupported image format/
  );
  await db.exec('ROLLBACK TO SAVEPOINT sp_avatar_svg');

  const res = await db.query(
    "SELECT public.upload_profile_avatar('image/png', 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 68) AS id"
  );
  const avatarId = res.rows[0].id;

  await actAs(db, null);
  const fetchedRes = await db.query('SELECT public.get_profile_avatar($1) AS data', [avatarId]);
  const fetched = fetchedRes.rows[0].data;

  assert.equal(fetched.id, avatarId);
  assert.equal(fetched.mimeType, 'image/png');
  assert.equal('userId' in fetched, false);
  assert.equal('user_id' in fetched, false);
});
