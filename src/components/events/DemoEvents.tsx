'use client';

import { MediaImage } from '@/components/ui/MediaImage';

import React, { useState, useMemo, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useOrganiceStore } from '@/lib/store';
import { eventCategories, eventCategoryLabels, type EventCategory } from '@/lib/event-categories';
import {
  Calendar,
  Search,
  Bookmark,
} from 'lucide-react';

function EventsContent() {
  const searchParams = useSearchParams();
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>([]);
  const toggleBookmark = (id: string) => setBookmarkedIds((ids) => ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id]);
  return <EventsDirectory key={searchParams.toString()} bookmarkedIds={bookmarkedIds} toggleBookmark={toggleBookmark} />;
}

function EventsDirectory({ bookmarkedIds, toggleBookmark }: { bookmarkedIds: string[]; toggleBookmark: (id: string) => void }) {
  const searchParams = useSearchParams();
  const { events } = useOrganiceStore();

  const urlQuery = searchParams.get('q') || searchParams.get('search') || '';
  const urlCategory = searchParams.get('category') || 'ALL';
  const urlFormat = searchParams.get('format') || 'ALL';
  const urlFee = searchParams.get('fee') || 'ALL';

  const [search, setSearch] = useState(urlQuery);
  const [selectedCategory, setSelectedCategory] = useState<string>(urlCategory);
  const [formatFilter, setFormatFilter] = useState<'ALL' | 'ONLINE' | 'OFFLINE'>(urlFormat as any);
  const [feeFilter, setFeeFilter] = useState<'ALL' | 'FREE' | 'PAID'>(urlFee as any);

  const categories: { label: string; value: string }[] = [
    { label: 'All', value: 'ALL' },
    ...eventCategories.map(value => ({ label: eventCategoryLabels[value], value })),
  ];

  const filteredEvents = useMemo(() => {
    return events.filter((evt) => {
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        evt.title.toLowerCase().includes(q) ||
        evt.description.toLowerCase().includes(q) ||
        evt.organizerName.toLowerCase().includes(q) ||
        evt.tags.some((t) => t.toLowerCase().includes(q));

      const matchesCategory =
        selectedCategory === 'ALL' || evt.category === selectedCategory;

      const matchesFormat =
        formatFilter === 'ALL'
          ? true
          : formatFilter === 'ONLINE'
          ? evt.isOnline
          : !evt.isOnline;

      const matchesFee =
        feeFilter === 'ALL'
          ? true
          : feeFilter === 'FREE'
          ? evt.fee === 0
          : evt.fee > 0;

      return matchesSearch && matchesCategory && matchesFormat && matchesFee;
    });
  }, [events, search, selectedCategory, formatFilter, feeFilter]);

  const getCategoryBadgeClass = (category: string) => {
    switch (category) {
      case 'COMPETITION':
        return 'bg-emerald-600/90 text-white';
      case 'ACADEMIC':
        return 'bg-blue-600/90 text-white';
      case 'VOLUNTEER':
        return 'bg-teal-700/90 text-white';
      case 'CONCERT':
        return 'bg-amber-600/90 text-white';
      default:
        return 'bg-emerald-700/90 text-white';
    }
  };

  const getCategoryLabel = (category: string) => {
    return eventCategoryLabels[category as EventCategory] || category;
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Title & Introduction matching Mockup Screen 3 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Events
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Discover exciting events and competitions near you.
          </p>
        </div>

        <Link
          href="/dashboard/org"
          className="inline-flex items-center space-x-1.5 px-5 py-2 bg-emerald-950 hover:bg-emerald-900 text-white rounded-full text-xs font-semibold shadow-xs transition-colors self-start"
        >
          <Calendar className="w-3.5 h-3.5" />
          <span>Create +</span>
        </Link>
      </div>

      {/* Filter and Search Bar matching Mockup Screen 3 */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 pt-1">
        {/* Category Pills (All, Competition, Workshop, Seminar, Community) */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          {categories.map((c) => {
            const isSelected = selectedCategory === c.value;
            return (
              <button
                key={c.value}
                aria-pressed={isSelected}
                onClick={() => setSelectedCategory(c.value)}
                className={`min-h-11 px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
                  isSelected
                    ? 'bg-emerald-950 text-white shadow-2xs'
                    : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200'
                }`}
              >
                {c.label}
              </button>
            );
          })}
        </div>

        {/* Secondary dropdown filters: Date ▾ and Location ▾ */}
        <div className="flex items-center gap-2">
          {/* Format / Location dropdown */}
          <div className="relative">
            <select
              aria-label="Event location"
              value={formatFilter}
              onChange={(e) => setFormatFilter(e.target.value as any)}
              className="appearance-none bg-white hover:bg-slate-50 border border-slate-200 rounded-full pl-4 pr-8 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none focus:border-emerald-600 transition-colors cursor-pointer"
            >
              <option value="ALL">All locations</option>
              <option value="ONLINE">Online Only</option>
              <option value="OFFLINE">Campus Only</option>
            </select>
          </div>

          {/* Fee / Date filter dropdown */}
          <div className="relative">
            <select
              aria-label="Event fee"
              value={feeFilter}
              onChange={(e) => setFeeFilter(e.target.value as any)}
              className="appearance-none bg-white hover:bg-slate-50 border border-slate-200 rounded-full pl-4 pr-8 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none focus:border-emerald-600 transition-colors cursor-pointer"
            >
              <option value="ALL">All fees</option>
              <option value="FREE">Free Events</option>
              <option value="PAID">Paid Competitions</option>
            </select>
          </div>
        </div>
      </div>

      {/* Events Grid (3 Columns matching Mockup Screen 3) */}
      {filteredEvents.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center max-w-md mx-auto space-y-3">
          <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 mx-auto flex items-center justify-center">
            <Search className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-slate-900">No events found</h3>
          <p className="text-xs text-slate-500 leading-relaxed">
            No events matched your filter criteria. Try selecting &ldquo;All&rdquo; or clearing filters.
          </p>
          <button
            onClick={() => {
              setSearch('');
              setSelectedCategory('ALL');
              setFormatFilter('ALL');
              setFeeFilter('ALL');
            }}
            className="mt-2 inline-flex items-center px-4 py-2 rounded-full bg-emerald-950 text-white text-xs font-semibold hover:bg-emerald-900 transition-colors"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredEvents.map((evt) => {
            const isBookmarked = bookmarkedIds.includes(evt.id);

            return (
              <div
                key={evt.id}
                className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between overflow-hidden group"
              >
                <div>
                  {/* Poster Image with Category Badge & Bookmark */}
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
                    { }
                    <MediaImage
                      src={evt.posterUrl}
                      alt={evt.title}
                      className="w-full h-full object-cover group-hover:scale-102 transition-transform duration-300"
                    />
                    {/* Category badge top left */}
                    <span
                      className={`absolute top-3 left-3 backdrop-blur-xs text-[11px] font-bold px-3 py-1 rounded-full shadow-2xs ${getCategoryBadgeClass(
                        evt.category
                      )}`}
                    >
                      {getCategoryLabel(evt.category)}
                    </span>

                    {/* Bookmark icon top right */}
                    <button
                      onClick={() => toggleBookmark(evt.id)}
                      className={`absolute top-3 right-3 p-1.5 rounded-full backdrop-blur-md transition-colors ${
                        isBookmarked
                          ? 'bg-emerald-600 text-white'
                          : 'bg-white/80 hover:bg-white text-slate-700'
                      }`}
                      title="Save Event"
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Body Content */}
                  <div className="p-4 space-y-1.5">
                    <h3 className="text-base font-bold text-slate-900 line-clamp-1 group-hover:text-emerald-950 transition-colors">
                      {evt.title}
                    </h3>

                    <div className="flex items-center text-xs text-slate-500 font-medium">
                      <span>📅 {evt.date}</span>
                    </div>

                    <div className="flex items-center gap-1.5 text-xs text-slate-600 font-semibold pt-0.5">
                      <span className="text-emerald-700">🎨</span>
                      <span className="truncate">{evt.organizerName}</span>
                    </div>
                  </div>
                </div>

                {/* Bottom Action matching Mockup Screen 3 */}
                <div className="p-4 pt-0">
                  <Link
                    href={`/events/${evt.id}`}
                    className="w-full block text-center py-2 px-4 rounded-full border border-slate-200 hover:border-emerald-700 hover:text-emerald-950 hover:bg-emerald-50/40 text-xs font-semibold text-slate-700 transition-colors"
                  >
                    View Details →
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function DemoEvents() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-xs text-slate-400">Loading events...</div>}>
      <EventsContent />
    </Suspense>
  );
}
