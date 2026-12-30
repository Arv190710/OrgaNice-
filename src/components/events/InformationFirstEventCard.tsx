'use client';

import Link from 'next/link';
import { Calendar, Globe, MapPin, TrendingUp, Users } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import type { VisibleEvent } from '@/lib/events';
import { cn } from '@/lib/utils';
import { EventSaveButton } from './EventSaveButton';
import { EventAvailabilityText } from './EventAvailabilityText';
import { OrganizationVerifiedBadge } from '../ui/IdentityBadges';
import { LocalizedRecommendationReason } from '../ui/LocalizedLabels';
import { MediaImage } from '../ui/MediaImage';
import { TagChip } from '../ui/TagChip';
import { FeedText } from '../feed/FeedText';
import { LocalizedEventDate } from './LocalizedEventDate';

export interface InformationFirstEventCardProps {
  event: VisibleEvent;
  isAuthenticated?: boolean;
  reason?: string | null;
  isTrending?: boolean;
  isOutsideInterests?: boolean;
  showManageLink?: boolean;
  compact?: boolean;
  className?: string;
}

function formatRegistrationStatus(event: VisibleEvent): { labelKey: string; label?: string; tone: 'emerald' | 'amber' | 'rose' | 'neutral' } | null {
  if (event.cancelled_at) {
    return { labelKey: 'eventsFlow.cancelled', tone: 'rose' };
  }
  if (event.viewer_status && !['WITHDRAWN', 'CANCELLED'].includes(event.viewer_status)) {
    const labelKey =
      event.viewer_status === 'COMPLETED'
        ? 'eventsFlow.statusCompleted'
        : event.viewer_status === 'UPCOMING'
          ? 'eventsFlow.statusUpcoming'
          : `labels.participationStatus.${event.viewer_status}`;
    return { labelKey, label: event.viewer_status, tone: 'emerald' };
  }
  const deadlineMs = Date.parse(event.registration_deadline);
  if (!Number.isNaN(deadlineMs) && deadlineMs < Date.now()) {
    return { labelKey: 'feed.eventStatus.registrationClosed', tone: 'amber' };
  }
  return null;
}

export function InformationFirstEventCard({
  event,
  isAuthenticated = false,
  reason,
  isTrending = false,
  isOutsideInterests = false,
  showManageLink = false,
  compact = false,
  className,
}: InformationFirstEventCardProps) {
  const { t } = useI18n();
  const catKey = `labels.eventCategory.${event.category}`;
  const catTranslated = t(catKey);
  const categoryLabel = catTranslated === catKey ? event.category : catTranslated;
  const registrationState = formatRegistrationStatus(event);
  const feeLabel = event.fee > 0 ? `Rp ${event.fee.toLocaleString('id-ID')}` : t('feed.eventStatus.free');
  const remainingSpots = Math.max(0, Number(event.max_participants || 0) - Number(event.registered_count || 0));
  const hasCapacityData = Number(event.max_participants) > 0;
  const displayTags =
    event.tagDetails && event.tagDetails.length > 0
      ? event.tagDetails
      : (event.tags || []).map((slug) => ({
          slug,
          name: slug
            .split('-')
            .filter(Boolean)
            .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
            .join(' '),
        }));

  return (
    <article
      className={cn(
        'group rounded-2xl border border-[#DFE7E0] bg-white p-3.5 shadow-[var(--shadow-card)] transition-colors duration-150 hover:border-[#047857]/45 sm:p-4',
        className
      )}
    >
      <div className="flex flex-col gap-3.5 sm:flex-row sm:items-stretch sm:gap-4">
        {/* Compact controlled visual column supporting quick scan without dominating facts */}
        <Link
          href={`/events/${event.id}`}
          aria-label={t('eventsFlow.viewItemAria', { title: event.title })}
          className={cn(
            'relative block shrink-0 overflow-hidden rounded-xl border border-[#DFE7E0]/80 bg-[#EEF5F0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#064E3B]',
            compact ? 'h-32 w-full sm:h-auto sm:w-40' : 'aspect-[16/9] max-h-44 w-full sm:aspect-[4/3] sm:max-h-none sm:w-44 md:w-52'
          )}
        >
          <MediaImage
            src={event.poster_url || '/images/ui/event-thumb-community.jpg'}
            fallbackSrc="/images/ui/event-thumb-community.jpg"
            alt={event.title}
            className="h-full w-full object-cover"
          />
        </Link>

        {/* Primary structured information block */}
        <div className="flex min-w-0 w-full flex-1 flex-col justify-between gap-2.5">
          <div className="space-y-2">
            {/* Eyebrow status & discovery signal */}
            <div className="flex flex-wrap items-center gap-1.5">
              {isTrending && (
                <span className="inline-flex items-center gap-1 rounded-md border border-[#047857]/25 bg-[#EEF5F0] px-2 py-0.5 text-[11px] font-semibold text-[#064E3B]">
                  <TrendingUp className="size-3 shrink-0 text-[#047857]" aria-hidden="true" />
                  <FeedText k="events.trending" />
                </span>
              )}
              <span className="inline-flex items-center rounded-md border border-[#DFE7E0] bg-[#F9FAF8] px-2 py-0.5 text-[11px] font-semibold text-[#475B50]">
                {categoryLabel}
              </span>
              <span className="inline-flex items-center rounded-md border border-[#DFE7E0] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#0F1F18]">
                {event.fee > 0 ? feeLabel : <FeedText k="feed.eventStatus.free" />}
              </span>
              {registrationState && (
                <span
                  className={cn(
                    'inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold',
                    registrationState.tone === 'emerald' && 'border-[#047857]/30 bg-[#EEF5F0] text-[#064E3B]',
                    registrationState.tone === 'amber' && 'border-amber-300 bg-amber-50 text-amber-900',
                    registrationState.tone === 'rose' && 'border-[#BE123C]/30 bg-rose-50 text-[#BE123C]'
                  )}
                >
                  {t(registrationState.labelKey)}
                </span>
              )}
              {reason && (
                <span
                  className={cn(
                    'inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium',
                    isOutsideInterests
                      ? 'border border-amber-200 bg-amber-50/80 text-amber-900'
                      : 'border border-[#047857]/20 bg-[#EEF5F0]/70 text-[#047857]'
                  )}
                >
                  <LocalizedRecommendationReason reason={reason} />
                </span>
              )}
            </div>

            {/* Event Title + Organization Identity */}
            <div>
              <h3 className="text-base font-bold leading-snug tracking-tight text-[#0F1F18] sm:text-[17px]">
                <Link
                  href={`/events/${event.id}`}
                  className="hover:text-[#064E3B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#064E3B]"
                >
                  {event.title}
                </Link>
              </h3>
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[#475B50]">
                <FeedText k="events.organizedBy" />
                <Link
                  href={`/org/${event.organization_slug}`}
                  className="font-semibold text-[#0F1F18] underline-offset-2 hover:text-[#064E3B] hover:underline focus-visible:outline-2 focus-visible:outline-[#064E3B]"
                >
                  {event.organization_name}
                </Link>
                <OrganizationVerifiedBadge verified={event.organizer_verified} />
              </div>
            </div>

            {/* Key Discovery Metadata: Date, Time, Location, Availability */}
            <dl className="grid grid-cols-1 gap-x-4 gap-y-1 text-xs text-[#0F1F18] sm:grid-cols-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Calendar className="size-3.5 shrink-0 text-[#047857]" aria-hidden="true" />
                <dt className="sr-only">{t('eventsFlow.dateTimeLabel')}</dt>
                <dd className="truncate font-medium">
                  <LocalizedEventDate isoDate={event.event_date} /> · {event.event_time} WIB
                </dd>
              </div>
              <div className="flex items-center gap-1.5 min-w-0">
                {event.is_online ? (
                  <Globe className="size-3.5 shrink-0 text-[#047857]" aria-hidden="true" />
                ) : (
                  <MapPin className="size-3.5 shrink-0 text-[#047857]" aria-hidden="true" />
                )}
                <dt className="sr-only">{t('eventsFlow.locationLabel')}</dt>
                <dd className="truncate text-[#475B50]">
                  {event.is_online ? `${t('eventsFlow.online')} · ${event.location}` : event.location}
                </dd>
              </div>
              {hasCapacityData && (
                <div className="flex items-center gap-1.5 sm:col-span-2">
                  <Users className="size-3.5 shrink-0 text-[#047857]" aria-hidden="true" />
                  <dt className="sr-only">{t('eventsFlow.availabilityLabel')}</dt>
                  <dd className="text-[#475B50]">
                    {remainingSpots > 0
                      ? <EventAvailabilityText remaining={remainingSpots} max={event.max_participants} registered={event.registered_count} />
                      : t('eventsFlow.fullCapacityLabel', {
                          registered: event.registered_count,
                          max: event.max_participants,
                        })}
                  </dd>
                </div>
              )}
            </dl>

            {/* Concise Description */}
            {event.description && (
              <p className="line-clamp-2 text-sm leading-relaxed text-[#475B50]">
                {event.description}
              </p>
            )}
          </div>

          {/* Clickable Tag Row + Actions */}
          <div className="flex min-w-0 flex-col gap-2.5 border-t border-[#DFE7E0]/70 pt-2.5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              {displayTags.length > 0 ? (
                displayTags.slice(0, 4).map((t) => (
                  <TagChip
                    key={t.slug}
                    tag={t.name}
                    slug={t.slug}
                    size="xs"
                    variant="subtle"
                  />
                ))
              ) : (
                <TagChip
                  tag={categoryLabel}
                  size="xs"
                  variant="subtle"
                />
              )}
            </div>

            <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2 self-start lg:self-auto">
              {showManageLink && event.can_manage && (
                <Link
                  href={`/events/${event.id}/manage`}
                  className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[#DFE7E0] bg-white px-3 text-xs font-semibold text-[#0F1F18] hover:border-[#047857] hover:bg-[#F6F8F5] sm:min-h-9"
                >
                  {t('eventsFlow.manageEvent')}
                </Link>
              )}
              {event.journal_id && (
                <Link
                  href={`/journals/${event.journal_id}`}
                  className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[#DFE7E0] bg-white px-3 text-xs font-semibold text-[#064E3B] hover:border-[#047857] hover:bg-[#EEF5F0] sm:min-h-9"
                >
                  {t('eventsFlow.retrospective')}
                </Link>
              )}
              <EventSaveButton
                eventId={event.id}
                initialSaved={Boolean(event.bookmarked)}
                isAuthenticated={isAuthenticated}
                size="sm"
              />
              <Link
                href={`/events/${event.id}`}
                className="btn-tactile inline-flex min-h-11 items-center justify-center rounded-lg bg-[#064E3B] px-3.5 text-xs font-semibold text-white transition-colors duration-150 hover:bg-[#043927] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#064E3B] sm:min-h-9"
              >
                <FeedText k="events.viewEvent" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
