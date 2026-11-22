import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../auth/database';
import type { NetworkFilters } from '../network';

export async function getNetworkPage(client:SupabaseClient<Database>, filters:NetworkFilters) {
  const [summary,people,organizations] = await Promise.all([
    client.rpc('network_summary'),
    filters.mode === 'ORGANIZATIONS' ? Promise.resolve(null) : client.rpc('network_people',{view_filter:filters.mode,search_text:filters.q,institution_filter:filters.institution,after_id:filters.after,page_size:13}),
    filters.mode === 'ORGANIZATIONS' ? client.rpc('network_organizations',{search_text:filters.q,following_only:filters.following === 'FOLLOWING',after_id:filters.after,page_size:13}) : Promise.resolve(null),
  ]);
  if(summary.error || !summary.data || people?.error || organizations?.error) throw new Error('Your network could not be loaded. Please try again.');
  const personRows=people?.data || [], orgRows=organizations?.data || [];
  const rows=filters.mode === 'ORGANIZATIONS' ? orgRows : personRows;
  return {summary:summary.data,people:personRows.slice(0,12),organizations:orgRows.slice(0,12),next:rows.length>12?rows[11].id:null};
}
