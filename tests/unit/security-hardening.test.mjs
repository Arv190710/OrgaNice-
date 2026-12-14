import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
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

const rateLimit = loadTypescript('src/lib/server/rate-limit.ts');
const serverEnv = loadTypescript('src/lib/server/env.ts');

test('rate limiter blocks requests past threshold and extracts forwarded client ip safely', () => {
  rateLimit.resetRateLimitBucketsForTest();
  const headers = new Headers({ 'x-forwarded-for': '203.0.113.10, 10.0.0.1' });
  const ip = rateLimit.getClientIdentifier(headers);
  assert.equal(ip, '203.0.113.10');

  assert.equal(rateLimit.checkRateLimit('test', ip, 2, 10_000).allowed, true);
  assert.equal(rateLimit.checkRateLimit('test', ip, 2, 10_000).allowed, true);
  const blocked = rateLimit.checkRateLimit('test', ip, 2, 10_000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds >= 1);
});

test('server-only env helper ignores placeholder values and reads configured secrets', () => {
  const prevService = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const prevGemini = process.env.GEMINI_API_KEY;
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'your-secret-service-role-key-here';
  process.env.GEMINI_API_KEY = 'real-server-secret-value';
  const secrets = serverEnv.getServerSecrets();
  assert.equal(secrets.supabaseServiceRoleKey, null);
  assert.equal(secrets.geminiApiKey, 'real-server-secret-value');
  if (prevService === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  else process.env.SUPABASE_SERVICE_ROLE_KEY = prevService;
  if (prevGemini === undefined) delete process.env.GEMINI_API_KEY;
  else process.env.GEMINI_API_KEY = prevGemini;
});

test('next.config.js disables X-Powered-By and sets strict public security headers', async () => {
  const prevEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  delete require.cache[require.resolve('../../next.config.js')];
  const nextConfig = require('../../next.config.js');
  assert.equal(nextConfig.poweredByHeader, false);
  const rules = await nextConfig.headers();
  const globalRule = rules.find((rule) => rule.source === '/(.*)');
  assert.ok(globalRule);
  const map = Object.fromEntries(globalRule.headers.map((h) => [h.key, h.value]));
  assert.equal(map['X-Frame-Options'], 'DENY');
  assert.equal(map['X-Content-Type-Options'], 'nosniff');
  assert.equal(map['Referrer-Policy'], 'strict-origin-when-cross-origin');
  assert.ok(map['Strict-Transport-Security'].includes('max-age=31536000'));
  assert.ok(map['Content-Security-Policy'].includes("frame-ancestors 'none'"));
  assert.ok(!map['Content-Security-Policy'].includes("'unsafe-eval'"));
  process.env.NODE_ENV = prevEnv;
});

test('demo-only routes and sample data modules are removed from src', () => {
  const removedPaths = [
    'src/app/admin',
    'src/app/verification',
    'src/app/dashboard/finance',
    'src/app/fundraising',
    'src/app/messages',
    'src/app/notifications',
    'src/app/search',
    'src/app/tags',
    'src/app/api/donate',
    'src/app/api/ai',
    'src/lib/store.ts',
    'src/lib/data.ts',
    'src/lib/seed-fixtures.ts',
    'src/components/layout/PersonaSwitcher.tsx',
    'src/components/ai/CopilotDrawer.tsx',
  ];
  for (const relPath of removedPaths) {
    assert.equal(fs.existsSync(path.resolve(relPath)), false, `${relPath} must remain removed`);
  }
});
