import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../auth/database';
import type {
  OwnPersonalVerificationState,
  PlatformVerificationQueueItem,
} from '../personal-verification';

export async function getOwnPersonalVerification(
  client: SupabaseClient<Database>
): Promise<OwnPersonalVerificationState> {
  const { data, error } = await client.rpc('own_personal_verification');
  if (error || !data) {
    throw new Error('Your personal verification status could not be loaded.');
  }
  return data;
}

export async function listPlatformPersonalVerificationQueue(
  client: SupabaseClient<Database>,
  statusFilter: 'ALL' | 'PENDING' | 'NEEDS_INFO' | 'VERIFIED' | 'REJECTED' = 'ALL'
): Promise<PlatformVerificationQueueItem[]> {
  const { data, error } = await client.rpc('platform_personal_verification_queue', {
    status_filter: statusFilter,
  });
  if (error) {
    throw new Error('Personal verification queue could not be loaded.');
  }
  return (data || []) as PlatformVerificationQueueItem[];
}
