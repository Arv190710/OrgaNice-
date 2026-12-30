import type { Metadata } from 'next';
import Link from 'next/link';
import { CalendarPlus, Sparkles, TrendingUp } from 'lucide-react';
import { getPublicSupabaseConfig } from '@/lib/auth/config';
import { getVerifiedIdentity } from '@/lib/auth/identity';
import { eventFiltersSchema, type VisibleEvent } from '@/lib/events';
import { getGeneralUserDiscovery, getPublicHomepageDiscovery } from '@/lib/server/discovery';
import { decodeEventCursor, listVisibleEvents } from '@/lib/server/events';
import { DocumentTitle } from '@/components/layout/DocumentTitle';
import { FeedText } from '@/components/feed/FeedText';
import { InformationFirstEventCard } from '@/components/events/InformationFirstEventCard';
import { EventFiltersForm, LiveEventCard, nextEventsHref } from '@/components/events/LiveEvents';
import { EventsViewToggle } from '@/components/events/EventsViewToggle';
import { EventFiltersForm } from '@/components/events/EventFiltersForm';
import { LiveEventCard, nextEventsHref } from '@/components/events/LiveEvents';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Events',
  description: 'Discover public events, partner calls, and organizing committee opportunities across communities.',
};

function getJakartaGreeting(): string {
  const hourStr = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    hour12: false,
    timeZone: 'Asia/Jakarta',
  }).format(new Date());
  const hour = Number(hourStr);
  if (!Number.isNaN(hour) && hour < 12) return 'feed.greeting.morning';
  if (!Number.isNaN(hour) && hour < 17) return 'feed.greeting.afternoon';
  return 'feed.greeting.evening';
}

export default async function EventsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!getPublicSupabaseConfig()) {
    return (
      <div className="mx-auto max-w-xl p-8">
        <h1 className="text-2xl font-semibold">
          <FeedText k="eventsFlow.serviceUnavailableTitle" />
        </h1>
        <p className="mt-3 text-sm text-slate-600">
          <FeedText k="eventsFlow.serviceUnavailableDesc" />
        </p>
      </div>
    );
  }

  const rawSearch = await searchParams;
  const initialView = rawSearch.view === 'calendar' ? 'calendar' : 'list';
  const parsed = eventFiltersSchema.safeParse(rawSearch);
  if (!parsed.success) {
    return (
      <div className="mx-auto max-w-xl space-y-4 p-8">
        <h1 className="text-2xl font-semibold">
          <FeedText k="eventsFlow.invalidFiltersTitle" />
        </h1>
        <p className="text-sm text-slate-600">{parsed.error.issues[0]?.message}</p>
        <Link href="/events" className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline">
          <FeedText k="events.clearFilters" />
        </Link>
      </div>
    );
  }

  try {
    decodeEventCursor(parsed.data.cursor);
  } catch {
    return (
      <div className="mx-auto max-w-xl space-y-4 p-8">
        <h1 className="text-2xl font-semibold">
          <FeedText k="eventsFlow.invalidPageTitle" />
        </h1>
        <p className="text-sm text-slate-600">
          <FeedText k="eventsFlow.invalidPageDesc" />
        </p>
        <Link href="/events" className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline">
          <FeedText k="events.clearFilters" />
        </Link>
      </div>
    );
  }

  const filters = parsed.data;
  const isDefaultBrowse =
    !filters.q &&
    filters.category === 'ALL' &&
    filters.format === 'ALL' &&
    filters.fee === 'ALL' &&
    filters.period === 'UPCOMING' &&
    !filters.cursor;

  const identity = await getVerifiedIdentity();
  const { events, nextCursor } = await listVisibleEvents(filters);
  const [calendarPoolResult, userDiscovery, publicDiscovery] =
    events.length > 0 || filters.period !== 'ALL'
      ? await Promise.all([
          filters.period === 'ALL'
            ? Promise.resolve({ events, nextCursor })
            : listVisibleEvents({ ...filters, period: 'ALL', cursor: undefined }).catch(() => ({
                events: [] as VisibleEvent[],
                nextCursor: null,
              })),
          isDefaultBrowse && events.length > 0 && identity
            ? getGeneralUserDiscovery(identity.client, identity.userId).catch(() => null)
            : Promise.resolve(null),
          isDefaultBrowse && events.length > 0 && !identity
            ? getPublicHomepageDiscovery().catch(() => null)
            : Promise.resolve(null),
        ])
      : [{ events: [] as VisibleEvent[], nextCursor: null }, null, null];
  const calendarEvents = calendarPoolResult.events.length > 0 ? calendarPoolResult.events : events;

  const greeting = getJakartaGreeting();
  const trendingItems = (
    userDiscovery
      ? userDiscovery.recommendations.trendingForYou
      : (publicDiscovery?.trendingEvents || []).map((event) => ({
          event,
          reason: null as string | null,
          isOutsideInterests: false,
        }))
  ).slice(0, 4);

  const trendingIds = new Set(trendingItems.map((item) => item.event.id));
  const remainingEvents = isDefaultBrowse
    ? events.filter((event) => !trendingIds.has(event.id))
    : events;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <DocumentTitle k="nav.events" />
      {/* Greeting Header directly above Trending Dashboard */}
      <header className="rounded-2xl border border-[#DFE7E0] bg-white p-5 shadow-[var(--shadow-card)] sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight text-[#0F1F18] sm:text-3xl">
              {identity ? <><FeedText k={greeting} />, {identity.profile.full_name}</> : <FeedText k="events.title" />}
            </h1>
            <p className="text-sm text-[#475B50]">
              {identity
                ? <FeedText k="events.subtitle" />
                : <FeedText k="eventsFlow.discoverySubtitleGuest" />}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {identity && (
              <Link
                href="/settings#profile-topics-heading"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] px-4 text-xs font-semibold text-[#064E3B] hover:border-[#047857] hover:bg-[#EEF5F0]"
              >
                <Sparkles className="size-3.5" aria-hidden="true" />
                <span><FeedText k="feed.greeting.customizeInterests" /></span>
              </Link>
            )}
            <Link
              href="/events/new"
              className="btn-tactile inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[#064E3B] px-5 text-sm font-semibold text-white hover:bg-[#043927]"
            >
              <CalendarPlus className="size-4" aria-hidden="true" />
              <span><FeedText k="events.createEvent" /></span>
            </Link>
          </div>
        </div>
      </header>

      {/* Trending Events Dashboard directly under Greeting */}
      {isDefaultBrowse && trendingItems.length > 0 && (
        <section aria-labelledby="events-trending-heading" className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 id="events-trending-heading" className="inline-flex items-center gap-2 text-lg font-bold text-[#0F1F18]">
                <TrendingUp className="size-4 text-[#047857]" aria-hidden="true" />
                <FeedText k="events.trendingEvents" />
              </h2>
              <p className="text-xs text-[#475B50]">
                {userDiscovery?.recommendations.hasSavedInterests
                  ? <FeedText k="eventsFlow.personalizedTrendingNote" />
                  : <FeedText k="events.trendingSubtitle" />}
              </p>
            </div>
            <Link href="/topics" className="text-xs font-semibold text-[#064E3B] hover:underline">
              <FeedText k="events.browseByTopic" />
            </Link>
          </div>
          <div className="space-y-3">
            {trendingItems.map((item) => (
              <InformationFirstEventCard
                key={`trending-${item.event.id}`}
                event={item.event}
                isAuthenticated={Boolean(identity)}
                reason={item.reason}
                isTrending
                isOutsideInterests={item.isOutsideInterests}
              />
            ))}
          </div>
        </section>
      )}

      <EventFiltersForm key={JSON.stringify(filters)} filters={filters} />

      <EventsViewToggle
        initialView={initialView}
        calendarEvents={calendarEvents}
        listContent={
          <>
            {remainingEvents.length > 0 ? (
              <div className="space-y-3">
                {isDefaultBrowse && trendingItems.length > 0 && (
                  <h2 className="text-lg font-bold text-[#0F1F18]">More Upcoming Events</h2>
                )}
                <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                  {remainingEvents.map((event) => (
                    <LiveEventCard key={event.id} event={event} />
                  ))}
                </div>
              </div>
            ) : trendingItems.length === 0 ? (
              <div className="space-y-3 rounded-2xl border border-[#DFE7E0] bg-white p-8 text-center">
                <h2 className="text-lg font-semibold text-[#0F1F18]">No events found</h2>
                <p className="text-sm text-[#475B50]">
                  Try another topic, view past events, or publish an event for your organization.
                </p>
                <Link href="/events?period=ALL" className="inline-flex min-h-11 items-center font-semibold text-[#064E3B] underline">
                  Browse all dates
                </Link>
              </div>
            ) : null}

            {nextCursor && (
              <div className="flex justify-center">
                <Link
                  href={nextEventsHref(filters, nextCursor)}
                  className="inline-flex min-h-11 items-center rounded-full border border-[#DFE7E0] bg-white px-5 py-2 text-sm font-semibold text-[#064E3B]"
                >
                  Next events
                </Link>
              </div>
            )}
          </>
        }
      />
      {remainingEvents.length > 0 ? (
        <div className="space-y-3">
          {isDefaultBrowse && trendingItems.length > 0 && (
            <h2 className="text-lg font-bold text-[#0F1F18]"><FeedText k="events.moreUpcomingEvents" /></h2>
          )}
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {remainingEvents.map((event) => (
              <LiveEventCard key={event.id} event={event} />
            ))}
          </div>
        </div>
      ) : trendingItems.length === 0 ? (
        <div className="space-y-3 rounded-2xl border border-[#DFE7E0] bg-white p-8 text-center">
          <h2 className="text-lg font-semibold text-[#0F1F18]">
            <FeedText k="eventsFlow.noEventsTitle" />
          </h2>
          <p className="text-sm text-[#475B50]">
            <FeedText k="eventsFlow.noEventsDesc" />
          </p>
          <Link href="/events?period=ALL" className="inline-flex min-h-11 items-center font-semibold text-[#064E3B] underline">
            <FeedText k="eventsFlow.browseAllDates" />
          </Link>
        </div>
      ) : null}

      {nextCursor && (
        <div className="flex justify-center">
          <Link
            href={nextEventsHref(filters, nextCursor)}
            className="inline-flex min-h-11 items-center rounded-full border border-[#DFE7E0] bg-white px-5 py-2 text-sm font-semibold text-[#064E3B]"
          >
            <FeedText k="eventsFlow.nextEvents" />
          </Link>
        </div>
      )}
    </div>
  );
}
