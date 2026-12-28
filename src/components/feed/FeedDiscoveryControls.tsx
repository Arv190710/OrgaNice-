'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowUpDown, MapPin, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { INTEREST_CATALOG, type DiscoverySort, type DiscoveryTab, type TagSummary } from '@/lib/discovery';
import { normalizeTag } from '@/lib/tags';
import { useI18n } from '@/lib/i18n';

export interface FeedDiscoveryControlsProps {
  initialTab: DiscoveryTab;
  initialSort: DiscoverySort;
  initialQuery: string;
  initialLocation: string;
  initialTags: string[];
  savedView: string;
  topicTag: string;
  availableTags: TagSummary[];
}

export function FeedDiscoveryControls({
  initialTab,
  initialSort,
  initialQuery,
  initialLocation,
  initialTags,
  savedView,
  topicTag,
  availableTags,
}: FeedDiscoveryControlsProps) {
  const { t } = useI18n();
  const router = useRouter();
  const [location, setLocation] = useState(initialLocation);
  const [sort, setSort] = useState<DiscoverySort>(initialSort);
  const [selectedTags, setSelectedTags] = useState<string[]>(initialTags);
  const [showFilters, setShowFilters] = useState(false);

  function pushUrl(next: {
    tab?: DiscoveryTab;
    eq?: string;
    loc?: string;
    sort?: DiscoverySort;
    tags?: string[];
  }) {
    const params = new URLSearchParams();
    const tabVal = next.tab ?? initialTab;
    const eqVal = (next.eq ?? initialQuery).trim();
    const locVal = (next.loc ?? location).trim();
    const sortVal = next.sort ?? sort;
    const tagList = next.tags ?? selectedTags;

    if (tabVal === 'FOLLOWING') params.set('view', 'FOLLOWING');
    else if (tabVal === 'SAVED') params.set('view', 'SAVED');
    else params.set('view', savedView === 'FOLLOWING' && tabVal === 'FOR_YOU' ? 'FOR_YOU' : savedView || 'FOR_YOU');

    if (tabVal !== 'FOR_YOU' && tabVal !== 'FOLLOWING' && tabVal !== 'SAVED') {
      params.set('tab', tabVal);
    } else if (tabVal === 'FOLLOWING') {
      params.set('tab', 'FOLLOWING');
    } else if (tabVal === 'SAVED') {
      params.set('tab', 'SAVED');
    }

    if (topicTag) params.set('tag', topicTag);
    if (eqVal) params.set('eq', eqVal);
    if (locVal) params.set('loc', locVal);
    if (sortVal && sortVal !== 'RELEVANCE') params.set('sort', sortVal);
    if (tagList.length > 0) params.set('tags', tagList.join(','));

    router.push(`/feed?${params.toString()}`);
  }

  function toggleTag(slug: string) {
    const exists = selectedTags.includes(slug);
    const nextTags = exists ? selectedTags.filter((s) => s !== slug) : [...selectedTags, slug].slice(0, 6);
    setSelectedTags(nextTags);
    pushUrl({ tags: nextTags });
  }

  const tagChips =
    availableTags.length > 0
      ? availableTags.slice(0, 10).map((t) => ({ slug: t.slug, name: t.name }))
      : INTEREST_CATALOG.slice(0, 8).map((c) => ({ slug: c.slug, name: c.label }));

  const hasActiveFilters = Boolean(
    initialQuery.trim() || selectedTags.length > 0 || sort !== 'RELEVANCE' || initialTab !== 'FOR_YOU'
  );

  return (
    <div className="space-y-3 rounded-2xl border border-[#DFE7E0] bg-white p-3.5 shadow-[var(--shadow-card)] sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t('feed.discovery.modesAria')}>
          {(
            [
              ['FOR_YOU', t('feed.discovery.forYou')],
              ['TRENDING', t('feed.discovery.trending')],
              ['FOLLOWING', t('feed.discovery.following')],
              ['LATEST', t('feed.discovery.latest')],
            ] as const
          ).map(([tabKey, label]) => {
            const active = initialTab === tabKey;
            return (
              <button
                key={tabKey}
                type="button"
                onClick={() => pushUrl({ tab: tabKey })}
                aria-pressed={active}
                className={`inline-flex min-h-9 cursor-pointer items-center rounded-lg border px-3 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-[#064E3B] bg-[#064E3B] text-white'
                    : 'border-[#DFE7E0] bg-[#F9FAF8] text-[#0F1F18] hover:border-[#047857] hover:bg-[#EEF5F0]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setSelectedTags([]);
                setSort('RELEVANCE');
                pushUrl({ tab: 'FOR_YOU', eq: '', tags: [], sort: 'RELEVANCE' });
              }}
              className="inline-flex min-h-9 cursor-pointer items-center gap-1 text-xs font-semibold text-[#064E3B] hover:underline"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              <span>{t('feed.discovery.reset')}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowFilters((prev) => !prev)}
            aria-expanded={showFilters}
            className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#DFE7E0] bg-white px-3 text-xs font-semibold text-[#0F1F18] hover:border-[#047857] hover:bg-[#F9FAF8]"
          >
            <SlidersHorizontal className="size-3.5 text-[#047857]" aria-hidden="true" />
            <span>{t('feed.discovery.filters')}</span>
          </button>
        </div>
      </div>

      {showFilters && (
        <div className="space-y-3 border-t border-[#DFE7E0] pt-3">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="flex min-h-10 items-center gap-2 rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] px-3">
              <MapPin className="size-3.5 shrink-0 text-[#047857]" aria-hidden="true" />
              <label htmlFor="discovery-location" className="sr-only">
                {t('feed.discovery.preferredArea')}
              </label>
              <input
                id="discovery-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                onBlur={() => {
                  if (location.trim() !== initialLocation.trim()) {
                    pushUrl({ loc: location });
                  }
                }}
                placeholder={t('feed.discovery.areaPlaceholder')}
                maxLength={80}
                className="w-full min-w-0 bg-transparent text-xs text-[#0F1F18] placeholder:text-[#475B50] focus:outline-none"
              />
            </div>

            <div className="flex min-h-10 items-center gap-2 rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] px-3">
              <ArrowUpDown className="size-3.5 shrink-0 text-[#047857]" aria-hidden="true" />
              <label htmlFor="discovery-sort" className="whitespace-nowrap text-xs font-medium text-[#475B50]">
                {t('feed.discovery.sortBy')}
              </label>
              <select
                id="discovery-sort"
                value={sort}
                onChange={(e) => {
                  const nextSort = e.target.value as DiscoverySort;
                  setSort(nextSort);
                  pushUrl({ sort: nextSort });
                }}
                className="w-full min-w-0 bg-transparent text-xs font-semibold text-[#0F1F18] focus:outline-none"
              >
                <option value="RELEVANCE">{t('feed.discovery.sortRelevance')}</option>
                <option value="TRENDING">{t('feed.discovery.sortTrending')}</option>
                <option value="UPCOMING">{t('feed.discovery.sortUpcoming')}</option>
                <option value="NEWEST">{t('feed.discovery.sortNewest')}</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-[#475B50]">
              {t('feed.discovery.multiTagFilter')} {selectedTags.length > 0 ? `(${selectedTags.length} ${t('feed.discovery.selectedSuffix')})` : ''}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {tagChips.map((chip) => {
                const slug = normalizeTag(chip.slug);
                const active = selectedTags.includes(slug);
                return (
                  <button
                    key={slug}
                    type="button"
                    onClick={() => toggleTag(slug)}
                    aria-pressed={active}
                    className={`inline-flex min-h-8 cursor-pointer items-center rounded-md border px-2.5 text-xs font-medium transition-colors ${
                      active
                        ? 'border-[#064E3B] bg-[#064E3B] text-white'
                        : 'border-[#DFE7E0] bg-white text-[#0F1F18] hover:border-[#047857] hover:bg-[#EEF5F0] hover:text-[#064E3B]'
                    }`}
                  >
                    <span className="whitespace-nowrap">#{chip.name.replace(/^#+/, '')}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
