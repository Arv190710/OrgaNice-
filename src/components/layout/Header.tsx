'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useOrganiceStore } from '@/lib/store';
import {
  Search,
  Bell,
  Sparkles,
  MessageSquare,
  Calendar,
  Building2,
  User,
  FileText,
  BookOpen,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  X,
  HeartHandshake,
} from 'lucide-react';
import { searchGlobal, GlobalSearchSuggestions } from '@/lib/search';

interface HeaderProps {
  onMobileMenuToggle?: () => void;
}

interface FlatSuggestionItem {
  id: string;
  type: 'Event' | 'Organization' | 'People' | 'Post' | 'Journal' | 'Campaign';
  title: string;
  subtitle: string;
  href: string;
  avatarUrl?: string;
  isVerified?: boolean;
}

export const Header: React.FC<HeaderProps> = ({ onMobileMenuToggle }) => {
  const router = useRouter();
  const { activePersona, toggleCopilot, events, organizations, personas, posts, journals, campaigns } =
    useOrganiceStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState<number>(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // 250ms Debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Click-away listener
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
        setSelectedIndex(-1);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, []);

  // Compute live multi-entity suggestions
  const suggestions: GlobalSearchSuggestions = useMemo(() => {
    if (!debouncedQuery.trim()) {
      return { events: [], organizations: [], people: [], posts: [], journals: [], campaigns: [] };
    }
    return searchGlobal(
      { events, organizations, personas, posts, journals, campaigns },
      debouncedQuery
    );
  }, [debouncedQuery, events, organizations, personas, posts, journals, campaigns]);

  // Flattened items for keyboard navigation (limit 2-3 per category for fast scanning)
  const flatSuggestions: FlatSuggestionItem[] = useMemo(() => {
    const list: FlatSuggestionItem[] = [];

    // Events (top 3)
    suggestions.events.slice(0, 3).forEach((e) => {
      list.push({
        id: `event-${e.id}`,
        type: 'Event',
        title: e.title,
        subtitle: `${e.date} • ${e.isOnline ? 'Online' : e.location}`,
        href: `/events/${e.id}`,
        avatarUrl: e.posterUrl,
        isVerified: e.isOrganizerVerified,
      });
    });

    // Organizations (top 2)
    suggestions.organizations.slice(0, 2).forEach((o) => {
      list.push({
        id: `org-${o.id}`,
        type: 'Organization',
        title: o.name,
        subtitle: `${o.category} • ${o.memberCount} members`,
        href: `/org/${o.slug || o.id}`,
        avatarUrl: o.logo,
        isVerified: o.verifiedStatus === 'VERIFIED',
      });
    });

    // Campaigns (top 2)
    (suggestions.campaigns || []).slice(0, 2).forEach((c) => {
      list.push({
        id: `campaign-${c.id}`,
        type: 'Campaign',
        title: c.title,
        subtitle: `${c.organizationName} • Rp ${(c.currentAmount / 1000000).toFixed(1)}M / ${(c.targetAmount / 1000000).toFixed(1)}M`,
        href: `/fundraising/${c.id}`,
        avatarUrl: c.organizationLogo,
        isVerified: c.isOrganizerVerified,
      });
    });

    // People (top 2, privacy-checked)
    suggestions.people.slice(0, 2).forEach((p) => {
      list.push({
        id: `person-${p.id}`,
        type: 'People',
        title: p.name,
        subtitle: `${p.handle} • ${p.roleTitle || 'Member'}`,
        href: `/profile/${p.id}`,
        avatarUrl: p.avatar,
        isVerified: p.isInstitutionVerified,
      });
    });

    // Posts (top 2)
    suggestions.posts.slice(0, 2).forEach((post) => {
      list.push({
        id: `post-${post.id}`,
        type: 'Post',
        title: post.content.length > 55 ? `${post.content.slice(0, 55)}...` : post.content,
        subtitle: `By ${post.authorName} • ${post.createdAt}`,
        href: `/feed#post-${post.id}`,
        avatarUrl: post.authorAvatar,
        isVerified: post.isVerifiedOrg,
      });
    });

    // Journals (top 2)
    suggestions.journals.slice(0, 2).forEach((j) => {
      list.push({
        id: `journal-${j.id}`,
        type: 'Journal',
        title: j.title,
        subtitle: j.summary ? (j.summary.length > 50 ? `${j.summary.slice(0, 50)}...` : j.summary) : 'Retrospective',
        href: `/journals/${j.id}`,
        avatarUrl: j.coverUrl,
      });
    });

    return list;
  }, [suggestions]);

  const totalResultsCount =
    suggestions.events.length +
    suggestions.organizations.length +
    (suggestions.campaigns?.length || 0) +
    suggestions.people.length +
    suggestions.posts.length +
    suggestions.journals.length;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setIsDropdownOpen(false);
      router.push(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isDropdownOpen || flatSuggestions.length === 0) {
      if (e.key === 'Enter') {
        handleSearchSubmit(e);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev < flatSuggestions.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev > 0 ? prev - 1 : flatSuggestions.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (selectedIndex >= 0 && selectedIndex < flatSuggestions.length) {
        const item = flatSuggestions[selectedIndex];
        setIsDropdownOpen(false);
        router.push(item.href);
      } else {
        handleSearchSubmit(e);
      }
    } else if (e.key === 'Escape') {
      setIsDropdownOpen(false);
      setSelectedIndex(-1);
    }
  };

  const clearSearch = () => {
    setSearchQuery('');
    setDebouncedQuery('');
    setIsDropdownOpen(false);
    setSelectedIndex(-1);
    inputRef.current?.focus();
  };

  return (
    <header className="h-14 bg-white border-b border-slate-200 px-4 md:px-6 flex items-center justify-between z-30 relative">
      {/* Search Input & Live Dropdown */}
      <div ref={containerRef} className="relative flex-1 max-w-lg flex items-center">
        {onMobileMenuToggle && (
          <button
            onClick={onMobileMenuToggle}
            className="md:hidden p-1.5 mr-2 rounded-md text-slate-500 hover:bg-slate-100"
            aria-label="Toggle Mobile Menu"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 6h16M4 12h16M4 18h16"
              />
            </svg>
          </button>
        )}

        <form onSubmit={handleSearchSubmit} className="relative w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={inputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              if (!isDropdownOpen) setIsDropdownOpen(true);
            }}
            onFocus={() => {
              if (searchQuery.trim()) setIsDropdownOpen(true);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Search events, clubs, people, campaigns, posts, or journals..."
            className="w-full bg-slate-50 border border-slate-200 focus:border-emerald-500 focus:bg-white rounded-lg pl-9 pr-8 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={clearSearch}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 rounded-full"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </form>

        {/* Live Suggestions Dropdown Panel */}
        {isDropdownOpen && debouncedQuery.trim().length > 0 && (
          <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden z-50">
            {totalResultsCount === 0 ? (
              <div className="py-8 px-4 text-center">
                <Search className="w-6 h-6 text-slate-300 mx-auto mb-2" />
                <p className="text-xs font-medium text-slate-700">
                  No matching results for &ldquo;{debouncedQuery}&rdquo;
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Press Enter to open full search or try a different term
                </p>
              </div>
            ) : (
              <div className="max-h-[420px] overflow-y-auto divide-y divide-slate-100">
                {/* Events Section */}
                {suggestions.events.length > 0 && (
                  <div className="py-1.5">
                    <div className="px-3 py-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      <span className="flex items-center gap-1.5">
                        <Calendar className="w-3 h-3 text-emerald-600" />
                        Events ({suggestions.events.length})
                      </span>
                    </div>
                    {suggestions.events.slice(0, 3).map((item) => {
                      const flatIndex = flatSuggestions.findIndex((f) => f.id === `event-${item.id}`);
                      const isSelected = selectedIndex === flatIndex;
                      return (
                        <Link
                          key={item.id}
                          href={`/events/${item.id}`}
                          onClick={() => setIsDropdownOpen(false)}
                          className={`flex items-center gap-2.5 px-3 py-2 text-left transition-colors ${
                            isSelected ? 'bg-emerald-50 text-emerald-950' : 'hover:bg-slate-50'
                          }`}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={item.posterUrl}
                            alt=""
                            className="w-8 h-8 rounded-md object-cover border border-slate-200 shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1 text-xs font-medium text-slate-900 truncate">
                              <span className="truncate">{item.title}</span>
                              {item.isOrganizerVerified && (
                                <ShieldCheck className="w-3 h-3 text-emerald-600 shrink-0" />
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {item.date} • {item.isOnline ? 'Online' : item.location}
                            </div>
                          </div>
                          <span
                            className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                              item.fee === 0
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {item.fee === 0 ? 'Free' : `Rp ${(item.fee / 1000).toFixed(0)}k`}
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                )}

                {/* Organizations Section */}
                {suggestions.organizations.length > 0 && (
                  <div className="py-1.5">
                    <div className="px-3 py-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      <span className="flex items-center gap-1.5">
                        <Building2 className="w-3 h-3 text-emerald-600" />
                        Organizations ({suggestions.organizations.length})
                      </span>
                    </div>
                    {suggestions.organizations.slice(0, 2).map((item) => {
                      const flatIndex = flatSuggestions.findIndex((f) => f.id === `org-${item.id}`);
                      const isSelected = selectedIndex === flatIndex;
                      return (
                        <Link
                          key={item.id}
                          href={`/org/${item.slug || item.id}`}
                          onClick={() => setIsDropdownOpen(false)}
                          className={`flex items-center gap-2.5 px-3 py-2 text-left transition-colors ${
                            isSelected ? 'bg-emerald-50 text-emerald-950' : 'hover:bg-slate-50'
                          }`}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={item.logo}
                            alt=""
                            className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1 text-xs font-medium text-slate-900 truncate">
                              <span className="truncate">{item.name}</span>
                              {item.verifiedStatus === 'VERIFIED' && (
                                <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {item.category} • {item.memberCount} members
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}

                {/* Campaigns Section */}
                {(suggestions.campaigns || []).length > 0 && (
                  <div className="py-1.5">
                    <div className="px-3 py-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      <span className="flex items-center gap-1.5">
                        <HeartHandshake className="w-3 h-3 text-amber-600" />
                        Campaigns ({(suggestions.campaigns || []).length})
                      </span>
                    </div>
                    {(suggestions.campaigns || []).slice(0, 2).map((item) => {
                      const flatIndex = flatSuggestions.findIndex((f) => f.id === `campaign-${item.id}`);
                      const isSelected = selectedIndex === flatIndex;
                      return (
                        <Link
                          key={item.id}
                          href={`/fundraising/${item.id}`}
                          onClick={() => setIsDropdownOpen(false)}
                          className={`flex items-center gap-2.5 px-3 py-2 text-left transition-colors ${
                            isSelected ? 'bg-amber-50 text-amber-950' : 'hover:bg-slate-50'
                          }`}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={item.organizationLogo}
                            alt=""
                            className="w-8 h-8 rounded-md object-cover border border-slate-200 shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-medium text-slate-900 truncate">
                              {item.title}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {item.organizationName} • Rp {(item.currentAmount / 1000000).toFixed(1)}M / {(item.targetAmount / 1000000).toFixed(1)}M
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}

                {/* People Section */}
                {suggestions.people.length > 0 && (
                  <div className="py-1.5">
                    <div className="px-3 py-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      <span className="flex items-center gap-1.5">
                        <User className="w-3 h-3 text-purple-600" />
                        People ({suggestions.people.length})
                      </span>
                    </div>
                    {suggestions.people.slice(0, 2).map((item) => {
                      const flatIndex = flatSuggestions.findIndex((f) => f.id === `person-${item.id}`);
                      const isSelected = selectedIndex === flatIndex;
                      return (
                        <Link
                          key={item.id}
                          href={`/profile/${item.id}`}
                          onClick={() => setIsDropdownOpen(false)}
                          className={`flex items-center gap-2.5 px-3 py-2 text-left transition-colors ${
                            isSelected ? 'bg-purple-50 text-purple-950' : 'hover:bg-slate-50'
                          }`}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={item.avatar}
                            alt=""
                            className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1 text-xs font-medium text-slate-900 truncate">
                              <span className="truncate">{item.name}</span>
                              {item.isInstitutionVerified && (
                                <CheckCircle2 className="w-3 h-3 text-purple-600 shrink-0" />
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {item.handle} • {item.roleTitle || 'Student Member'}
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}

                {/* Posts Section */}
                {suggestions.posts.length > 0 && (
                  <div className="py-1.5">
                    <div className="px-3 py-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      <span className="flex items-center gap-1.5">
                        <FileText className="w-3 h-3 text-amber-600" />
                        Posts ({suggestions.posts.length})
                      </span>
                    </div>
                    {suggestions.posts.slice(0, 2).map((item) => {
                      const flatIndex = flatSuggestions.findIndex((f) => f.id === `post-${item.id}`);
                      const isSelected = selectedIndex === flatIndex;
                      return (
                        <Link
                          key={item.id}
                          href={`/feed#post-${item.id}`}
                          onClick={() => setIsDropdownOpen(false)}
                          className={`flex items-center gap-2.5 px-3 py-2 text-left transition-colors ${
                            isSelected ? 'bg-amber-50 text-amber-950' : 'hover:bg-slate-50'
                          }`}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={item.authorAvatar}
                            alt=""
                            className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-medium text-slate-900 truncate">
                              {item.content}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              By {item.authorName} • {item.createdAt}
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}

                {/* Journals Section */}
                {suggestions.journals.length > 0 && (
                  <div className="py-1.5">
                    <div className="px-3 py-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      <span className="flex items-center gap-1.5">
                        <BookOpen className="w-3 h-3 text-rose-600" />
                        Journals ({suggestions.journals.length})
                      </span>
                    </div>
                    {suggestions.journals.slice(0, 2).map((item) => {
                      const flatIndex = flatSuggestions.findIndex((f) => f.id === `journal-${item.id}`);
                      const isSelected = selectedIndex === flatIndex;
                      return (
                        <Link
                          key={item.id}
                          href={`/journals/${item.id}`}
                          onClick={() => setIsDropdownOpen(false)}
                          className={`flex items-center gap-2.5 px-3 py-2 text-left transition-colors ${
                            isSelected ? 'bg-rose-50 text-rose-950' : 'hover:bg-slate-50'
                          }`}
                        >
                          {item.coverUrl ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={item.coverUrl}
                              alt=""
                              className="w-8 h-8 rounded-md object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-md bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                              <BookOpen className="w-4 h-4" />
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-medium text-slate-900 truncate">
                              {item.title}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {item.summary || 'Retrospective'}
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* "View all results" Footer Link */}
            <div className="p-2 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
              <span className="text-[11px] text-slate-500 pl-2">
                {totalResultsCount} matching items found
              </span>
              <button
                type="button"
                onClick={handleSearchSubmit}
                className="inline-flex items-center gap-1 px-3 py-1 text-xs font-medium text-emerald-700 hover:text-emerald-800 hover:bg-emerald-50 rounded-lg transition-colors"
              >
                <span>View all results for &ldquo;{debouncedQuery}&rdquo;</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Action Controls */}
      <div className="flex items-center space-x-3 ml-4">
        {/* AI Copilot shortcut */}
        <button
          onClick={toggleCopilot}
          className="hidden sm:inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors"
          title="Open Organice Copilot"
        >
          <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
          <span>Ask Copilot</span>
        </button>

        {/* Notifications */}
        <Link
          href="/notifications"
          className="relative p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition-colors"
          title="Notifications"
        >
          <Bell className="w-4 h-4" />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-emerald-600 rounded-full ring-2 ring-white" />
        </Link>

        {/* Messages */}
        <Link
          href="/messages"
          className="p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition-colors"
          title="Messages & Networking"
        >
          <MessageSquare className="w-4 h-4" />
        </Link>

        <div className="h-5 w-px bg-slate-200" />

        {/* Profile Avatar & Badge */}
        <Link
          href={`/profile/${activePersona.id}`}
          className="flex items-center space-x-2 pl-1 hover:opacity-90 transition-opacity"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={activePersona.avatar}
            alt={activePersona.name}
            className="w-7 h-7 rounded-full object-cover border border-slate-200"
          />
          <div className="hidden lg:block text-left">
            <span className="text-xs font-semibold text-slate-900 block leading-tight truncate max-w-[120px]">
              {activePersona.name}
            </span>
            <span className="text-[10px] text-slate-500 block leading-none">
              {activePersona.handle}
            </span>
          </div>
        </Link>
      </div>
    </header>
  );
};
