import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../auth/database';
import type { PlatformAdminOverview } from '../platform-admin';

export async function getPlatformAdminOverview(
  client: SupabaseClient<Database>
): Promise<PlatformAdminOverview> {
  const { data, error } = await client.rpc('platform_admin_overview');
  if (error || !data) {
    throw new Error('Platform admin overview could not be loaded.');
  }
  return data;
}
