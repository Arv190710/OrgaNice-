'use client';

import { MediaImage } from '@/components/ui/MediaImage';

// ==========================================
// src/app/search/page.tsx
// Global Database-Backed Search & Filtering (Requirement R2)
// ==========================================

import React, { useState, useMemo, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { useOrganiceStore } from '@/lib/store';
import {
  Search,
  Filter,
  Calendar,
  Building2,
  User,
  FileText,
  BookOpen,
  DollarSign,
  ShieldCheck,
  CheckCircle2,
  X,
  SlidersHorizontal,
  Sparkles,
  MapPin,
  Clock,
  ArrowRight,
} from 'lucide-react';
import {
  searchPage,
  SearchCategoryTab,
  SearchFormatFilter,
  SearchFeeFilter,
  SearchDateFilter,
  SearchResultItem,
} from '@/lib/search';
import { normalizeTag, STANDARDIZED_CATEGORIES, CATEGORY_DOMAINS } from '@/lib/tags';
import { TagChip } from '@/components/ui/TagChip';

const CATEGORY_TABS: { label: string; value: SearchCategoryTab; icon: React.ElementType }[] = [
  { label: 'All', value: 'All', icon: Sparkles },
  { label: 'Events', value: 'Events', icon: Calendar },
  { label: 'Organizations', value: 'Organizations', icon: Building2 },
  { label: 'People', value: 'People', icon: User },
  { label: 'Posts', value: 'Posts', icon: FileText },
  { label: 'Journals', value: 'Journals', icon: BookOpen },
  { label: 'Fundraising', value: 'Fundraising', icon: DollarSign },
];

function SearchPageSkeleton() {
  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6 animate-pulse">
      <div className="h-10 bg-slate-100 rounded-xl w-1/3" />
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="h-96 bg-slate-100 rounded-2xl" />
        <div className="lg:col-span-3 space-y-4">
          <div className="h-12 bg-slate-100 rounded-xl" />
          <div className="h-32 bg-slate-100 rounded-2xl" />
          <div className="h-32 bg-slate-100 rounded-2xl" />
        </div>
      </div>
    </div>
  );
}

function SearchPageContent() {
  const searchParams = useSearchParams();
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);
  return <SearchResults key={searchParams.toString()} isMobileFilterOpen={isMobileFilterOpen} setIsMobileFilterOpen={setIsMobileFilterOpen} />;
}

function SearchResults({ isMobileFilterOpen, setIsMobileFilterOpen }: { isMobileFilterOpen: boolean; setIsMobileFilterOpen: (open: boolean) => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const { events, organizations, personas, posts, journals, campaigns, customTags, activePersona } = useOrganiceStore();

  // Read URL params
  const initialQuery = searchParams.get('q') || '';
  const initialTab = (searchParams.get('tab') as SearchCategoryTab) || 'All';
  const initialFormat = (searchParams.get('format') as SearchFormatFilter) || 'ALL';
  const initialFee = (searchParams.get('fee') as SearchFeeFilter) || 'ALL';
  const initialVerified = searchParams.get('verified') === 'true';
  const initialCategory = searchParams.get('category') || 'ALL';
  const initialTag = searchParams.get('tag') || '';
  const initialDate = (searchParams.get('date') as SearchDateFilter) || 'all';

  // Filter State
  const [queryInput, setQueryInput] = useState(initialQuery);
  const [activeTab, setActiveTab] = useState<SearchCategoryTab>(initialTab);
  const [formatFilter, setFormatFilter] = useState<SearchFormatFilter>(initialFormat);
  const [feeFilter, setFeeFilter] = useState<SearchFeeFilter>(initialFee);
  const [verifiedOnly, setVerifiedOnly] = useState<boolean>(initialVerified);
  const [categoryDomain, setCategoryDomain] = useState<string>(initialCategory);
  const [selectedTag, setSelectedTag] = useState<string>(initialTag);
  const [dateFilter, setDateFilter] = useState<SearchDateFilter>(initialDate);

  // Update URL search parameters
  const updateUrl = (updates: {
    q?: string;
    tab?: SearchCategoryTab;
    format?: SearchFormatFilter;
    fee?: SearchFeeFilter;
    verified?: boolean;
    category?: string;
    tag?: string;
    date?: SearchDateFilter;
  }) => {
    const params = new URLSearchParams(searchParams.toString());

    const nextQ = updates.q !== undefined ? updates.q : queryInput;
    if (nextQ.trim()) params.set('q', nextQ.trim());
    else params.delete('q');

    const nextTab = updates.tab !== undefined ? updates.tab : activeTab;
    if (nextTab && nextTab !== 'All') params.set('tab', nextTab);
    else params.delete('tab');

    const nextFormat = updates.format !== undefined ? updates.format : formatFilter;
    if (nextFormat && nextFormat !== 'ALL') params.set('format', nextFormat);
    else params.delete('format');

    const nextFee = updates.fee !== undefined ? updates.fee : feeFilter;
    if (nextFee && nextFee !== 'ALL') params.set('fee', nextFee);
    else params.delete('fee');

    const nextVerified = updates.verified !== undefined ? updates.verified : verifiedOnly;
    if (nextVerified) params.set('verified', 'true');
    else params.delete('verified');

    const nextCategory = updates.category !== undefined ? updates.category : categoryDomain;
    if (nextCategory && nextCategory !== 'ALL') params.set('category', nextCategory);
    else params.delete('category');

    const nextTag = updates.tag !== undefined ? updates.tag : selectedTag;
    if (nextTag && nextTag.trim()) params.set('tag', nextTag.trim());
    else params.delete('tag');

    const nextDate = updates.date !== undefined ? updates.date : dateFilter;
    if (nextDate && nextDate !== 'all') params.set('date', nextDate);
    else params.delete('date');

    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const handleQuerySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateUrl({ q: queryInput });
  };

  const handleClearFilters = () => {
    setFormatFilter('ALL');
    setFeeFilter('ALL');
    setVerifiedOnly(false);
    setCategoryDomain('ALL');
    setSelectedTag('');
    setDateFilter('all');
    updateUrl({
      format: 'ALL',
      fee: 'ALL',
      verified: false,
      category: 'ALL',
      tag: '',
      date: 'all',
    });
  };

  // Compute filtered search results
  const results = useMemo(() => {
    return searchPage(
      { events, organizations, personas, posts, journals, campaigns, customTags },
      {
        query: queryInput,
        categoryTab: activeTab,
        formatFilter,
        feeFilter,
        verifiedOnly,
        tagFilter: selectedTag,
        categoryDomainFilter: categoryDomain,
        dateFilter,
      }
    );
  }, [
    events,
    organizations,
    personas,
    posts,
    journals,
    campaigns,
    customTags,
    queryInput,
    activeTab,
    formatFilter,
    feeFilter,
    verifiedOnly,
    selectedTag,
    categoryDomain,
    dateFilter,
  ]);

  // Compute dynamic counts per category tab for current query
  const tabCounts = useMemo(() => {
    const counts: Record<SearchCategoryTab, number> = {
      All: 0,
      Events: 0,
      Organizations: 0,
      People: 0,
      Posts: 0,
      Journals: 0,
      Fundraising: 0,
    };

    const tabs: SearchCategoryTab[] = [
      'Events',
      'Organizations',
      'People',
      'Posts',
      'Journals',
      'Fundraising',
    ];

    let total = 0;
    tabs.forEach((tab) => {
      const tabItems = searchPage(
        { events, organizations, personas, posts, journals, campaigns, customTags },
        {
          query: queryInput,
          categoryTab: tab,
          formatFilter,
          feeFilter,
          verifiedOnly,
          tagFilter: selectedTag,
          categoryDomainFilter: categoryDomain,
          dateFilter,
        }
      );
      counts[tab] = tabItems.length;
      total += tabItems.length;
    });

    counts.All = total;
    return counts;
  }, [
    events,
    organizations,
    personas,
    posts,
    journals,
    campaigns,
    customTags,
    queryInput,
    formatFilter,
    feeFilter,
    verifiedOnly,
    selectedTag,
    categoryDomain,
    dateFilter,
  ]);

  // Extract unique tags from events, posts, customTags, and user preferences
  const availableTags = useMemo(() => {
    const map = new Map<string, string>();
    (activePersona?.eventPreferences || []).forEach((t) => {
      const n = normalizeTag(t);
      if (n && !map.has(n)) map.set(n, t);
    });
    events.forEach((e) => {
      if (e.tags) e.tags.forEach((t) => {
        const n = normalizeTag(t);
        if (n && !map.has(n)) map.set(n, t);
      });
    });
    posts.forEach((p) => {
      if (p.tags) p.tags.forEach((t) => {
        const n = normalizeTag(t);
        if (n && !map.has(n)) map.set(n, t);
      });
    });
    (customTags || []).forEach((t) => {
      const n = normalizeTag(t);
      if (n && !map.has(n)) map.set(n, t);
    });
    return Array.from(map.values()).slice(0, 18);
  }, [events, posts, customTags, activePersona]);

  const hasActiveFilters =
    formatFilter !== 'ALL' ||
    feeFilter !== 'ALL' ||
    verifiedOnly ||
    categoryDomain !== 'ALL' ||
    Boolean(selectedTag) ||
    dateFilter !== 'all';

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      {/* Top Search Banner */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <form onSubmit={handleQuerySubmit} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Search across all events, organizations, people, posts, journals, and campaigns..."
              className="w-full bg-slate-50 border border-slate-200 focus:border-emerald-500 focus:bg-white rounded-xl pl-11 pr-4 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none transition-colors"
            />
            {queryInput && (
              <button
                type="button"
                onClick={() => {
                  setQueryInput('');
                  updateUrl({ q: '' });
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 rounded-full"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-semibold shadow-sm transition-colors shrink-0"
          >
            Search
          </button>
          <button
            type="button"
            onClick={() => setIsMobileFilterOpen(!isMobileFilterOpen)}
            className="lg:hidden px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-sm font-medium transition-colors shrink-0 flex items-center gap-1.5"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Filters</span>
          </button>
        </form>

        {/* Category Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none border-t border-slate-100 pt-3">
          {CATEGORY_TABS.map((tab) => {
            const Icon = tab.icon;
            const count = tabCounts[tab.value];
            const isActive = activeTab === tab.value;
            return (
              <button
                key={tab.value}
                onClick={() => {
                  setActiveTab(tab.value);
                  updateUrl({ tab: tab.value });
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                  isActive
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-emerald-400' : 'text-slate-400'}`} />
                <span>{tab.label}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ml-0.5 ${
                    isActive ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Grid: Sidebar Filters + Result Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
        {/* Faceted Filters Sidebar */}
        <aside
          className={`bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-6 ${
            isMobileFilterOpen ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-emerald-600" />
              <span className="text-sm font-bold text-slate-900">Faceted Filters</span>
            </div>
            {hasActiveFilters && (
              <button
                onClick={handleClearFilters}
                className="text-xs font-semibold text-emerald-600 hover:text-emerald-700"
              >
                Reset
              </button>
            )}
          </div>

          {/* Active Tag Filter Indicator */}
          {selectedTag && (
            <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 block">
                Active Tag Filter
              </span>
              <div className="flex items-center justify-between">
                <TagChip
                  tag={selectedTag}
                  active={true}
                  size="sm"
                  onRemove={() => {
                    setSelectedTag('');
                    updateUrl({ tag: '' });
                  }}
                />
              </div>
            </div>
          )}

          {/* Verification Status */}
          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block">
              Trust & Verification
            </span>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={verifiedOnly}
                onChange={(e) => {
                  setVerifiedOnly(e.target.checked);
                  updateUrl({ verified: e.target.checked });
                }}
                className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 border-slate-300"
              />
              <span className="flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                Verified Entities Only
              </span>
            </label>
          </div>

          {/* Format Filter (In-Person / Online) */}
          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block">
              Event Format
            </span>
            <div className="grid grid-cols-3 gap-1 bg-slate-50 p-1 rounded-xl border border-slate-200 text-xs">
              {(['ALL', 'IN_PERSON', 'ONLINE'] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => {
                    setFormatFilter(fmt);
                    updateUrl({ format: fmt });
                  }}
                  className={`py-1.5 rounded-lg font-medium transition-colors ${
                    formatFilter === fmt
                      ? 'bg-white text-slate-900 shadow-sm font-semibold'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {fmt === 'ALL' ? 'All' : fmt === 'IN_PERSON' ? 'In-Person' : 'Online'}
                </button>
              ))}
            </div>
          </div>

          {/* Fee Filter (Free / Paid) */}
          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block">
              Admission Fee
            </span>
            <div className="grid grid-cols-3 gap-1 bg-slate-50 p-1 rounded-xl border border-slate-200 text-xs">
              {(['ALL', 'FREE', 'PAID'] as const).map((fee) => (
                <button
                  key={fee}
                  type="button"
                  onClick={() => {
                    setFeeFilter(fee);
                    updateUrl({ fee });
                  }}
                  className={`py-1.5 rounded-lg font-medium transition-colors ${
                    feeFilter === fee
                      ? 'bg-white text-slate-900 shadow-sm font-semibold'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {fee === 'ALL' ? 'All' : fee === 'FREE' ? 'Free' : 'Paid'}
                </button>
              ))}
            </div>
          </div>

          {/* Timeline / Date */}
          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block">
              Timeline
            </span>
            <select
              value={dateFilter}
              onChange={(e) => {
                const val = e.target.value as SearchDateFilter;
                setDateFilter(val);
                updateUrl({ date: val });
              }}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
            >
              <option value="all">All Dates</option>
              <option value="upcoming">Upcoming Activities</option>
              <option value="past">Past / Completed Retrospectives</option>
            </select>
          </div>

          {/* Category Domains */}
          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block">
              Taxonomy Domain
            </span>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setCategoryDomain('ALL');
                  updateUrl({ category: 'ALL' });
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                  categoryDomain === 'ALL'
                    ? 'bg-emerald-600 text-white font-semibold'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                All Domains
              </button>
              {CATEGORY_DOMAINS.map((dom) => (
                <button
                  key={dom}
                  type="button"
                  onClick={() => {
                    setCategoryDomain(dom);
                    updateUrl({ category: dom });
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                    categoryDomain === dom
                      ? 'bg-emerald-600 text-white font-semibold'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {dom}
                </button>
              ))}
            </div>
          </div>

          {/* Popular Standardized Tags */}
          {availableTags.length > 0 && (
            <div className="space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block">
                Popular Tags
              </span>
              <div className="flex flex-wrap gap-1.5">
                {availableTags.map((tag) => {
                  const isSelected = normalizeTag(selectedTag) === normalizeTag(tag);
                  return (
                    <TagChip
                      key={tag}
                      tag={tag}
                      size="xs"
                      active={isSelected}
                      onClick={() => {
                        const next = isSelected ? '' : tag;
                        setSelectedTag(next);
                        updateUrl({ tag: next });
                      }}
                    />
                  );
                })}
              </div>
            </div>
          )}
        </aside>

        {/* Results Stream */}
        <main className="lg:col-span-3 space-y-4">
          {selectedTag && (
            <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-emerald-950 font-medium">
                <span>Filtering all results by tag:</span>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-950 text-white font-bold">
                  #{normalizeTag(selectedTag)}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <Link
                  href={`/tags/${normalizeTag(selectedTag)}`}
                  className="font-semibold text-emerald-800 hover:underline"
                >
                  Open #{normalizeTag(selectedTag)} Topic Hub →
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTag('');
                    updateUrl({ tag: '' });
                  }}
                  className="text-slate-500 hover:text-slate-800 font-semibold"
                >
                  Clear tag ×
                </button>
              </div>
            </div>
          )}
          {/* Results Summary Bar */}
          <div className="flex items-center justify-between text-xs text-slate-500 px-1">
            <span>
              Showing <strong className="text-slate-900">{results.length}</strong> results
              {queryInput && (
                <span>
                  {' '}
                  for &ldquo;<strong className="text-slate-900">{queryInput}</strong>&rdquo;
                </span>
              )}
            </span>
            {hasActiveFilters && (
              <button
                onClick={handleClearFilters}
                className="text-emerald-600 hover:underline font-medium"
              >
                Clear all filters
              </button>
            )}
          </div>

          {/* Empty State */}
          {results.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-4">
              <div className="w-14 h-14 rounded-full bg-slate-100 flex items-center justify-center mx-auto text-slate-400">
                <Search className="w-7 h-7" />
              </div>
              <div className="max-w-md mx-auto">
                <h3 className="text-base font-bold text-slate-900">No results found</h3>
                <p className="text-xs text-slate-500 mt-1">
                  We couldn&rsquo;t find anything matching your current search query or active filter combinations. Try loosening filters or searching with different keywords.
                </p>
              </div>
              {hasActiveFilters && (
                <button
                  onClick={handleClearFilters}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-colors"
                >
                  <span>Reset All Filters</span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {results.map((item) => (
                <SearchResultCard key={`${item.entityType}-${item.id}`} item={item} />
              ))}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

// Result Card Renderer supporting all 6 entity types
function SearchResultCard({ item }: { item: SearchResultItem }) {
  if (item.entityType === 'Event') {
    return (
      <div className="bg-white p-4 rounded-2xl border border-slate-200 hover:border-slate-300 shadow-subtle hover:shadow-md transition-all flex flex-col sm:flex-row gap-4 items-start">
        { }
        <MediaImage
          src={item.posterUrl}
          alt={item.title}
          className="w-full sm:w-44 h-28 rounded-xl object-cover border border-slate-200 shrink-0"
        />
        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-100">
              {item.category}
            </span>
            <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
              {item.isOnline ? 'Online Event' : 'In-Person'}
            </span>
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                item.fee === 0
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-slate-100 text-slate-700'
              }`}
            >
              {item.fee === 0 ? 'Free Entry' : `Rp ${(item.fee / 1000).toFixed(0)}k`}
            </span>
          </div>
          <Link
            href={`/events/${item.id}`}
            className="block text-sm font-bold text-slate-900 hover:text-emerald-700 transition-colors"
          >
            {item.title}
          </Link>
          <p className="text-xs text-slate-500 line-clamp-2">{item.description}</p>
          <div className="flex items-center gap-4 text-[11px] text-slate-500 pt-1 border-t border-slate-100">
            <span className="flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              {item.date}
            </span>
            <span className="flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-slate-400" />
              {item.isOnline ? 'Online' : item.location}
            </span>
            <span className="text-slate-400">By {item.organizerName}</span>
          </div>
          {item.tags && item.tags.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-1">
              {item.tags.slice(0, 4).map((tag) => (
                <TagChip key={tag} tag={tag} size="xs" />
              ))}
            </div>
          )}
        </div>
        <div className="self-end sm:self-center shrink-0">
          <Link
            href={`/events/${item.id}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-950 hover:bg-emerald-900 text-white text-xs font-semibold transition-colors"
          >
            <span>Register</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    );
  }

  if (item.entityType === 'Organization') {
    return (
      <div className="bg-white p-4 rounded-2xl border border-slate-200 hover:border-slate-300 shadow-subtle hover:shadow-md transition-all flex items-start gap-4">
        { }
        <MediaImage
          src={item.logo}
          alt={item.name}
          className="w-14 h-14 rounded-2xl object-cover border border-slate-200 shrink-0"
        />
        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex items-center gap-2">
            <Link
              href={`/org/${item.slug || item.id}`}
              className="text-sm font-bold text-slate-900 hover:text-sky-700 transition-colors truncate"
            >
              {item.name}
            </Link>
            {item.verifiedStatus === 'VERIFIED' && (
              <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-sky-700 bg-sky-50 px-2 py-0.5 rounded-full border border-sky-100">
                <CheckCircle2 className="w-3 h-3 text-sky-600" />
                Verified
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 line-clamp-2">{item.mission || item.description}</p>
          <div className="flex items-center gap-4 text-[11px] text-slate-400">
            <span>{item.category}</span>
            <span>•</span>
            <span>{item.memberCount} active members</span>
            {item.institutionAffiliation && (
              <>
                <span>•</span>
                <span>{item.institutionAffiliation}</span>
              </>
            )}
          </div>
        </div>
        <div className="self-center shrink-0">
          <Link
            href={`/org/${item.slug || item.id}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition-colors"
          >
            <span>View organization</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    );
  }

  if (item.entityType === 'People') {
    const canViewInstitution =
      (item.fieldVisibility?.institutionAffiliation ?? 'PUBLIC') === 'PUBLIC';
    const canViewSkills =
      (item.fieldVisibility?.skills ?? 'PUBLIC') === 'PUBLIC';

    return (
      <div className="bg-white p-4 rounded-2xl border border-slate-200 hover:border-slate-300 shadow-subtle hover:shadow-md transition-all flex items-start gap-4">
        { }
        <MediaImage
          src={item.avatar}
          alt={item.name}
          className="w-12 h-12 rounded-full object-cover border border-slate-200 shrink-0"
        />
        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-center gap-2">
            <Link
              href={`/profile/${item.id}`}
              className="text-sm font-bold text-slate-900 hover:text-purple-700 transition-colors truncate"
            >
              {item.name}
            </Link>
            <span className="text-xs text-slate-400">{item.handle}</span>
            {item.isInstitutionVerified && (
              <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-full border border-purple-100">
                <CheckCircle2 className="w-3 h-3 text-purple-600" />
                Verified Student
              </span>
            )}
          </div>
          <p className="text-xs text-slate-600">
            {item.roleTitle || 'Member'}
            {canViewInstitution &&
              item.institutionAffiliation &&
              ` • ${item.institutionAffiliation}`}
          </p>
          {canViewSkills && item.skills && item.skills.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-1">
              {item.skills.map((skill) => (
                <span
                  key={skill}
                  className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md"
                >
                  {skill}
                </span>
              ))}
            </div>
          )}
        </div>
        <div className="self-center shrink-0">
          <Link
            href={`/profile/${item.id}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition-colors"
          >
            <span>View profile</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    );
  }

  if (item.entityType === 'Post') {
    return (
      <div className="bg-white p-4 rounded-2xl border border-slate-200 hover:border-slate-300 shadow-subtle hover:shadow-md transition-all space-y-2">
        <div className="flex items-center gap-3">
          { }
          <MediaImage
            src={item.authorAvatar}
            alt={item.authorName}
            className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
              <span>{item.authorName}</span>
              {item.isVerifiedOrg && <CheckCircle2 className="w-3.5 h-3.5 text-sky-600" />}
              <span className="text-slate-400 font-normal">({item.authorRole})</span>
            </div>
            <div className="text-[11px] text-slate-400">{item.createdAt}</div>
          </div>
        </div>
        <p className="text-xs text-slate-800 whitespace-pre-line leading-relaxed">
          {item.content}
        </p>
        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
          <span className="capitalize">{item.type.toLowerCase()} format</span>
          <Link
            href={`/feed#post-${item.id}`}
            className="text-emerald-600 hover:underline inline-flex items-center gap-1 font-medium"
          >
            <span>View post discussion</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
      </div>
    );
  }

  if (item.entityType === 'Journal') {
    return (
      <div className="bg-white p-4 rounded-2xl border border-slate-200 hover:border-slate-300 shadow-subtle hover:shadow-md transition-all flex flex-col sm:flex-row gap-4 items-start">
        {item.coverUrl ? (

          <MediaImage
            src={item.coverUrl}
            alt={item.title}
            className="w-full sm:w-40 h-24 rounded-xl object-cover border border-slate-200 shrink-0"
          />
        ) : (
          <div className="w-full sm:w-40 h-24 rounded-xl bg-rose-50 text-rose-700 border border-rose-100 flex items-center justify-center shrink-0">
            <BookOpen className="w-8 h-8" />
          </div>
        )}
        <div className="flex-1 min-w-0 space-y-1.5">
          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-rose-50 text-rose-800 border border-rose-100">
            Retrospective Journal
          </span>
          <Link
            href={`/journals/${item.id}`}
            className="block text-sm font-bold text-slate-900 hover:text-rose-700 transition-colors"
          >
            {item.title}
          </Link>
          <p className="text-xs text-slate-500 line-clamp-2">
            {item.summary || (item as any).content || 'Event retrospective and lessons learned documentation.'}
          </p>
          <div className="flex items-center gap-4 text-[11px] text-slate-400 pt-1">
            <span>By {item.author?.name || 'Organization Leader'}</span>
            <span>•</span>
            <span>{item.publishedAt}</span>
          </div>
        </div>
        <div className="self-end sm:self-center shrink-0">
          <Link
            href={`/journals/${item.id}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition-colors"
          >
            <span>Read journal</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    );
  }

  if (item.entityType === 'Fundraising') {
    return (
      <div className="bg-white p-4 rounded-2xl border border-slate-200 hover:border-slate-300 shadow-subtle hover:shadow-md transition-all space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-100">
            {item.category || 'Fundraising Campaign'}
          </span>
          <span className="text-xs font-bold text-slate-900">
            Target: Rp {(item.targetAmount / 1000000).toFixed(1)}M
          </span>
        </div>
        <Link
          href={`/fundraising/${item.id}`}
          className="block text-sm font-bold text-slate-900 hover:text-emerald-700 transition-colors"
        >
          {item.title}
        </Link>
        <p className="text-xs text-slate-500 line-clamp-2">{item.description}</p>
        <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-slate-100">
          <span>
            By {item.organizationName} • {item.donorCount} donors
          </span>
          <Link
            href={`/fundraising/${item.id}`}
            className="inline-flex items-center gap-1 text-emerald-800 font-semibold hover:underline"
          >
            <span>View campaign</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
      </div>
    );
  }

  return null;
}

export default function SearchPage() {
  return (
    <Suspense fallback={<SearchPageSkeleton />}>
      <SearchPageContent />
    </Suspense>
  );
}
