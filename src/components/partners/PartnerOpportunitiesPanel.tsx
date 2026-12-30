'use client';

import Link from 'next/link';
import { Calendar, Handshake, MapPin, ShieldCheck, Users } from 'lucide-react';
import { eventCategories, type EventCategory } from '@/lib/event-categories';
import type { PartnerHubFilters, PartnerOpportunity } from '@/lib/partners';
import { useI18n } from '@/lib/i18n';
import { LocalizedDateTime, LocalizedEventCategory, LocalizedPartnerRole } from '@/components/ui/LocalizedLabels';
import { MediaImage } from '@/components/ui/MediaImage';

/**
 * Filterable open event opportunities panel for the Promoter hub's "Open Event Calls" mini-page.
 */
export function PartnerOpportunitiesPanel({
  filters,
  opportunities,
}: {
  filters: Pick<PartnerHubFilters, 'q' | 'category' | 'openCommittee'>;
  opportunities: PartnerOpportunity[];
}) {
  const { locale, t } = useI18n();

  return (
    <section aria-labelledby="partner-opportunities-heading" className="space-y-5">
      <div>
        <h2 id="partner-opportunities-heading" className="text-xl font-bold text-[#0C1712]">
          {t('partnersFlow.opportunitiesHeading')}
        </h2>
        <p className="mt-1 text-sm text-[#4B5E54]">
          {t('partnersFlow.opportunitiesDesc')}
        </p>
      </div>

      <form
        key={`${locale}:${JSON.stringify(filters)}`}
        action="/partners"
        aria-label={t('partnersFlow.opportunitiesHeading')}
        className="rounded-2xl border border-[rgba(4,57,39,0.12)] bg-white p-5 space-y-4"
      >
        <input type="hidden" name="section" value="events" />

        <div className="grid gap-4 md:grid-cols-2">
          <label className="block text-sm font-semibold text-[#0C1712]">
            {t('partnersFlow.searchEventsOrgs')}
            <input
              type="search"
              name="q"
              defaultValue={filters.q}
              maxLength={100}
              placeholder={t('partnersFlow.searchPlaceholder')}
              className="mt-1 min-h-11 w-full rounded-xl border border-[#DFE7E0] bg-[#FAFBF8] px-3 py-2 text-sm text-[#0F1F18] focus:border-[#064E3B] focus:bg-white"
            />
          </label>
          <label className="block text-sm font-semibold text-[#0C1712]">
            {t('events.category')}
            <select
              name="category"
              defaultValue={filters.category}
              className="mt-1 min-h-11 w-full rounded-xl border border-[#DFE7E0] bg-[#FAFBF8] px-3 py-2 text-sm text-[#0F1F18] focus:border-[#064E3B] focus:bg-white"
            >
              <option value="ALL">{t('events.allCategories')}</option>
              {eventCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {t(`labels.eventCategory.${cat}`)}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="inline-flex min-h-11 items-center gap-3 text-sm font-medium text-[#0C1712]">
          <input
            type="checkbox"
            name="openCommittee"
            value="OPEN"
            defaultChecked={filters.openCommittee === 'OPEN'}
            className="size-5 accent-[#043927]"
          />
          <span>{t('partnersFlow.committeeOnlyLabel')}</span>
        </label>

        <div className="flex flex-wrap items-center gap-4">
          <button
            type="submit"
            className="btn-tactile min-h-11 rounded-xl bg-[#043927] px-5 py-2 text-sm font-semibold text-white hover:bg-[#064E3B]"
          >
            {t('events.applyFilters')}
          </button>
          <Link
            href="/partners?section=events"
            className="inline-flex min-h-11 items-center text-sm font-semibold text-[#043927] underline"
          >
            {t('events.clearFilters')}
          </Link>
        </div>
      </form>

      {opportunities.length > 0 ? (
        <div className="grid gap-5 md:grid-cols-2">
          {opportunities.map((item) => {
            const committeeOpen = (item.registration_roles || []).includes('COMMITTEE_MEMBER');
            return (
              <article
                key={item.event_id}
                className="editorial-card ui-enter flex min-w-0 flex-col justify-between gap-4 overflow-hidden rounded-2xl p-5"
              >
                <div className="space-y-3">
                  <div className="flex items-start gap-3.5">
                    <div className="size-16 shrink-0 overflow-hidden rounded-xl border border-[#DFE7E0] bg-[#EBF0EC]">
                      <MediaImage
                        src="/images/ui/event-thumb-community.jpg"
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <h3 className="text-base font-bold text-[#0F1F18] [overflow-wrap:anywhere]">
                        <Link
                          href={`/events/${item.event_id}`}
                          prefetch={false}
                          className="hover:text-[#064E3B] hover:underline"
                        >
                          {item.event_title}
                        </Link>
                      </h3>
                      <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475B50]">
                        <span>{item.organization_name}</span>
                        {item.organizer_verified && (
                          <ShieldCheck
                            className="size-4 shrink-0 text-[#059669]"
                            aria-label={t('badges.orgVerified')}
                          />
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                    <span className="rounded-full bg-[#EBF0EC] px-3 py-1 text-[#043927]">
                      <LocalizedEventCategory category={item.category as EventCategory} />
                    </span>
                    {committeeOpen && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-emerald-900">
                        <Users className="size-3.5" aria-hidden="true" />
                        <span>{t('partnersFlow.openRolesBadge')}</span>
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 rounded-full border border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] px-3 py-1 text-[#0C1712]">
                      <Handshake className="size-3.5 text-[#059669]" aria-hidden="true" />
                      <span>{t('partnersFlow.confirmedPartnersCount', { count: item.confirmed_partner_count })}</span>
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#4B5E54]">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="size-3.5" aria-hidden="true" />
                      <LocalizedDateTime value={item.event_date} /> · {item.event_time}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="size-3.5" aria-hidden="true" />
                      <span>{item.is_online ? t('eventsFlow.online') : item.location}</span>
                    </span>
                  </div>

                  {item.confirmed_partner_types && item.confirmed_partner_types.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {item.confirmed_partner_types.map((type) => (
                        <span
                          key={type}
                          className="rounded-lg border border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] px-2.5 py-1 text-xs text-[#0C1712]"
                        >
                          <LocalizedPartnerRole role={type} />
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 border-t border-[rgba(4,57,39,0.1)] pt-2">
                  <Link
                    href={`/events/${item.event_id}`}
                    prefetch={false}
                    className="btn-tactile inline-flex min-h-11 items-center rounded-full bg-[#064E3B] px-5 py-2 text-xs font-semibold text-white hover:bg-[#043927]"
                  >
                    {t('partnersFlow.viewEventRoles')}
                  </Link>
                  <Link
                    href={`/org/${item.organization_slug}`}
                    prefetch={false}
                    className="inline-flex min-h-11 items-center rounded-full border border-[#CFE0D4] bg-white px-4 py-2 text-xs font-semibold text-[#064E3B] hover:bg-[#EEF5F0]"
                  >
                    {t('partnersFlow.hostOrgBtn')}
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl border border-[rgba(4,57,39,0.12)] bg-white p-8 text-center space-y-3">
          <h3 className="text-lg font-bold text-[#0C1712]">
            {t('partnersFlow.noMatchingOpps')}
          </h3>
          <p className="text-sm text-[#4B5E54]">
            {t('partnersFlow.noMatchingOppsDesc')}
          </p>
          <Link
            href="/partners?section=events"
            className="inline-flex min-h-11 items-center font-semibold text-[#043927] underline"
          >
            {t('partnersFlow.showAllUpcoming')}
          </Link>
        </div>
      )}
    </section>
  );
}
