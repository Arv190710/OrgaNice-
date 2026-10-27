import { isLiveSupabaseConfigured } from './supabase';

/**
 * Non-blocking background sync helper for Supabase PostgreSQL REST API.
 * Uses native fetch so it functions cleanly without requiring the `@supabase/supabase-js` package.
 *
 * If Supabase environment variables are not present, it safely no-ops without throwing,
 * allowing the application to operate in pure local/offline persisted mode.
 */
export async function syncToSupabase(
  table: string,
  payload: Record<string, unknown>,
  method: 'POST' | 'PATCH' | 'PUT' | 'DELETE' = 'POST'
): Promise<boolean> {
  if (!isLiveSupabaseConfigured()) {
    return false;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !anonKey) {
    return false;
  }

  try {
    const url = `${supabaseUrl}/rest/v1/${table}`;
    const res = await fetch(url, {
      method,
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(payload),
    });

    return res.ok;
  } catch (err) {
    // Non-blocking warning only — local execution and state are completely preserved
    console.warn(`[SupabaseSync] Background REST sync to "${table}" failed:`, err);
    return false;
  }
}

/**
 * Safely fetches remote records from Supabase REST endpoint if configured.
 */
export async function fetchFromSupabase<T = Record<string, unknown>>(
  table: string,
  queryString = 'select=*'
): Promise<T[] | null> {
  if (!isLiveSupabaseConfigured()) {
    return null;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !anonKey) {
    return null;
  }

  try {
    const url = `${supabaseUrl}/rest/v1/${table}?${queryString}`;
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
        'Content-Type': 'application/json',
      },
    });

    if (!res.ok) return null;
    return (await res.json()) as T[];
  } catch (err) {
    console.warn(`[SupabaseSync] Query from "${table}" failed:`, err);
    return null;
  }
}
