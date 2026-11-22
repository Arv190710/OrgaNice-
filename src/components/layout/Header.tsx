'use client';

import { MediaImage } from '@/components/ui/MediaImage';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useOrganiceStore } from '@/lib/store';
import {
  Search,
  Bell,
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
  Sparkles,
  Tag,
  PanelRightOpen,
  PanelRightClose,
} from 'lucide-react';
import { searchGlobal, GlobalSearchSuggestions } from '@/lib/search';
import { normalizeTag } from '@/lib/tags';
import { buildNotifications, getUnreadMessageCount } from '@/lib/notifications';
import { NotificationPanel } from './NotificationPanel';

interface HeaderProps {
  onMobileMenuToggle?: () => void;
  mobileMenuOpen?: boolean;
  inspectorOpen?: boolean;
  onToggleInspector?: () => void;
}

interface FlatSuggestionItem {
  id: string;
  type: 'Tag' | 'Event' | 'Organization' | 'People' | 'Post' | 'Journal' | 'Campaign';
  title: string;
  subtitle: string;
  href: string;
  avatarUrl?: string;
  isVerified?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  onMobileMenuToggle,
  mobileMenuOpen = false,
  inspectorOpen = false,
  onToggleInspector,
}) => {
  const router = useRouter();
  const state = useOrganiceStore();
  const {
    activePersona,
    toggleCopilot,
    events,
    organizations,
    personas,
    posts,
    journals,
    campaigns,
    customTags,
  } = state;
  const notifications = buildNotifications(state);
  const readIds = state.readNotificationIds[activePersona.id] || [];
  const unreadNotifications = notifications.filter((item) => !readIds.includes(item.id)).length;
  const unreadMessages = getUnreadMessageCount(state);

  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState<number>(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // 250ms Debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Global Cmd/Ctrl + K shortcut to focus search
  useEffect(() => {
    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsNotificationsOpen(false);
        setIsDropdownOpen(false);
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  // Click-away listener
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
        setSelectedIndex(-1);
      }
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setIsNotificationsOpen(false);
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
      return { events: [], organizations: [], people: [], posts: [], journals: [], campaigns: [], tags: [] };
    }
    return searchGlobal(
      { events, organizations, personas, posts, journals, campaigns, customTags },
      debouncedQuery
    );
  }, [debouncedQuery, events, organizations, personas, posts, journals, campaigns, customTags]);

  // Flattened items for keyboard navigation (limit 2-3 per category for fast scanning)
  const flatSuggestions: FlatSuggestionItem[] = useMemo(() => {
    const list: FlatSuggestionItem[] = [];

    // Tags (top 4)
    (suggestions.tags || []).slice(0, 4).forEach((tag) => {
      list.push({
        id: `tag-${tag}`,
        type: 'Tag',
        title: `#${tag}`,
        subtitle: 'Topic Hub & Tag Filter',
        href: `/search?q=${encodeURIComponent(`#${tag}`)}&tag=${encodeURIComponent(tag)}`,
      });
    });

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
    (suggestions.tags?.length || 0) +
    suggestions.events.length +
    suggestions.organizations.length +
    (suggestions.campaigns?.length || 0) +
    suggestions.people.length +
    suggestions.posts.length +
    suggestions.journals.length;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = searchQuery.trim();
    if (raw) {
      setIsDropdownOpen(false);
      if (raw.startsWith('#') && normalizeTag(raw)) {
        const slug = normalizeTag(raw);
        router.push(`/search?q=${encodeURIComponent(raw)}&tag=${encodeURIComponent(slug)}`);
      } else {
        router.push(`/search?q=${encodeURIComponent(raw)}`);
      }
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
    <header className="sticky top-0 h-16 shrink-0 bg-[#FAFBF8]/95 backdrop-blur-md border-b border-[rgba(4,57,39,0.12)] px-4 md:px-6 flex items-center justify-between z-30">
      {/* Search Input & Live Dropdown */}
      <div ref={containerRef} className="relative flex-1 min-w-0 max-w-xl flex items-center">
        {onMobileMenuToggle && (
          <button
            aria-label="Open navigation"
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-navigation"
            onClick={onMobileMenuToggle}
            className="md:hidden min-h-11 min-w-11 mr-2 rounded-md text-[#0C1712] hover:bg-[#EBF0EC] flex items-center justify-center"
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

        <form onSubmit={handleSearchSubmit} className="relative w-full min-w-0">
          <Search className="w-4 h-4 text-[#4B5E54] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={inputRef}
            aria-label="Search events, organizations, people, posts, journals, and campaigns"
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
            placeholder="Search events, verified orgs, ledger hashes, or #tags..."
            className="w-full bg-white border border-[rgba(4,57,39,0.12)] focus:border-[#043927] rounded-xl pl-9 pr-14 py-2 text-xs text-[#0C1712] placeholder-[#4B5E54] focus:outline-none transition-editorial shadow-2xs"
          />
          {!searchQuery && (
            <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center space-x-1.5 pointer-events-none">
              <span className="hidden sm:inline-block bg-[#EBF0EC] text-[#043927] border border-[rgba(4,57,39,0.12)] text-[10px] font-mono px-1.5 py-0.5 rounded">
                ⌘K
              </span>
            </div>
          )}
          {searchQuery && (
            <button
              type="button"
              onClick={clearSearch}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 rounded-full"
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
                {/* Tags Section */}
                {suggestions.tags && suggestions.tags.length > 0 && (
                  <div className="py-2 px-3 bg-emerald-50/40">
                    <div className="py-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-emerald-800">
                      <span className="flex items-center gap-1.5">
                        <Tag className="w-3 h-3 text-emerald-600" />
                        Matching Tags ({suggestions.tags.length})
                      </span>
                      <span className="text-[10px] font-normal text-slate-400">Filter by #tag</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1 pb-0.5">
                      {suggestions.tags.slice(0, 6).map((tag) => {
                        const flatIndex = flatSuggestions.findIndex((f) => f.id === `tag-${tag}`);
                        const isSelected = selectedIndex === flatIndex;
                        return (
                          <div key={tag} className="inline-flex items-center rounded-full border border-emerald-200 bg-white overflow-hidden shadow-2xs">
                            <Link
                              href={`/search?q=${encodeURIComponent(`#${tag}`)}&tag=${encodeURIComponent(tag)}`}
                              onClick={() => setIsDropdownOpen(false)}
                              className={`px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                                isSelected
                                  ? 'bg-emerald-950 text-white'
                                  : 'text-emerald-900 hover:bg-emerald-50'
                              }`}
                            >
                              #{tag}
                            </Link>
                            <Link
                              href={`/tags/${tag}`}
                              onClick={() => setIsDropdownOpen(false)}
                              title={`Open #${tag} Topic Hub`}
                              className="px-1.5 py-1 text-[10px] font-semibold text-slate-500 hover:text-emerald-800 hover:bg-slate-100 border-l border-slate-100 transition-colors"
                            >
                              Hub →
                            </Link>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Events Section */}
                {suggestions.events.length > 0 && (
                  <div className="py-1.5">
                    <div className="px-3 py-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      <span className="flex items-center gap-1.5">
                        <Calendar className="w-3 h-3 text-brand-600" />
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
                            isSelected ? 'bg-brand-50 text-brand-950' : 'hover:bg-slate-50'
                          }`}
                        >
                          { }
                          <MediaImage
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
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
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
                        <Building2 className="w-3 h-3 text-brand-600" />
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
                            isSelected ? 'bg-brand-50 text-brand-950' : 'hover:bg-slate-50'
                          }`}
                        >
                          { }
                          <MediaImage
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
                          { }
                          <MediaImage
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
                          { }
                          <MediaImage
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
                          { }
                          <MediaImage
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

                            <MediaImage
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
                className="inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold text-brand-700 hover:text-brand-800 hover:bg-brand-50 rounded-lg transition-colors"
              >
                <span>View all results for &ldquo;{debouncedQuery}&rdquo;</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Action Controls matching high-fidelity reference */}
      <div className="flex shrink-0 items-center gap-1 sm:gap-2.5 ml-2 sm:ml-4">
        {/* Create + Deep Cypress Pill Button */}
        <Link
          href="/feed#compose"
          onClick={() => { if (window.location.pathname === '/feed') window.dispatchEvent(new Event('organice:compose')); }}
          aria-label="Create a post"
          className="btn-tactile min-h-10 min-w-10 px-2.5 sm:px-4 py-1.5 bg-[#043927] hover:bg-[#064E3B] text-white rounded-full text-xs font-semibold shadow-2xs flex items-center justify-center gap-1.5"
        >
          <span className="hidden sm:inline">Create</span>
          <span className="text-sm font-bold leading-none">+</span>
        </Link>

        {/* AI Copilot shortcut */}
        <button
          type="button"
          onClick={toggleCopilot}
          className="btn-tactile hidden xl:inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-semibold text-[#043927] bg-[#EBF0EC] border border-[rgba(4,57,39,0.12)] rounded-full hover:bg-[#dce5de]"
          title="Open Organice Copilot"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#059669]" />
          <span>Copilot</span>
        </button>

        {/* Contextual Inspector Toggle */}
        {onToggleInspector && (
          <button
            type="button"
            onClick={onToggleInspector}
            aria-pressed={inspectorOpen}
            aria-label="Toggle contextual proof inspector"
            className={`btn-tactile hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-full border ${
              inspectorOpen
                ? 'bg-[#043927] text-white border-[#043927]'
                : 'bg-white text-[#0C1712] border-[rgba(4,57,39,0.12)] hover:bg-[#EBF0EC]'
            }`}
            title="Toggle Proof & Governance Inspector"
          >
            {inspectorOpen ? (
              <PanelRightClose className="w-3.5 h-3.5" />
            ) : (
              <PanelRightOpen className="w-3.5 h-3.5 text-[#059669]" />
            )}
            <span>Inspector</span>
          </button>
        )}

        {/* Notifications (Bell with red count badge 3 and Dropdown Flyout) */}
        <div ref={notifRef} className="relative">
          <button
            type="button"
            aria-label={`Notifications${unreadNotifications ? `, ${unreadNotifications} unread` : ''}`}
            aria-expanded={isNotificationsOpen}
            onClick={() => {
              // On desktop, toggle flyout instead of immediately navigating
              if (window.innerWidth >= 640) {
                setIsNotificationsOpen((prev) => !prev);
              } else {
                router.push('/notifications');
              }
            }}
            className="relative p-2 rounded-full text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors block"
            title="Notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadNotifications > 0 && <span className="absolute top-1 right-1 min-w-4 h-4 rounded-full bg-rose-700 text-white text-xs font-bold flex items-center justify-center ring-2 ring-white">{unreadNotifications}</span>}
          </button>

          {isNotificationsOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 shadow-xl z-50" role="region" aria-label="Notification preview">
              <NotificationPanel compact onNavigate={() => setIsNotificationsOpen(false)} />
            </div>
          )}
        </div>
        {/* Messages */}
        <Link
          href="/messages"
          className="relative p-2 rounded-full text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors"
          title="Messages & Networking"
        >
          <MessageSquare className="w-4 h-4" />
          {unreadMessages > 0 && <span className="absolute top-1 right-1 min-w-4 h-4 rounded-full bg-rose-700 text-white text-xs font-bold flex items-center justify-center ring-2 ring-white">{unreadMessages}</span>}
        </Link>

        {/* Profile Avatar with clean ring */}
        <Link
          href={`/profile/${activePersona.id}`}
          className="flex items-center pl-1 hover:opacity-90 transition-opacity"
          title={`Profile: ${activePersona.name}`}
        >
          { }
          <MediaImage
            src={activePersona.avatar}
            alt={activePersona.name}
            className="w-8 h-8 rounded-full object-cover ring-2 ring-emerald-600/30 border border-white"
          />
        </Link>
      </div>
    </header>
  );
};
