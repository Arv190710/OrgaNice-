'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Compass, MapPin, Search } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { eventCategories } from '@/lib/event-categories';
import { normalizeTag } from '@/lib/tags';

export function LandingDiscoveryBar() {
  const { t } = useI18n();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [location, setLocation] = useState('');
  const [category, setCategory] = useState('ALL');

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = query.trim();
    const loc = location.trim();

    // Direct hashtag jump into the unified tag discovery hub when no category/location narrow is set
    if (trimmed.startsWith('#') && category === 'ALL' && !loc) {
      const slug = normalizeTag(trimmed);
      if (slug) {
        router.push(`/topics/${encodeURIComponent(slug)}`);
        return;
      }
    }

    const combinedQuery = [trimmed.replace(/^#+/, ''), loc && loc.toLowerCase() !== 'online' ? loc : '']
      .filter(Boolean)
      .join(' ')
      .trim();

    const params = new URLSearchParams();
    if (combinedQuery) params.set('q', combinedQuery);
    if (category !== 'ALL') params.set('category', category);
    if (loc.toLowerCase() === 'online') params.set('format', 'ONLINE');
    params.set('period', 'UPCOMING');

    router.push(`/events?${params.toString()}`);
  }

  return (
    <form
      onSubmit={handleSubmit}
      action="/events"
      method="GET"
      role="search"
      aria-label={t('systemPages.landingSearchAria')}
      className="rounded-2xl border border-[#DFE7E0] bg-white p-2 shadow-[var(--shadow-card)]"
    >
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-12 sm:items-center">
        <div className="flex min-h-11 items-center gap-2 rounded-xl border border-transparent px-3 focus-within:border-[#047857] focus-within:bg-[#F9FAF8] sm:col-span-4">
          <Search className="size-4 shrink-0 text-[#047857]" aria-hidden="true" />
          <label htmlFor="hero-search-query" className="sr-only">
            {t('systemPages.landingSearchAria')}
          </label>
          <input
            id="hero-search-query"
            type="search"
            name="q"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('systemPages.landingQueryPlaceholder')}
            maxLength={100}
            className="w-full min-w-0 bg-transparent text-sm text-[#0F1F18] placeholder:text-[#475B50] focus:outline-none"
          />
        </div>

        <div className="flex min-h-11 items-center gap-2 rounded-xl border-t border-[#DFE7E0] px-3 pt-2 sm:col-span-3 sm:border-l sm:border-t-0 sm:pt-0 focus-within:bg-[#F9FAF8]">
          <MapPin className="size-4 shrink-0 text-[#047857]" aria-hidden="true" />
          <label htmlFor="hero-search-location" className="sr-only">
            {t('events.location')}
          </label>
          <input
            id="hero-search-location"
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder={t('systemPages.landingLocPlaceholder')}
            maxLength={60}
            className="w-full min-w-0 bg-transparent text-sm text-[#0F1F18] placeholder:text-[#475B50] focus:outline-none"
          />
        </div>

        <div className="flex min-h-11 items-center gap-1.5 rounded-xl border-t border-[#DFE7E0] px-2 pt-2 sm:col-span-3 sm:border-l sm:border-t-0 sm:pt-0">
          <Compass className="size-4 shrink-0 text-[#047857]" aria-hidden="true" />
          <label htmlFor="hero-search-category" className="sr-only">
            {t('events.category')}
          </label>
          <select
            id="hero-search-category"
            name="category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full min-w-0 bg-transparent text-xs font-medium text-[#0F1F18] focus:outline-none"
          >
            <option value="ALL">{t('systemPages.landingAllTopics')}</option>
            {eventCategories.map((cat) => (
              <option key={cat} value={cat}>
                {t(`labels.eventCategory.${cat}`)}
              </option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          className="btn-tactile inline-flex min-h-11 w-full cursor-pointer items-center justify-center rounded-xl bg-[#064E3B] px-4 text-sm font-semibold text-white hover:bg-[#043927] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#064E3B] sm:col-span-2"
        >
          {t('systemPages.landingDiscoverBtn')}
        </button>
      </div>
    </form>
  );
}
