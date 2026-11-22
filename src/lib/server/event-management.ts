import 'server-only';
import { getServerReadClient } from '../auth/server';
import { reviewCursorSchema } from '../event-management';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../auth/database';

export async function getOwnRegistrationReference(client: SupabaseClient<Database>, userId: string, eventId: string) {
  const { data,error } = await client.from('event_registrations').select('id').eq('event_id',eventId).eq('user_id',userId).maybeSingle();
  if (error) throw new Error('Your registration reference could not be loaded. Please try again.');
  return data?.id || null;
}

export function decodeReviewCursor(cursor?: string) {
  if (!cursor) return undefined;
  try {
    if (cursor.length > 256) throw new Error('Too long');
    return reviewCursorSchema.parse(JSON.parse(Buffer.from(cursor,'base64url').toString('utf8')));
  } catch { throw new Error('Invalid review page. Return to the event to reset it.'); }
}
export async function getEventReviews(eventId: string, cursor?: string) {
  const client = await getServerReadClient();
  if (!client) throw new Error('Live event reviews are not configured.');
  const before = decodeReviewCursor(cursor);
  const { data,error } = await client.rpc('event_reviews_page',{target_event:eventId,page_size:11,...(before?{before_created:before.createdAt,before_id:before.id}:{})});
  if (error || !data) throw new Error('Reviews could not be loaded. Please try again.');
  const reviews = data.reviews.slice(0,10);
  const last = reviews.at(-1);
  const nextCursor = data.reviews.length > 10 && last ? Buffer.from(JSON.stringify({createdAt:last.createdAt,id:last.id})).toString('base64url') : null;
  return { ...data,reviews,nextCursor };
}
