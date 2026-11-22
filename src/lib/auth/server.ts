import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { cache } from 'react';
import { getDataMode, getPublicSupabaseConfig } from './config';
import type { Database } from './database';

export async function getServerAuthClient() {
  const config = getPublicSupabaseConfig();
  if (getDataMode() !== 'live' || !config) return null;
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
  if (getDataMode() !== 'live' || !config) return null;
  return createServerClient<Database>(config.url, config.key, {
    global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }) },
    cookies: { getAll: () => [], setAll() {} },
  });
}
