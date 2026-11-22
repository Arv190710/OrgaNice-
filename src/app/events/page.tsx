import type { Metadata } from 'next';
import Link from 'next/link';
import { getDataMode,getPublicSupabaseConfig } from '@/lib/auth/config';
import { eventFiltersSchema } from '@/lib/events';
import { decodeEventCursor,listVisibleEvents } from '@/lib/server/events';
import DemoEvents from '@/components/events/DemoEvents';
import { EventFiltersForm,LiveEventCard,nextEventsHref } from '@/components/events/LiveEvents';

export const metadata:Metadata={title:'Events',description:'Discover campus events, compare fees and deadlines, and register with your community.'};
export default async function EventsPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
  if(getDataMode()==='demo')return <DemoEvents/>;
  if(!getPublicSupabaseConfig())return <div className="mx-auto max-w-xl p-8"><h1 className="text-2xl font-semibold">Event discovery is unavailable</h1><p className="mt-3 text-sm text-slate-600">The live service is not configured. Please contact the site operator.</p></div>;
  const parsed=eventFiltersSchema.safeParse(await searchParams);
  if(!parsed.success)return <div className="mx-auto max-w-xl p-8 space-y-4"><h1 className="text-2xl font-semibold">Check your event filters</h1><p className="text-sm text-slate-600">{parsed.error.issues[0]?.message}</p><Link href="/events" className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline">Clear filters</Link></div>;
  try { decodeEventCursor(parsed.data.cursor); }
  catch { return <div className="mx-auto max-w-xl p-8 space-y-4"><h1 className="text-2xl font-semibold">This event page is invalid</h1><p className="text-sm text-slate-600">Clear the page filter to browse events again.</p><Link href="/events" className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline">Clear filters</Link></div>; }
  const {events,nextCursor}=await listVisibleEvents(parsed.data);
  return <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
    <div className="flex flex-wrap items-start justify-between gap-4"><div><h1 className="text-2xl font-bold text-slate-900">Events</h1><p className="mt-1 text-sm text-slate-600">Find opportunities, check the details, and join your community.</p></div><Link href="/events/new" className="inline-flex min-h-11 items-center rounded-full bg-emerald-950 px-5 py-2 text-sm font-semibold text-white">Create event</Link></div>
    <EventFiltersForm key={JSON.stringify(parsed.data)} filters={parsed.data}/>
    {events.length?<div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">{events.map(event=><LiveEventCard key={event.id} event={event}/>)}</div>:<div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-3"><h2 className="text-lg font-semibold text-slate-900">No events found</h2><p className="text-sm text-slate-600">Try another topic, view past events, or publish an event for your organization.</p><Link href="/events?period=ALL" className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline">Browse all dates</Link></div>}
    {nextCursor&&<div className="flex justify-center"><Link href={nextEventsHref(parsed.data,nextCursor)} className="inline-flex min-h-11 items-center rounded-full border border-slate-300 bg-white px-5 py-2 text-sm font-semibold text-emerald-900">Next events</Link></div>}
  </div>;
}
