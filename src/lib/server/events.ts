import 'server-only';
import { cache } from 'react';
import { getServerReadClient } from '../auth/server';
import { eventCursorSchema, type EventFilters, type VisibleEvent } from '../events';

export async function withEventLifecycle(events:VisibleEvent[],includeDetails=false):Promise<VisibleEvent[]> {
  if (!events.length) return [];
  const client=await getServerReadClient();
  if (!client) throw new Error('Live event discovery is not configured.');
  const ids = events.map(event=>event.id);
  const [{data,error}, metaResult] = await Promise.all([
    client.rpc('event_lifecycle',{event_ids:ids,include_details:includeDetails}),
    client.rpc('event_discovery_meta',{event_ids:ids}).then(res => res, () => ({ data: null, error: true })),
  ]);
  if(error)throw new Error('Event status could not be loaded. Please try again.');
  const lifecycle=new Map((data||[]).map(row=>[row.id,row]));
  const metaMap = new Map(
    (!metaResult.error && Array.isArray(metaResult.data) ? metaResult.data : []).map((row) => [row.id, row])
  );
  // A visibility change between reads must not retain the earlier private row.
  // Use the final complete projection so editor content and its revision always
  // come from the same database snapshot. Preserve discovery's selected order.
  return events.flatMap(event=>{
    const state=lifecycle.get(event.id);
    if (!state) return [];
    const meta = metaMap.get(event.id);
    if (!meta) return [state];
    return [{
      ...state,
      tags: Array.isArray(meta.tags) ? meta.tags : [],
      tagDetails: Array.isArray(meta.tagDetails) ? meta.tagDetails : [],
      bookmarked: Boolean(meta.bookmarked),
      bookmarkCount: typeof meta.bookmarkCount === 'number' ? meta.bookmarkCount : 0,
    }];
  });
}

export function decodeEventCursor(cursor?:string) {
  if (!cursor) return undefined;
  try { return eventCursorSchema.parse(JSON.parse(Buffer.from(cursor,'base64url').toString('utf8'))); }
  catch { throw new Error('Invalid event page. Clear the page filter and try again.'); }
}

export async function listVisibleEvents(filters:EventFilters) {
  const client=await getServerReadClient();
  if (!client) throw new Error('Live event discovery is not configured.');
  const cursor=decodeEventCursor(filters.cursor);
  const {data,error}=await client.rpc('visible_events',{
    search_text:filters.q,category_filter:filters.category,format_filter:filters.format,fee_filter:filters.fee,
    period_filter:filters.period,...(cursor?{after_date:cursor.date,after_id:cursor.id}:{}),page_size:13,
  });
  if(error)throw new Error('Events could not be loaded. Please try again.');
  const events=await withEventLifecycle((data||[]).slice(0,12));
  const last=events.at(-1);
  const nextCursor=(data?.length||0)>12&&last?Buffer.from(JSON.stringify({date:last.event_date,id:last.id})).toString('base64url'):null;
  return {events,nextCursor};
}

export const getVisibleEvent=cache(async (key:string):Promise<VisibleEvent|null>=>{
  if(key.length>150)return null;
  const client=await getServerReadClient();
  if(!client)throw new Error('Live event discovery is not configured.');
  const {data,error}=await client.rpc('visible_events',{event_key:key,period_filter:'ALL',page_size:1});
  if(error)throw new Error('This event could not be loaded. Please try again.');
  return (await withEventLifecycle(data||[],true))[0]||null;
});
