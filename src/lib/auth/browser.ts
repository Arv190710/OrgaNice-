'use client';

import { createBrowserClient } from '@supabase/ssr';
import { getDataMode, getPublicSupabaseConfig } from './config';
import type { Database } from './database';

let client: ReturnType<typeof createBrowserClient<Database>> | undefined;
export function getBrowserAuthClient() {
  const config = getPublicSupabaseConfig();
  if (getDataMode() !== 'live' || !config) throw new Error('Live authentication is not configured.');
  client ??= createBrowserClient<Database>(config.url, config.key);
  return client;
}
