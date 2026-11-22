import { before, after, beforeEach, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { createDatabase, actAs } from '../helpers/database.mjs';

const roles = ['ORG_OWNER', 'ORG_ADMIN', 'TREASURER', 'EVENT_MANAGER', 'ORG_MEMBER', 'GENERAL_USER', 'INSTITUTION_ADMIN', 'PLATFORM_ADMIN'];
const ids = roles.map((_, i) => `20000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`);
const org = '30000000-0000-4000-8000-000000000001';
const otherOrg = '30000000-0000-4000-8000-000000000002';
let db;
before(async () => {
  db = await createDatabase();
  for (let i = 0; i < roles.length; i++) {
    await db.query('INSERT INTO auth.users (id) VALUES ($1)', [ids[i]]);
    await db.query('INSERT INTO public.profiles (id,email,full_name,handle,role,skills,field_visibility) VALUES ($1,$2,$3,$4,$5,$6,$7)',
      [ids[i], `person${i}@example.test`, `Person ${i}`, `person${i}`, roles[i] === 'PLATFORM_ADMIN' ? 'PLATFORM_ADMIN' : 'GENERAL_USER', ['private-skill'], { email: 'PRIVATE', skills: 'CONNECTIONS_ONLY' }]);
  }
  await db.query("SELECT set_config('request.jwt.claim.sub', $1, false)", [ids[7]]);
  await db.query("INSERT INTO public.organizations(id,name,slug,category,is_public,open_recruitment) VALUES ($1,'First','first','Technology',true,true),($2,'Second','second','Academic',false,false)", [org, otherOrg]);
  for (let i = 0; i < roles.length; i++) {
    if (['GENERAL_USER','PLATFORM_ADMIN'].includes(roles[i])) continue;
    await db.query('INSERT INTO public.org_memberships(organization_id,user_id,role) VALUES ($1,$2,$3)', [org, ids[i], roles[i]]);
  }
  await db.query("INSERT INTO public.financial_records(organization_id,type,category,amount,description,recorded_by) VALUES ($1,'EXPENSE','Venue',100,'Private venue payment','Treasurer'),($2,'EXPENSE','Travel',200,'Other organization expense','Other treasurer')", [org, otherOrg]);
  await db.query("SELECT set_config('request.jwt.claim.sub', '', false)");
});
after(async () => { await db?.close(); });
beforeEach(async () => { await db.exec('BEGIN'); });
afterEach(async () => { await db.exec('ROLLBACK'); });

test('signup metadata cannot assign a platform role or verification', async () => {
  const id = '40000000-0000-4000-8000-000000000001';
  await db.query('INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES ($1,$2,$3)', [id,'new@example.test', { full_name: 'New Account', role: 'PLATFORM_ADMIN', is_institution_verified: true }]);
  await actAs(db, id);
  const row = (await db.query('SELECT * FROM public.profiles')).rows[0];
  assert.equal(row.full_name, 'New Account');
  assert.equal(row.role, 'GENERAL_USER');
  assert.equal(row.is_institution_verified, false);
  assert.equal(row.field_visibility.email, 'PRIVATE');
  await db.query('SELECT public.ensure_profile()');
  assert.equal((await db.query('SELECT id FROM public.profiles')).rows.length, 1);
});

test('a trusted database operator can provision a platform reviewer', async () => {
  await db.query("UPDATE public.profiles SET role = 'PLATFORM_ADMIN' WHERE id = $1", [ids[5]]);
  assert.equal((await db.query('SELECT role FROM public.profiles WHERE id = $1',[ids[5]])).rows[0].role,'PLATFORM_ADMIN');
});

test('raw profiles are owner-only and public projection removes hidden fields before serialization', async () => {
  await actAs(db, null);
  assert.equal((await db.query('SELECT * FROM public.profiles')).rows.length, 0);
  const publicRow = (await db.query('SELECT * FROM public.visible_profiles() WHERE id = $1', [ids[0]])).rows[0];
  assert.equal(publicRow.email, null);
  assert.deepEqual(publicRow.skills, []);
  await actAs(db, ids[0]);
  assert.equal((await db.query('SELECT * FROM public.profiles')).rows.length, 1);
  const ownRow = (await db.query('SELECT * FROM public.visible_profiles() WHERE id = $1', [ids[0]])).rows[0];
  assert.equal(ownRow.email, 'person0@example.test');
  assert.deepEqual(ownRow.skills, ['private-skill']);
});

test('connections-only fields appear only after the recipient accepts', async () => {
  await actAs(db, ids[5]);
  const request = (await db.query('INSERT INTO public.user_connections(user_id,target_user_id) VALUES ($1,$2) RETURNING id',[ids[5],ids[0]])).rows[0];
  const skills = async () => (await db.query('SELECT skills FROM public.visible_profiles() WHERE id = $1',[ids[0]])).rows[0].skills;
  assert.deepEqual(await skills(), []);
  await actAs(db, ids[0]);
  await db.query("UPDATE public.user_connections SET status = 'CONNECTED' WHERE id = $1", [request.id]);
  await actAs(db, ids[5]);
  assert.deepEqual(await skills(), ['private-skill']);
});

test('undiscoverable profiles are excluded for strangers', async () => {
  await actAs(db, ids[0]);
  await db.query('UPDATE public.profiles SET is_discoverable = false WHERE id = $1', [ids[0]]);
  await actAs(db, ids[5]);
  assert.equal((await db.query('SELECT id FROM public.visible_profiles() WHERE id = $1',[ids[0]])).rows.length, 0);
});

for (const column of ['role', 'email', 'is_institution_verified']) {
  test(`an account cannot escalate its protected profile field: ${column}`, async () => {
    await actAs(db, ids[5]);
    const values = {role: 'PLATFORM_ADMIN', email: 'forged@example.test', is_institution_verified: true};
    await assert.rejects(db.query(`UPDATE public.profiles SET ${column} = $1 WHERE id = $2`, [values[column],ids[5]]), (error) => error.code === '42501');
  });
}

test('organization administrators cannot verify their own organization', async () => {
  await actAs(db, ids[1]);
  await assert.rejects(db.query("UPDATE public.organizations SET verified_status = 'VERIFIED' WHERE id = $1",[org]), (error) => error.code === '42501');
});

for (let i = 0; i < roles.length; i++) {
  test(`private finance is scoped for ${roles[i]}`, async () => {
    await actAs(db, ids[i]);
    const rows = (await db.query('SELECT * FROM public.financial_records')).rows;
    assert.equal(rows.length, ['ORG_OWNER','TREASURER','INSTITUTION_ADMIN'].includes(roles[i]) ? 1 : 0);
    assert.ok(rows.every((row) => row.organization_id === org));
  });
}

test('anonymous users cannot see private organizations or finance', async () => {
  await db.query("SELECT set_config('request.jwt.claim.sub', $1, true)",[ids[7]]);
  await db.query("INSERT INTO public.org_memberships(organization_id,user_id,role) VALUES ($1,$2,'ORG_MEMBER')",[otherOrg,ids[5]]);
  await actAs(db, null);
  assert.deepEqual((await db.query('SELECT id FROM public.organizations')).rows.map((row)=>row.id),[org]);
  assert.equal((await db.query('SELECT * FROM public.financial_records')).rows.length,0);
  assert.equal((await db.query('SELECT * FROM public.org_memberships WHERE organization_id = $1',[otherOrg])).rows.length,0);
});

test('membership requests cannot self-approve or grant a privileged role', async () => {
  await actAs(db, ids[5]);
  await db.query("INSERT INTO public.org_memberships(organization_id,user_id,role,status) VALUES ($1,$2,'ORG_MEMBER','PENDING')", [org,ids[5]]);
  assert.equal((await db.query("UPDATE public.org_memberships SET role = 'ORG_OWNER', status = 'ACTIVE' WHERE user_id = $1 RETURNING id",[ids[5]])).rows.length,0);
  await assert.rejects(db.query("INSERT INTO public.org_memberships(organization_id,user_id,role,status) VALUES ($1,$2,'TREASURER','ACTIVE')",[otherOrg,ids[5]]), (error)=>error.code==='42501');
});

test('an organization admin cannot promote themselves to owner', async () => {
  await actAs(db, ids[1]);
  await assert.rejects(db.query("UPDATE public.org_memberships SET role = 'ORG_OWNER' WHERE user_id = $1",[ids[1]]), (error)=>error.code==='42501');
});

test('the final owner must transfer ownership before leaving', async () => {
  await actAs(db, ids[0]);
  await assert.rejects(db.query('DELETE FROM public.org_memberships WHERE user_id = $1',[ids[0]]), (error)=>error.code==='23514');
});

test('an admin cannot remove an organization owner', async () => {
  await actAs(db, ids[1]);
  await assert.rejects(db.query('DELETE FROM public.org_memberships WHERE user_id = $1',[ids[0]]), (error)=>error.code==='42501');
});

test('an owner can assign a successor and then leave', async () => {
  await actAs(db, ids[0]);
  await db.query("UPDATE public.org_memberships SET role = 'ORG_OWNER' WHERE user_id = $1",[ids[1]]);
  assert.equal((await db.query('DELETE FROM public.org_memberships WHERE user_id = $1 RETURNING id',[ids[0]])).rows.length,1);
});

test('post inserts cannot impersonate another account', async () => {
  await actAs(db, ids[5]);
  await assert.rejects(db.query("INSERT INTO public.posts(author_id,content) VALUES ($1,'Forged author')", [ids[0]]), (error)=>error.code==='42501');
});

test('organization publishing is scoped to an authorized membership', async () => {
  await actAs(db, ids[3]);
  await db.query("INSERT INTO public.posts(author_id,organization_id,author_type,content) VALUES ($1,$2,'ORGANIZATION','Allowed')",[ids[3],org]);
  await assert.rejects(db.query("INSERT INTO public.posts(author_id,organization_id,author_type,content) VALUES ($1,$2,'ORGANIZATION','Wrong organization')",[ids[3],otherOrg]),(error)=>error.code==='42501');
});

test('post audience is enforced for reads and existing posts retain their author', async () => {
  await actAs(db, ids[0]);
  const post = (await db.query("INSERT INTO public.posts(author_id,content,audience) VALUES ($1,'Connections only','CONNECTIONS') RETURNING id",[ids[0]])).rows[0];
  await actAs(db, ids[5]);
  assert.equal((await db.query('SELECT id FROM public.posts WHERE id = $1',[post.id])).rows.length,0);
  await actAs(db, ids[0]);
  await assert.rejects(db.query('UPDATE public.posts SET author_id = $1 WHERE id = $2',[ids[5],post.id]),(error)=>error.code==='42501');
});
