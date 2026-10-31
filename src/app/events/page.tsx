'use client';
// Test Event Discovery Improvement to Preserve

import React, { useState } from 'react';
import Link from 'next/link';
import { useOrganiceStore } from '@/lib/store';
import {
  Calendar,
  Search,
  Filter,
  MapPin,
  Clock,
  ShieldCheck,
  Tag,
  ArrowRight,
  Bookmark,
  CheckCircle,
  ExternalLink,
} from 'lucide-react';
import { EventCategory } from '@/lib/types';

export default function EventsDiscoveryPage() {
  const { events, activePersona } = useOrganiceStore();

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [formatFilter, setFormatFilter] = useState<'ALL' | 'ONLINE' | 'OFFLINE'>('ALL');
  const [feeFilter, setFeeFilter] = useState<'ALL' | 'FREE' | 'PAID'>('ALL');
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>([]);

  const categories: { label: string; value: string }[] = [
    { label: 'All Activities', value: 'ALL' },
    { label: 'Competitions & Hackathons', value: 'COMPETITION' },
    { label: 'Academic & Olympiads', value: 'ACADEMIC' },
    { label: 'Volunteering & Charity', value: 'VOLUNTEER' },
    { label: 'Concerts & Festivals', value: 'CONCERT' },
  ];

  const toggleBookmark = (id: string) => {
    if (bookmarkedIds.includes(id)) {
      setBookmarkedIds(bookmarkedIds.filter((b) => b !== id));
    } else {
      setBookmarkedIds([...bookmarkedIds, id]);
    }
  };

  const filteredEvents = events.filter((evt) => {
    const matchesSearch =
      evt.title.toLowerCase().includes(search.toLowerCase()) ||
      evt.description.toLowerCase().includes(search.toLowerCase()) ||
      evt.organizerName.toLowerCase().includes(search.toLowerCase()) ||
      evt.tags.some((t) => t.toLowerCase().includes(search.toLowerCase()));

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

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Competitions & Event Discovery
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Discover collegiate hackathons, academic olympiads, festivals, and volunteer drives
          </p>
        </div>

        <Link
          href="/dashboard/org"
          className="inline-flex items-center space-x-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-colors self-start"
        >
          <Calendar className="w-4 h-4" />
          <span>Publish an Event</span>
        </Link>
      </div>

      {/* Filter and Search Box */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-subtle space-y-3">
        <div className="flex flex-col md:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by keywords, tags (e.g. AI, prize, volunteer), or organizer..."
              className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-9 pr-3 py-2 text-xs focus:outline-none focus:bg-white focus:border-emerald-500"
            />
          </div>

          <div className="flex items-center space-x-2 w-full md:w-auto">
            {/* Format filter */}
            <select
              value={formatFilter}
              onChange={(e) => setFormatFilter(e.target.value as any)}
              className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-700 focus:outline-none"
            >
              <option value="ALL">All Formats</option>
              <option value="ONLINE">Online Only</option>
              <option value="OFFLINE">In-Person Only</option>
            </select>

            {/* Fee filter */}
            <select
              value={feeFilter}
              onChange={(e) => setFeeFilter(e.target.value as any)}
              className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-700 focus:outline-none"
            >
              <option value="ALL">All Entry Fees</option>
              <option value="FREE">Free Entry Only</option>
              <option value="PAID">Paid Registrations</option>
            </select>
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100">
          {categories.map((c) => (
            <button
              key={c.value}
              onClick={() => setSelectedCategory(c.value)}
              className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-colors ${
                selectedCategory === c.value
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {/* Events Grid */}
      {filteredEvents.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center max-w-md mx-auto space-y-3">
          <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 mx-auto flex items-center justify-center">
            <Search className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-slate-900">No events found</h3>
          <p className="text-xs text-slate-500 leading-relaxed">
            We couldn't find any events matching your filter criteria. Try adjusting your search keywords, format, or category filters.
          </p>
          <button
            onClick={() => {
              setSearch('');
              setSelectedCategory('ALL');
              setFormatFilter('ALL');
              setFeeFilter('ALL');
            }}
            className="mt-2 inline-flex items-center px-3.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-semibold transition-colors"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredEvents.map((evt) => {
            const isRegistered = evt.registeredUserIds.includes(activePersona.id);
            const isBookmarked = bookmarkedIds.includes(evt.id);

            return (
              <div
                key={evt.id}
                className="bg-white rounded-2xl border border-slate-200 shadow-subtle hover:shadow-card transition-shadow flex flex-col overflow-hidden"
              >
                <div className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={evt.posterUrl}
                    alt={evt.title}
                    className="w-full h-44 object-cover"
                  />
                  <button
                    onClick={() => toggleBookmark(evt.id)}
                    className={`absolute top-3 right-3 p-2 rounded-full backdrop-blur-md transition-colors ${
                      isBookmarked
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white/80 hover:bg-white text-slate-700'
                    }`}
                    title="Bookmark Event"
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                  </button>
                  <span className="absolute bottom-3 left-3 bg-slate-900/80 backdrop-blur-md text-white text-[10px] font-bold px-2 py-0.5 rounded">
                    {evt.isOnline ? 'Online Event' : 'In-Person'}
                  </span>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                      <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded text-[10px] uppercase">
                        {evt.category}
                      </span>
                      <span className="font-semibold text-slate-900">
                        {evt.fee === 0 ? 'FREE' : `Rp ${evt.fee.toLocaleString()}`}
                      </span>
                    </div>

                    <h3 className="text-sm font-bold text-slate-900 line-clamp-2 leading-snug">
                      {evt.title}
                    </h3>

                    <p className="text-xs text-slate-500 mt-2 line-clamp-2 leading-relaxed">
                      {evt.description}
                    </p>

                    <div className="mt-3 space-y-1 text-xs text-slate-600">
                      <div className="flex items-center space-x-2">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>{evt.date} • {evt.time}</span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <MapPin className="w-3.5 h-3.5 text-slate-400" />
                        <span className="truncate">{evt.location}</span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                    <div className="text-[11px] text-slate-500">
                      <strong>{evt.registeredCount}</strong> / {evt.maxParticipants} joined
                    </div>

                    <Link
                      href={`/events/${evt.id}`}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center space-x-1 transition-colors ${
                        isRegistered
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'bg-slate-900 hover:bg-slate-800 text-white shadow-sm'
                      }`}
                    >
                      <span>{isRegistered ? 'Registered' : 'View Details'}</span>
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
