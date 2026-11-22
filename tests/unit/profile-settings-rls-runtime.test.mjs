import { before, after, beforeEach, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { createDatabase, actAs } from '../helpers/database.mjs';

const owner = '91000000-0000-4000-8000-000000000001';
const peer = '91000000-0000-4000-8000-000000000002';
const document = {
  fullName: 'Campus Builder', handle: 'campus_builder', headline: 'Robotics coordinator', bio: 'Building campus projects',
  institutionAffiliation: 'Private School Name', academicYear: 'Private Academic Year',
  avatarUrl: 'https://media.example/avatar.png', coverPhotoUrl: 'https://media.example/cover.png',
  skills: ['Private Skill'], eventPreferences: ['Private Topic'],
  socialLinks: { github: 'https://github.com/private-builder', linkedin: '', instagram: '', x: '', website: '' },
  emailNotifications: false, isDiscoverable: true,
  fieldVisibility: { email: 'PRIVATE', institutionAffiliation: 'CONNECTIONS_ONLY', academicYear: 'PRIVATE', skills: 'CONNECTIONS_ONLY', socialLinks: 'PRIVATE', eventPreferences: 'PRIVATE', registeredEvents: 'PRIVATE' },
};
let db;
before(async () => {
  db = await createDatabase();
  await db.query('INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES ($1,$2,$3),($4,$5,$6)', [owner, 'owner-profile@example.test', { full_name: 'Owner Profile' }, peer, 'peer-profile@example.test', { full_name: 'Peer Profile' }]);
});
after(async () => { await db?.close(); });
beforeEach(async () => { await db.exec('BEGIN'); await actAs(db, owner); });
afterEach(async () => { await db.exec('ROLLBACK'); });
const save = async (data = document, revision = 1) => (await db.query('SELECT * FROM public.save_profile_settings($1::jsonb,$2)', [data, revision])).rows[0];
const visible = async (id = owner) => (await db.query('SELECT public.visible_profile($1) AS profile', [id])).rows[0].profile;

test('owner settings save atomically, normalize the handle and retain protected identity/role/verification', async () => {
  const result = await save({ ...document, handle: '@Campus_Builder' });
  assert.equal(result.profile_revision, 2);
  assert.equal(result.handle, 'campus_builder');
  assert.equal(result.role_title, 'Robotics coordinator');
  assert.equal(result.role, 'GENERAL_USER');
  assert.equal(result.email, 'owner-profile@example.test');
  assert.equal(result.is_institution_verified, false);
  assert.equal(result.email_notifications, false);
  assert.deepEqual(result.field_visibility, document.fieldVisibility);
});

test('another account settings never modify the first account and direct cross-account writes see no row', async () => {
  await save();
  await actAs(db, peer);
  const own = await save({ ...document, handle: 'peer_builder', fullName: 'Peer Builder' });
  assert.equal(own.id, peer);
  assert.equal((await db.query("UPDATE public.profiles SET full_name='Forged Name' WHERE id=$1 RETURNING id", [owner])).rows.length, 0);
  await actAs(db, owner);
  assert.equal((await db.query('SELECT full_name FROM public.profiles WHERE id=$1', [owner])).rows[0].full_name, document.fullName);
});

test('stale settings reject the whole update without overwriting saved privacy or preferences', async () => {
  await save();
  await assert.rejects(save({ ...document, fullName: 'Stale overwrite', isDiscoverable: false }), error => error.code === '40001');
});

test('public profile projection omits private data from the complete payload before returning it', async () => {
  await save();
  await actAs(db, null);
  const result = await visible();
  assert.equal(result.fullName, 'Campus Builder');
  assert.equal(result.headline, 'Robotics coordinator');
  assert.equal(result.canEdit, false);
  assert.equal(result.email, null);
  assert.equal(result.institutionAffiliation, null);
  assert.deepEqual(result.skills, []);
  assert.deepEqual(result.eventPreferences, []);
  assert.deepEqual(result.socialLinks, {});
  const payload = JSON.stringify(result);
  for (const text of ['owner-profile@example.test', 'Private School', 'Private Academic', 'Private Skill', 'Private Topic', 'private-builder', 'emailNotifications', 'profile_revision', 'fieldVisibility']) assert.ok(!payload.includes(text), text);
});

test('owner can see private fields but settings delivery preferences never enter the public document shape', async () => {
  await save();
  const result = await visible();
  assert.equal(result.canEdit, true);
  assert.equal(result.email, 'owner-profile@example.test');
  assert.deepEqual(result.skills, ['Private Skill']);
  assert.equal(result.socialLinks.github, document.socialLinks.github);
  assert.equal(result.emailNotifications, undefined);
});

test('pending connections do not reveal connection-only fields; recipient approval does', async () => {
  await save();
  await db.query("INSERT INTO public.user_connections(user_id,target_user_id,status) VALUES ($1,$2,'PENDING')", [owner, peer]);
  await actAs(db, peer);
  assert.deepEqual((await visible()).skills, []);
  await db.query("UPDATE public.user_connections SET status='CONNECTED' WHERE user_id=$1 AND target_user_id=$2", [owner, peer]);
  const result = await visible();
  assert.deepEqual(result.skills, ['Private Skill']);
  assert.equal(result.institutionAffiliation, document.institutionAffiliation);
  assert.equal(result.email, null);
  assert.deepEqual(result.socialLinks, {});
});

test('unlisted profiles are absent for anonymous/strangers while the owner retains access', async () => {
  await save({ ...document, isDiscoverable: false });
  assert.equal((await visible()).canEdit, true);
  await actAs(db, peer);
  assert.equal(await visible(), null);
  await actAs(db, null);
  assert.equal(await visible(), null);
});

test('unknown profile IDs return null without falling back to the current account', async () => {
  assert.equal(await visible('91000000-0000-4000-8000-000000000099'), null);
});

test('explicit public field choices expose the intended values without exposing editable permission metadata', async () => {
  await save({ ...document, fieldVisibility: Object.fromEntries(Object.keys(document.fieldVisibility).map(key => [key, 'PUBLIC'])) });
  await actAs(db, null);
  const result = await visible();
  assert.equal(result.email, 'owner-profile@example.test');
  assert.equal(result.institutionAffiliation, document.institutionAffiliation);
  assert.deepEqual(result.skills, document.skills);
  assert.deepEqual(result.eventPreferences, document.eventPreferences);
  assert.equal(result.role, undefined);
  assert.equal(result.isPublic, true);
});

test('an approved connection can open an unlisted profile while private fields remain concealed', async () => {
  await save({ ...document, isDiscoverable: false });
  await db.query("INSERT INTO public.user_connections(user_id,target_user_id,status) VALUES ($1,$2,'PENDING')", [owner, peer]);
  await actAs(db, peer);
  assert.equal(await visible(), null);
  await db.query("UPDATE public.user_connections SET status='CONNECTED' WHERE user_id=$1 AND target_user_id=$2", [owner, peer]);
  const result = await visible();
  assert.equal(result.fullName, document.fullName);
  assert.equal(result.isPublic, false);
  assert.deepEqual(result.skills, document.skills);
  assert.equal(result.email, null);
  assert.equal(result.canEdit, false);
});

test('anonymous saves have no permission', async () => {
  await actAs(db, null);
  await assert.rejects(save(), error => error.code === '42501');
});

for (const key of ['id', 'role', 'email', 'is_institution_verified', 'profile_revision']) test(`profile document cannot claim protected ${key}`, async () => {
  await assert.rejects(save({ ...document, [key]: key === 'role' ? 'PLATFORM_ADMIN' : owner }), error => error.code === '22023');
});

for (const [label, change] of [
  ['script media URL', { avatarUrl: 'javascript:alert(1)' }],
  ['credential media URL', { coverPhotoUrl: 'https://user:pass@example.test/cover.png' }],
  ['script social URL', { socialLinks: { website: 'javascript:alert(1)' } }],
  ['unknown social key', { socialLinks: { password: 'secret' } }],
  ['oversized bio', { bio: 'x'.repeat(2001) }],
  ['duplicate skills', { skills: ['Robotics', 'robotics'] }],
  ['nested topics', { skills: [['Robotics']] }],
  ['too many skills', { skills: Array.from({ length: 21 }, (_, i) => `skill-${i}`) }],
  ['invalid visibility', { fieldVisibility: { ...document.fieldVisibility, email: 'EVERYONE' } }],
  ['missing visibility', { fieldVisibility: { email: 'PRIVATE' } }],
  ['wrong boolean type', { emailNotifications: 'true' }],
]) test(`database rejects ${label} through the real settings function`, async () => {
  await assert.rejects(save({ ...document, ...change }), error => error.code === '22023');
});

test('direct owner updates cannot bypass media validation', async () => {
  await assert.rejects(db.query("UPDATE public.profiles SET avatar_url='data:image/svg+xml,unsafe' WHERE id=$1", [owner]), error => error.code === '22023');
});

test('direct owner updates increment revisions so open forms become stale', async () => {
  await db.query("UPDATE public.profiles SET full_name='Changed elsewhere' WHERE id=$1", [owner]);
  await assert.rejects(save(), error => error.code === '40001');
});

test('direct owner updates cannot forge revision counters', async () => {
  await assert.rejects(db.query('UPDATE public.profiles SET profile_revision=99 WHERE id=$1', [owner]), error => error.code === '42501');
});

test('case-insensitive handle collisions are rejected across accounts', async () => {
  await save();
  await actAs(db, peer);
  await assert.rejects(save({ ...document, handle: '@CAMPUS_BUILDER' }), error => error.code === '23505');
});
