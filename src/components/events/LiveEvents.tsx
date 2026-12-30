import Link from 'next/link';
import { Calendar, MapPin, Users } from 'lucide-react';
import { FeedText } from '@/components/feed/FeedText';
import { OrganizationVerifiedBadge } from '@/components/ui/IdentityBadges';
import { LocalizedEventCategory } from '@/components/ui/LocalizedLabels';
import { MediaImage } from '@/components/ui/MediaImage';
import { LocalizedEventDate, LocalizedEventMonth } from './LocalizedEventDate';
import type { EventFilters, VisibleEvent } from '@/lib/events';

function dateTile(dateStr: string) {
  const parsed = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return { month: 'TBD', day: '--' };
  return {
    month: parsed.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' }).toUpperCase(),
    day: String(parsed.getUTCDate()).padStart(2, '0'),
  };
}

export function LiveEventCard({ event }: { event: VisibleEvent }) {
  const tile = dateTile(event.event_date);
  return (
    <article className="editorial-card ui-enter flex min-w-0 flex-col overflow-hidden rounded-2xl">
      <div className="relative aspect-[16/10] border-b border-[#DFE7E0] bg-[#EEF5F0]">
        <MediaImage
          src={event.poster_url || '/images/ui/event-thumb-community.jpg'}
          fallbackSrc="/images/ui/event-thumb-community.jpg"
          alt=""
          className="h-full w-full object-cover"
        />
        <span className="absolute left-3 top-3 rounded-full bg-[#064E3B] px-3 py-1 text-xs font-semibold text-white shadow-sm">
          <LocalizedEventCategory category={event.category} />
        </span>
        <div
          aria-hidden="true"
          className="absolute right-3 top-3 flex min-w-[44px] flex-col items-center rounded-xl border border-[#CFE0D4] bg-white/95 px-2 py-1 text-[#064E3B] shadow-sm"
        >
          <span className="text-[10px] font-bold leading-none">
            <LocalizedEventMonth isoDate={event.event_date} />
          </span>
          <span className="mt-0.5 text-sm font-bold leading-none">{tile.day}</span>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <h2 className="text-lg font-bold text-[#0F1F18] [overflow-wrap:anywhere]">
          <Link href={`/events/${event.id}`} prefetch={false} className="hover:text-[#064E3B] hover:underline">
            {event.title}
          </Link>
        </h2>
        {event.cancelled_at && (
          <p className="text-sm font-semibold text-amber-950">
            <FeedText k="eventsFlow.cancelled" />
          </p>
        )}
        <p className="flex items-center gap-2 text-xs font-medium text-[#475B50]">
          <Calendar className="size-4 shrink-0 text-[#064E3B]" aria-hidden="true" />
          <span>
            <LocalizedEventDate isoDate={event.event_date} /> · {event.event_time}
          </span>
        </p>
        <p className="flex items-center gap-2 text-xs font-medium text-[#475B50]">
          <MapPin className="size-4 shrink-0 text-[#064E3B]" aria-hidden="true" />
          <span className="truncate">{event.is_online ? <FeedText k="eventsFlow.online" /> : event.location}</span>
        </p>
        <p className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#064E3B]">
          <span>{event.organization_name}</span>
          <OrganizationVerifiedBadge verified={event.organizer_verified} compact />
        </p>
        <p className="line-clamp-2 text-sm leading-relaxed text-[#475B50]">{event.description}</p>
        {event.tags && event.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {event.tags.slice(0, 3).map((tag) => (
              <Link
                key={tag}
                href={`/topics/${tag}`}
                className="inline-flex items-center rounded-md border border-[#DFE7E0] bg-[#F9FAF8] px-2 py-0.5 text-xs font-medium text-[#475B50] hover:border-[#047857]/40 hover:bg-[#EEF5F0] hover:text-[#064E3B]"
              >
                #{tag}
              </Link>
            ))}
          </div>
        )}
        <div className="mt-auto flex flex-wrap justify-between gap-2 border-t border-[#EDF2EE] pt-3 text-sm">
          <span className="font-bold text-[#0F1F18]">
            {event.fee === 0 ? <FeedText k="eventsFlow.free" /> : `Rp ${event.fee.toLocaleString('id-ID')}`}
          </span>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-[#475B50]">
            <Users className="size-4" aria-hidden="true" />
            {event.registered_count.toLocaleString('id-ID')} / {event.max_participants.toLocaleString('id-ID')}
          </span>
        </div>
        <Link
          href={`/events/${event.id}`}
          prefetch={false}
          className="btn-tactile inline-flex min-h-11 items-center justify-center rounded-full border border-[#CFE0D4] bg-white px-4 py-2 text-sm font-semibold text-[#064E3B] hover:bg-[#EEF5F0]"
        >
          <FeedText k="eventsFlow.viewDetails" />
        </Link>
      </div>
    </article>
  );
}

export function nextEventsHref(filters: EventFilters, cursor: string) {
  const params = new URLSearchParams({
    q: filters.q,
    category: filters.category,
    format: filters.format,
    fee: filters.fee,
    period: filters.period,
    cursor,
  });
  return `/events?${params.toString()}`;
}
