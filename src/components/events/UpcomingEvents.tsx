'use client';

import Link from 'next/link';
import { useCurrentTime } from '@/components/layout/Clock';
import type { EventItem } from '@/lib/types';

export function UpcomingEvents({ events }: { events: EventItem[] }) {
  const now = useCurrentTime();
  const upcoming = events.filter((event) => Date.parse(event.date) >= now).sort((a, b) => Date.parse(a.date) - Date.parse(b.date)).slice(0, 3);
  return (
    <div className="space-y-3.5">
      {upcoming.length === 0 && <p className="text-sm text-slate-600">No upcoming events yet. <Link href="/events" className="text-emerald-800 underline">Browse event history.</Link></p>}
      {upcoming.map((event) => (
        <div key={event.id} className="flex items-center justify-between gap-3 p-1.5 rounded-xl hover:bg-slate-50 transition-colors">
          <div className="flex items-center gap-2.5 min-w-0">
            <time dateTime={event.date} className="w-11 rounded-xl bg-slate-900 text-white text-center shrink-0 px-1 py-2 text-xs">
              {new Date(event.date).toLocaleDateString('en-GB', { month: 'short', day: 'numeric', timeZone: 'Asia/Jakarta' })}
            </time>
            <div className="min-w-0">
              <Link href={`/events/${event.id}`} className="text-sm font-semibold text-slate-900 hover:text-emerald-800 line-clamp-2">{event.title}</Link>
              <p className="text-xs text-slate-600 truncate mt-1">{event.time} · {event.location}</p>
            </div>
          </div>
          <Link href={`/events/${event.id}`} className="min-h-11 flex items-center px-3 py-2 rounded-lg text-xs font-semibold text-emerald-800 border border-emerald-200 hover:bg-emerald-50 shrink-0">View event</Link>
        </div>
      ))}
    </div>
  );
}
