import 'server-only';
import { cache } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { getServerReadClient } from '../auth/server';
import type { Database } from '../auth/database';
import { journalDocumentSchema, type VisibleJournal } from '../journals';

export const getVisibleJournal = cache(async (id: string): Promise<VisibleJournal | null> => {
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)) return null;
  const client = await getServerReadClient();
  if (!client) throw new Error('Live journals are not configured.');
  const { data,error } = await client.rpc('visible_journal',{journal_key:id});
  if (error) throw new Error('The journal could not be loaded. Please try again.');
  if (!data) return null;
  // The original schema stored metrics as an object; current editors use rows.
  const metrics = Array.isArray(data.metrics) ? data.metrics : Object.entries(data.metrics || {}).map(([label,value]) => ({label,value}));
  // Parse just the content fields: identity/permissions came from the SQL projection.
  const content = journalDocumentSchema.safeParse({title:data.title,summary:data.summary,content:data.content,coverUrl:data.coverUrl || '',galleryUrls:data.galleryUrls,metrics,milestones:data.milestones,sponsors:data.sponsors,lessonsLearned:data.lessonsLearned,status:data.status});
  if (!content.success) throw new Error('This journal needs a content update. Please contact its organizer.');
  return {...data,...content.data};
});

export async function getManagedJournal(client: SupabaseClient<Database>, eventId: string) {
  const { data,error } = await client.from('event_journals').select('id').eq('event_id',eventId).order('updated_at',{ascending:false}).order('id').limit(1);
  if (error) throw new Error('The journal draft could not be loaded. Please try again.');
  return data?.[0] ? getVisibleJournal(data[0].id) : null;
}
