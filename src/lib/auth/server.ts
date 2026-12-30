import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { cache } from 'react';
import { getPublicSupabaseConfig } from './config';
import type { Database } from './database';

export async function getServerAuthClient() {
  const config = getPublicSupabaseConfig();
  if (!config) return null;
  const jar = await cookies();
  return createServerClient<Database>(config.url, config.key, {
    global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }) },
    cookies: {
      getAll: () => jar.getAll(),
      setAll(values) {
        // Server Components cannot set cookies; proxy refreshes them before
        // render. Actions and route handlers persist the returned cookie options.
        try { values.forEach(({ name, value, options }) => jar.set(name, value, options)); }
        catch { /* Read-only Server Component context. */ }
      },
    },
  });
}

export const getValidatedAuthClient = cache(async () => {
  const client = await getServerAuthClient();
  if (!client) return null;
  const { data: { user }, error } = await client.auth.getUser();
  return error || !user ? null : { client, user };
});

// Auth may revoke a session before its access JWT expires at PostgREST. Public
// reads must discard that JWT rather than continue its membership permissions.
export async function getServerReadClient() {
  const context = await getValidatedAuthClient();
  if (context) return context.client;
  const config = getPublicSupabaseConfig();
  if (!config) return null;
  return createServerClient<Database>(config.url, config.key, {
    global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }) },
    cookies: { getAll: () => [], setAll() {} },
  });
}

let cachedGoogleSetting: { url: string; key: string; enabled: boolean; expiresAt: number } | null = null;

export function resetGoogleAuthSettingCacheForTest() {
  cachedGoogleSetting = null;
}

export async function resolveGoogleAuthEnabled(): Promise<boolean> {
  const flag = (process.env.GOOGLE_AUTH_ENABLED || process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED)?.trim().toLowerCase();
  if (flag === 'true') return true;
  if (flag === 'false') return false;

  const config = getPublicSupabaseConfig();
  if (!config) return false;

  const now = Date.now();
  if (
    cachedGoogleSetting &&
    cachedGoogleSetting.url === config.url &&
    cachedGoogleSetting.key === config.key &&
    cachedGoogleSetting.expiresAt > now
  ) {
    return cachedGoogleSetting.enabled;
  }

  try {
    const response = await fetch(`${config.url}/auth/v1/settings`, {
      headers: { apikey: config.key },
      cache: 'no-store',
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) return false;
    const payload = (await response.json()) as { external?: { google?: boolean } };
    const enabled = Boolean(payload?.external?.google);
    cachedGoogleSetting = { url: config.url, key: config.key, enabled, expiresAt: now + 60_000 };
    return enabled;
  } catch {
    return false;
  }
}
