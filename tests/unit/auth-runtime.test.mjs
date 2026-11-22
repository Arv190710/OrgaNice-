import { beforeEach, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { loadTypescript } from '../helpers/load-typescript.mjs';

const config = loadTypescript('src/lib/auth/config.ts');
const { credentialsSchema } = loadTypescript('src/lib/auth/validation.ts');
const keys = ['NEXT_PUBLIC_DATA_MODE','NEXT_PUBLIC_SUPABASE_URL','NEXT_PUBLIC_SUPABASE_ANON_KEY','NEXT_PUBLIC_APP_URL','NEXT_PUBLIC_GOOGLE_AUTH_ENABLED'];
let previous;
const jwt = (role) => `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify({role})).toString('base64url')}.test-signature`;
beforeEach(() => {
  previous = Object.fromEntries(keys.map((key) => [key,process.env[key]]));
  keys.forEach((key) => delete process.env[key]);
});
afterEach(() => {
  for (const key of keys) {
    if (previous[key] === undefined) delete process.env[key]; else process.env[key] = previous[key];
  }
});

test('credentials alone do not enable live mode; explicit live with invalid config stays live', () => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://project.supabase.co';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = jwt('anon');
  assert.equal(config.getDataMode(),'demo');
  assert.ok(config.getPublicSupabaseConfig());
  process.env.NEXT_PUBLIC_DATA_MODE = 'live';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'your-public-anon-key-here';
  assert.equal(config.getDataMode(),'live');
  assert.equal(config.getPublicSupabaseConfig(),null);
});

test('placeholder, secret, malformed and nonpublic keys are rejected', () => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://project.supabase.co';
  for (const key of ['your-key','sb_secret_test','invalid',jwt('service_role'),jwt('authenticated')]) {
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = key;
    assert.equal(config.getPublicSupabaseConfig(),null);
  }
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'sb_publishable_local_test';
  assert.ok(config.getPublicSupabaseConfig());
});

test('database configuration rejects credentials in URLs and insecure nonlocal origins', () => {
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = jwt('anon');
  for (const url of ['http://project.supabase.co','https://password@project.supabase.co','https://project.supabase.co/path','https://your-project-ref.supabase.co','https://project.supabase.co?token=secret']) {
    process.env.NEXT_PUBLIC_SUPABASE_URL = url;
    assert.equal(config.getPublicSupabaseConfig(),null);
  }
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:54321';
  assert.ok(config.getPublicSupabaseConfig());
});

test('OAuth requires a public app origin and an explicit provider flag in live mode', () => {
  process.env.NEXT_PUBLIC_APP_URL = 'http://127.0.0.1:3100';
  assert.equal(config.getAppOrigin(),'http://127.0.0.1:3100');
  process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED = 'true';
  assert.equal(config.isGoogleAuthEnabled(),false);
  process.env.NEXT_PUBLIC_DATA_MODE = 'live';
  assert.equal(config.isGoogleAuthEnabled(),true);
  process.env.NEXT_PUBLIC_APP_URL = 'https://organice.test/redirect';
  assert.equal(config.getAppOrigin(),null);
});

test('return paths reject external, encoded network, backslash and control-character redirects', () => {
  for (const value of ['https://attacker.test','//attacker.test','/%2fattacker.test','/\\attacker.test','/%5cattacker.test','/%0d%0aLocation:test','/%','/bad path',{},null]) {
    assert.equal(config.safeReturnPath(value),'/account');
  }
  assert.equal(config.safeReturnPath('/events?category=Academic#calendar'),'/events?category=Academic#calendar');
});

test('registration validates real credentials and strips client-selected privileges', () => {
  const input = { kind:'register',fullName:' Sample Person ',email:' PERSON@EXAMPLE.TEST ',password:'long-password',role:'PLATFORM_ADMIN',isVerified:true };
  const value = credentialsSchema.parse(input);
  assert.equal(value.email,'person@example.test');
  assert.equal(value.fullName,'Sample Person');
  assert.equal(value.role,undefined);
  assert.equal(value.isVerified,undefined);
  for (const bad of [{...input,password:'short'},{...input,fullName:''},{...input,email:'bad'},{...input,password:true},{...input,kind:'admin'},{...input,password:'a'.repeat(257)}]) {
    assert.equal(credentialsSchema.safeParse(bad).success,false);
  }
});
