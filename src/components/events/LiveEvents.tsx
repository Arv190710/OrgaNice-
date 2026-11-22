import Link from 'next/link';
import { Calendar,MapPin,Users,ShieldCheck } from 'lucide-react';
import { MediaImage } from '@/components/ui/MediaImage';
import { eventCategories,type EventFilters,type VisibleEvent } from '@/lib/events';

export function EventFiltersForm({filters}:{filters:EventFilters}){
  const control='min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800';
  return <form action="/events" aria-label="Filter events" className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
    <div><label htmlFor="event-search" className="block text-sm font-semibold text-slate-700 mb-1">Search events</label><input id="event-search" name="q" type="search" maxLength={100} defaultValue={filters.q} placeholder="Event, organizer or topic" className={control}/></div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <label className="text-sm font-medium text-slate-700">Category<select name="category" defaultValue={filters.category} className={`${control} mt-1`}><option value="ALL">All categories</option>{eventCategories.map(category=><option key={category} value={category}>{category.replaceAll('_',' ')}</option>)}</select></label>
      <label className="text-sm font-medium text-slate-700">Location<select name="format" defaultValue={filters.format} className={`${control} mt-1`}><option value="ALL">All locations</option><option value="ONLINE">Online</option><option value="OFFLINE">In person</option></select></label>
      <label className="text-sm font-medium text-slate-700">Fee<select name="fee" defaultValue={filters.fee} className={`${control} mt-1`}><option value="ALL">All fees</option><option value="FREE">Free</option><option value="PAID">Paid</option></select></label>
      <label className="text-sm font-medium text-slate-700">Dates<select name="period" defaultValue={filters.period} className={`${control} mt-1`}><option value="UPCOMING">Upcoming</option><option value="PAST">Past events</option><option value="ALL">All dates</option></select></label>
    </div>
    <div className="flex flex-wrap items-center gap-4"><button type="submit" className="min-h-11 rounded-full bg-emerald-950 px-5 py-2 text-sm font-semibold text-white">Apply filters</button><Link href="/events" className="inline-flex min-h-11 items-center text-sm font-semibold text-slate-700 underline">Clear filters</Link></div>
  </form>;
}

export function LiveEventCard({event}:{event:VisibleEvent}){
  return <article className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
    <div className="relative aspect-[16/10] bg-slate-100"><MediaImage src={event.poster_url||undefined} fallbackSrc="/images/event-unavailable.svg" alt="" className="h-full w-full object-cover"/><span className="absolute left-3 top-3 rounded-full bg-emerald-800 px-3 py-1 text-xs font-semibold text-white">{event.category.replaceAll('_',' ')}</span></div>
    <div className="flex flex-1 flex-col gap-3 p-4">
      <h2 className="text-lg font-semibold text-slate-900 break-words"><Link href={`/events/${event.id}`} prefetch={false} className="hover:text-emerald-800">{event.title}</Link></h2>
      {event.cancelled_at&&<p className="text-sm font-semibold text-amber-950">Cancelled</p>}
      <p className="flex items-center gap-2 text-sm text-slate-600"><Calendar className="size-4 shrink-0" aria-hidden="true"/><time dateTime={event.event_date}>{event.event_date}</time> · {event.event_time}</p>
      <p className="flex items-center gap-2 text-sm text-slate-600"><MapPin className="size-4 shrink-0" aria-hidden="true"/><span className="truncate">{event.is_online?'Online':event.location}</span></p>
      <p className="text-sm font-medium text-slate-700">{event.organization_name}{event.organizer_verified&&<ShieldCheck className="ml-1 inline size-4 text-emerald-700" aria-label="Verified institutional representation"/>}</p>
      <p className="line-clamp-2 text-sm leading-relaxed text-slate-600">{event.description}</p>
      <div className="mt-auto flex flex-wrap justify-between gap-2 text-sm"><span className="font-semibold text-slate-900">{event.fee===0?'Free':`Rp ${event.fee.toLocaleString('id-ID')}`}</span><span className="inline-flex items-center gap-1 text-slate-600"><Users className="size-4" aria-hidden="true"/>{event.registered_count.toLocaleString('id-ID')} / {event.max_participants.toLocaleString('id-ID')}</span></div>
      <Link href={`/events/${event.id}`} prefetch={false} className="inline-flex min-h-11 items-center justify-center rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-50">View details</Link>
    </div>
  </article>;
}

export function nextEventsHref(filters:EventFilters,cursor:string){
  const params=new URLSearchParams({q:filters.q,category:filters.category,format:filters.format,fee:filters.fee,period:filters.period,cursor});
  return `/events?${params.toString()}`;
}
