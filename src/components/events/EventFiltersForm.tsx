'use client';

import Link from 'next/link';
import { useI18n } from '@/lib/i18n';
import { eventCategories, type EventFilters } from '@/lib/events';

export function EventFiltersForm({ filters }: { filters: EventFilters }) {
  const { t } = useI18n();
  const control =
    'min-h-11 w-full rounded-xl border border-[#DFE7E0] bg-[#FAFBF8] px-3 py-2 text-sm text-[#0F1F18] focus:border-[#064E3B] focus:bg-white';
  return (
    <form action="/events" aria-label={t('events.filterEvents')} className="editorial-surface rounded-2xl p-5 space-y-4">
      <div>
        <label htmlFor="event-search" className="block text-sm font-semibold text-[#0F1F18] mb-1">
          {t('events.searchEvents')}
        </label>
        <input
          id="event-search"
          name="q"
          type="search"
          maxLength={100}
          defaultValue={filters.q}
          placeholder={t('events.searchPlaceholder')}
          className={control}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <label className="text-sm font-medium text-[#0F1F18]">
          {t('events.category')}
          <select name="category" defaultValue={filters.category} className={`${control} mt-1`}>
            <option value="ALL">{t('events.allCategories')}</option>
            {eventCategories.map((category) => (
              <option key={category} value={category}>
                {t(`labels.eventCategory.${category}`)}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium text-[#0F1F18]">
          {t('events.location')}
          <select name="format" defaultValue={filters.format} className={`${control} mt-1`}>
            <option value="ALL">{t('events.allLocations')}</option>
            <option value="ONLINE">{t('eventsFlow.online')}</option>
            <option value="OFFLINE">{t('eventsFlow.inPerson')}</option>
          </select>
        </label>
        <label className="text-sm font-medium text-[#0F1F18]">
          {t('events.fee')}
          <select name="fee" defaultValue={filters.fee} className={`${control} mt-1`}>
            <option value="ALL">{t('events.allFees')}</option>
            <option value="FREE">{t('eventsFlow.free')}</option>
            <option value="PAID">{t('eventsFlow.paid')}</option>
          </select>
        </label>
        <label className="text-sm font-medium text-[#0F1F18]">
          {t('eventsFlow.datesLabel')}
          <select name="period" defaultValue={filters.period} className={`${control} mt-1`}>
            <option value="UPCOMING">{t('events.upcoming')}</option>
            <option value="PAST">{t('eventsFlow.pastEvents')}</option>
            <option value="ALL">{t('eventsFlow.allDates')}</option>
          </select>
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <button
          type="submit"
          className="btn-tactile min-h-11 rounded-full bg-[#064E3B] px-5 py-2 text-sm font-semibold text-white hover:bg-[#043927]"
        >
          {t('events.applyFilters')}
        </button>
        <Link href="/events" className="inline-flex min-h-11 items-center text-sm font-semibold text-[#475B50] underline hover:text-[#064E3B]">
          {t('events.clearFilters')}
        </Link>
      </div>
    </form>
  );
}
