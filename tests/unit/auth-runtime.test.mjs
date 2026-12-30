import { beforeEach, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { loadTypescript } from '../helpers/load-typescript.mjs';

const require = createRequire(import.meta.url);
const serverOnlyPath = require.resolve('server-only');
require.cache[serverOnlyPath] = {
  id: serverOnlyPath,
  filename: serverOnlyPath,
  loaded: true,
  exports: {},
};

const config = loadTypescript('src/lib/auth/config.ts');
const serverAuth = loadTypescript('src/lib/auth/server.ts');
const { credentialsSchema } = loadTypescript('src/lib/auth/validation.ts');
const keys = [
  'NEXT_PUBLIC_DATA_MODE',
  'SUPABASE_URL',
  'SUPABASE_ANON_KEY',
  'APP_URL',
  'SITE_URL',
  'GOOGLE_AUTH_ENABLED',
  'NEXT_PUBLIC_SUPABASE_URL',
  'NEXT_PUBLIC_SUPABASE_ANON_KEY',
  'NEXT_PUBLIC_APP_URL',
  'NEXT_PUBLIC_SITE_URL',
  'NEXT_PUBLIC_GOOGLE_AUTH_ENABLED',
  'VERCEL',
  'VERCEL_ENV',
  'VERCEL_URL',
  'VERCEL_BRANCH_URL',
  'VERCEL_PROJECT_PRODUCTION_URL',
];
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

test('demo mode cannot be enabled and invalid config stays safely disabled', () => {
  process.env.NEXT_PUBLIC_DATA_MODE = 'demo';
  assert.equal(config.getDataMode(), 'live');
  process.env.SUPABASE_URL = 'https://project.supabase.co';
  process.env.SUPABASE_ANON_KEY = jwt('anon');
  assert.ok(config.getPublicSupabaseConfig());
  process.env.SUPABASE_ANON_KEY = 'your-public-anon-key-here';
  assert.equal(config.getPublicSupabaseConfig(), null);
});

test('server-only Supabase and app origin env vars work without NEXT_PUBLIC prefix', () => {
  process.env.SUPABASE_URL = 'https://serveronly.supabase.co';
  process.env.SUPABASE_ANON_KEY = jwt('anon');
  process.env.APP_URL = 'https://organice.id';
  process.env.GOOGLE_AUTH_ENABLED = 'true';
  assert.deepEqual(config.getPublicSupabaseConfig(), {
    url: 'https://serveronly.supabase.co',
    key: jwt('anon'),
  });
  assert.equal(config.getAppOrigin(), 'https://organice.id');
  assert.equal(config.isGoogleAuthEnabled(), true);
});

test('placeholder, secret, malformed and nonpublic keys are rejected', () => {
  process.env.SUPABASE_URL = 'https://project.supabase.co';
  for (const key of ['your-key','sb_secret_test','invalid',jwt('service_role'),jwt('authenticated')]) {
    process.env.SUPABASE_ANON_KEY = key;
    assert.equal(config.getPublicSupabaseConfig(),null);
  }
  process.env.SUPABASE_ANON_KEY = 'sb_publishable_local_test';
  assert.ok(config.getPublicSupabaseConfig());
});

test('database configuration rejects credentials in URLs and insecure nonlocal origins', () => {
  process.env.SUPABASE_ANON_KEY = jwt('anon');
  for (const url of ['http://project.supabase.co','https://password@project.supabase.co','https://project.supabase.co/path','https://your-project-ref.supabase.co','https://project.supabase.co?token=secret']) {
    process.env.SUPABASE_URL = url;
    assert.equal(config.getPublicSupabaseConfig(),null);
  }
  process.env.SUPABASE_URL = 'http://127.0.0.1:54321';
  assert.ok(config.getPublicSupabaseConfig());
});

test('OAuth requires a valid app origin and an explicit provider flag', () => {
  process.env.APP_URL = 'http://127.0.0.1:3100';
  assert.equal(config.getAppOrigin(),'http://127.0.0.1:3100');
  assert.equal(config.isGoogleAuthEnabled(),false);
  process.env.GOOGLE_AUTH_ENABLED = 'true';
  assert.equal(config.isGoogleAuthEnabled(),true);
  process.env.APP_URL = 'https://organice.test/redirect';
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

test('origin resolution falls back to Vercel hosts when APP_URL is unset without weakening explicit APP_URL', () => {
  process.env.VERCEL_ENV = 'production';
  process.env.VERCEL_PROJECT_PRODUCTION_URL = 'orga-nice-otw-final.vercel.app';
  process.env.VERCEL_URL = 'orga-nice-otw-final-abc123.vercel.app';
  process.env.VERCEL_BRANCH_URL = 'orga-nice-otw-final-git-main.vercel.app';
  assert.equal(config.getAppOrigin(), 'https://orga-nice-otw-final.vercel.app');
  assert.equal(
    config.resolveRequestOrigin('https://orga-nice-otw-final-git-main.vercel.app'),
    'https://orga-nice-otw-final-git-main.vercel.app'
  );
  assert.equal(
    config.resolveRequestOrigin('https://attacker.test'),
    'https://orga-nice-otw-final.vercel.app'
  );

  process.env.APP_URL = 'https://organice.id';
  assert.equal(
    config.resolveRequestOrigin('https://orga-nice-otw-final-git-main.vercel.app'),
    'https://organice.id'
  );
  process.env.APP_URL = 'https://organice.test/invalid-path';
  assert.equal(config.getAppOrigin(), null);
  assert.equal(config.resolveRequestOrigin('https://orga-nice-otw-final.vercel.app'), null);

  process.env.VERCEL = '1';
  process.env.APP_URL = 'https://orga-nice-otw-final.vercel.app';
  const sameOriginHeaders = new Headers({
    origin: 'https://organice-idnitfest.vercel.app',
    'x-forwarded-host': 'organice-idnitfest.vercel.app',
    'x-forwarded-proto': 'https',
  });
  assert.equal(
    config.resolveVercelRequestOrigin(sameOriginHeaders),
    'https://organice-idnitfest.vercel.app'
  );
  const mismatchHeaders = new Headers({
    origin: 'https://attacker.test',
    'x-forwarded-host': 'organice-idnitfest.vercel.app',
    'x-forwarded-proto': 'https',
  });
  assert.equal(
    config.resolveVercelRequestOrigin(mismatchHeaders),
    'https://orga-nice-otw-final.vercel.app'
  );
});

test('resolveGoogleAuthEnabled respects explicit flags and auto-detects from Supabase settings when unset', async () => {
  serverAuth.resetGoogleAuthSettingCacheForTest();
  process.env.SUPABASE_URL = 'https://project.supabase.co';
  process.env.SUPABASE_ANON_KEY = jwt('anon');

  process.env.GOOGLE_AUTH_ENABLED = 'false';
  assert.equal(await serverAuth.resolveGoogleAuthEnabled(), false);

  process.env.GOOGLE_AUTH_ENABLED = 'true';
  assert.equal(await serverAuth.resolveGoogleAuthEnabled(), true);

  delete process.env.GOOGLE_AUTH_ENABLED;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    assert.equal(String(url), 'https://project.supabase.co/auth/v1/settings');
    return new Response(JSON.stringify({ external: { google: true } }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  };
  try {
    assert.equal(await serverAuth.resolveGoogleAuthEnabled(), true);
    serverAuth.resetGoogleAuthSettingCacheForTest();
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ external: { google: false } }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    assert.equal(await serverAuth.resolveGoogleAuthEnabled(), false);
  } finally {
    globalThis.fetch = originalFetch;
    serverAuth.resetGoogleAuthSettingCacheForTest();
  }
});
