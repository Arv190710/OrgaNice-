import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

// PostgreSQL executes the real ordered migrations. Only Supabase's auth identity
// interface is supplied here; authorization is never simulated in JavaScript.
export async function createDatabase() {
  const db = new PGlite();
  await db.exec(`CREATE SCHEMA auth;
    CREATE TABLE auth.users (id UUID PRIMARY KEY, email TEXT, raw_user_meta_data JSONB DEFAULT '{}');
    CREATE ROLE authenticated NOLOGIN; CREATE ROLE anon NOLOGIN;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
      $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    GRANT USAGE ON SCHEMA public, auth TO authenticated, anon;`);
  for (const name of readdirSync('supabase/migrations').filter((file) => file.endsWith('.sql')).sort()) {
    await db.exec(readFileSync(`supabase/migrations/${name}`, 'utf8'));
  }
  await db.exec('GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated, anon;');
  return db;
}

export async function actAs(db, id) {
  await db.exec(`SET LOCAL ROLE ${id ? 'authenticated' : 'anon'}`);
  await db.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [id ?? '']);
}
