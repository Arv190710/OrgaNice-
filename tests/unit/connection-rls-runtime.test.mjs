import { before, after, beforeEach, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const ids = ['10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000003'];
let db;
before(async () => {
  db = new PGlite();
  // Only the Supabase auth identity hook is provided by the harness. Every table,
  // policy, constraint and trigger under test comes from the actual migrations.
  await db.exec(`CREATE SCHEMA auth;
    CREATE TABLE auth.users (id UUID PRIMARY KEY, email TEXT, raw_user_meta_data JSONB DEFAULT '{}');
    CREATE ROLE authenticated NOLOGIN;
    CREATE ROLE anon NOLOGIN;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
      $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    GRANT USAGE ON SCHEMA public, auth TO authenticated, anon;`);
  for (const file of readdirSync('supabase/migrations').filter((name) => name.endsWith('.sql')).sort()) {
    await db.exec(readFileSync(`supabase/migrations/${file}`, 'utf8'));
  }
  await db.exec('GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated, anon;');
  for (let i = 0; i < ids.length; i++) {
    await db.query('INSERT INTO auth.users (id) VALUES ($1)', [ids[i]]);
    await db.query('INSERT INTO public.profiles (id, email, full_name, handle) VALUES ($1, $2, $3, $4)', [ids[i], `user${i}@example.test`, `User ${i}`, `user${i}`]);
  }
});
after(async () => { await db?.close(); });
beforeEach(async () => { await db.exec('BEGIN'); });
afterEach(async () => { await db.exec('ROLLBACK'); });

async function asUser(index) {
  await db.exec('SET LOCAL ROLE authenticated');
  await db.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [ids[index]]);
}
async function request() {
  await asUser(0);
  return (await db.query('INSERT INTO public.user_connections (user_id, target_user_id) VALUES ($1, $2) RETURNING *', [ids[0], ids[1]])).rows[0];
}

test('real database defaults new connections to pending and rejects self-approved inserts', async () => {
  const row = await request();
  assert.equal(row.status, 'PENDING');
  await assert.rejects(db.query("INSERT INTO public.user_connections (user_id, target_user_id, status) VALUES ($1, $2, 'CONNECTED')", [ids[0], ids[2]]), (error) => error.code === '42501');
});

test('sender and unrelated user cannot accept, while recipient can accept once', async () => {
  const row = await request();
  const update = () => db.query("UPDATE public.user_connections SET status = 'CONNECTED' WHERE id = $1 RETURNING *", [row.id]);
  assert.equal((await update()).rows.length, 0);
  await asUser(2);
  assert.equal((await update()).rows.length, 0);
  await asUser(1);
  assert.equal((await update()).rows[0].status, 'CONNECTED');
  assert.equal((await db.query("UPDATE public.user_connections SET status = 'REJECTED' WHERE id = $1 RETURNING *", [row.id])).rows.length, 0);
});

test('recipient cannot replace participants while accepting a request', async () => {
  const row = await request();
  await asUser(1);
  await assert.rejects(db.query("UPDATE public.user_connections SET user_id = $1, status = 'CONNECTED' WHERE id = $2", [ids[2], row.id]), (error) => error.code === '42501');
});

test('reverse requests cannot create two independent relationships', async () => {
  await request();
  await asUser(1);
  await assert.rejects(db.query('INSERT INTO public.user_connections (user_id, target_user_id) VALUES ($1, $2)', [ids[1], ids[0]]), (error) => error.code === '23505');
});

test('requester can cancel and recipient can decline', async () => {
  const row = await request();
  assert.equal((await db.query('DELETE FROM public.user_connections WHERE id = $1 RETURNING *', [row.id])).rows.length, 1);
  const next = await request();
  await asUser(1);
  assert.equal((await db.query("UPDATE public.user_connections SET status = 'REJECTED' WHERE id = $1 RETURNING *", [next.id])).rows[0].status, 'REJECTED');
});

test('one-way follows are independent and an authenticated user cannot follow as someone else', async () => {
  await asUser(0);
  assert.equal((await db.query('INSERT INTO public.user_follows (user_id, target_user_id) VALUES ($1, $2) RETURNING *', [ids[0], ids[1]])).rows.length, 1);
  await assert.rejects(db.query('INSERT INTO public.user_follows (user_id, target_user_id) VALUES ($1, $2)', [ids[2], ids[1]]), (error) => error.code === '42501');
});

test('anonymous callers cannot initiate a connection', async () => {
  await db.exec('SET LOCAL ROLE anon');
  await assert.rejects(db.query('INSERT INTO public.user_connections (user_id, target_user_id) VALUES ($1, $2)', [ids[0], ids[1]]), (error) => error.code === '42501');
});

test('fresh migrations preserve the snapshot’s event role and participation status contract', async () => {
  const { rows } = await db.query("SELECT column_name, column_default FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'event_registrations' AND column_name IN ('role', 'status') ORDER BY column_name");
  assert.equal(rows.length, 2);
  assert.match(rows.find((row) => row.column_name === 'role').column_default, /PARTICIPANT/);
  assert.match(rows.find((row) => row.column_name === 'status').column_default, /UPCOMING/);
});
