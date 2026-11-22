'use client';

import { MediaImage } from '@/components/ui/MediaImage';

// ==========================================
// src/app/tags/[slug]/page.tsx
// Dedicated Topic Hub & Taxonomy Aggregator (Requirement R5)
// ==========================================

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useOrganiceStore } from '@/lib/store';
import { normalizeTag, getTagHubContent } from '@/lib/tags';
import { TagChip } from '@/components/ui/TagChip';
import {
  Tag,
  Calendar,
  BookOpen,
  Building2,
  MessageSquare,
  Plus,
  Compass,
  MapPin,
  ShieldCheck,
  CheckCircle2,
  ChevronRight,
  Share2,
  ArrowRight,
} from 'lucide-react';

export default function TagHubPage() {
  const params = useParams();
  const rawSlug = (params?.slug as string) || '';
  const decodedSlug = decodeURIComponent(rawSlug);
  const normalizedSlug = normalizeTag(decodedSlug);

  const { events, journals, organizations, posts, customTags, activePersona, toggleTopicPreference } = useOrganiceStore();
  const isTopicFollowed = (activePersona.eventPreferences || []).some(
    (pref) => normalizeTag(pref) === normalizedSlug
  );

  const [activeTab, setActiveTab] = useState<'ALL' | 'EVENTS' | 'JOURNALS' | 'ORGS' | 'POSTS'>('ALL');
  const [copiedLink, setCopiedLink] = useState(false);

  // Compute aggregation
  const hubData = useMemo(() => {
    if (!normalizedSlug) return null;
    try {
      return getTagHubContent(normalizedSlug, { events, journals, organizations, posts });
    } catch {
      return null;
    }
  }, [normalizedSlug, events, journals, organizations, posts]);

  // Related tags suggestion
  const relatedTags = useMemo(() => {
    const list = (customTags || []).filter((t) => normalizeTag(t) !== normalizedSlug);
    if (list.length > 0) return list.slice(0, 8);
    // fallback popular tags from events
    const eventTags = new Set<string>();
    events.forEach((e) => {
      if (e.tags) e.tags.forEach((t) => {
        if (normalizeTag(t) !== normalizedSlug) eventTags.add(t);
      });
    });
    return Array.from(eventTags).slice(0, 8);
  }, [customTags, events, normalizedSlug]);

  const [shareError, setShareError] = useState('');
  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setShareError('');
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch { setShareError('Copying is unavailable. Copy this topic’s URL from the address bar.'); }
  };

  if (!normalizedSlug || !hubData) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto text-slate-500">
          <Tag className="w-6 h-6" />
        </div>
        <h1 className="text-xl font-bold text-slate-900">Topic Not Found</h1>
        <p className="text-xs text-slate-500 max-w-md mx-auto">
          The tag <span className="font-mono bg-slate-100 px-1 py-0.5 rounded text-slate-700">&ldquo;{decodedSlug}&rdquo;</span> does not contain valid alphanumeric characters or has not been registered.
        </p>
        <Link
          href="/events"
          className="inline-flex items-center space-x-1 px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-semibold hover:bg-slate-800 transition-colors"
        >
          <Compass className="w-4 h-4 mr-1" />
          <span>Explore All Events & Tags</span>
        </Link>
      </div>
    );
  }

  const {
    displayName,
    domain,
    count,
    events: matchedEvents,
    journals: matchedJournals,
    organizations: matchedOrgs,
    posts: matchedPosts,
  } = hubData;

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      {shareError && <p role="status" className="text-sm text-amber-900">{shareError}</p>}
      {/* Breadcrumb Navigation */}
      <nav className="flex items-center space-x-2 text-xs text-slate-500">
        <Link href="/feed" className="hover:text-slate-900 transition-colors">
          Home
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
        <Link href="/events" className="hover:text-slate-900 transition-colors">
          Topics
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
        <span className="font-semibold text-slate-900">#{normalizedSlug}</span>
      </nav>

      {/* Hero Banner Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 md:p-8 shadow-subtle space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-800 border border-emerald-200">
                <Tag className="w-3 h-3 text-emerald-600" />
                <span>Topic Hub</span>
              </span>
              {domain && (
                <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                  <span>{domain}</span>
                </span>
              )}
              <span className="text-xs font-semibold text-slate-500">
                {count} {count === 1 ? 'connected item' : 'connected items'}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight flex items-center space-x-2">
              <span>#{normalizedSlug}</span>
              {displayName && displayName.toLowerCase() !== normalizedSlug && (
                <span className="text-base sm:text-lg font-medium text-slate-500">
                  ({displayName})
                </span>
              )}
            </h1>

            <p className="text-xs sm:text-sm text-slate-600 max-w-2xl leading-relaxed">
              Unified cross-platform stream aggregating upcoming collegiate events, verified student organizations, retrospective journals, and community discussions tagged with #{normalizedSlug}.
            </p>
          </div>

          {/* Quick Action Buttons */}
          <div className="flex flex-wrap items-center gap-2 self-start md:self-center">
            <button
              type="button"
              onClick={() => toggleTopicPreference(normalizedSlug)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors flex items-center space-x-1.5 ${
                isTopicFollowed
                  ? 'bg-emerald-50 text-emerald-900 border border-emerald-200 hover:bg-emerald-100'
                  : 'bg-slate-900 text-white hover:bg-slate-800'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{isTopicFollowed ? 'Following Topic' : 'Follow Topic'}</span>
            </button>
            <button
              onClick={handleShare}
              className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition-colors flex items-center space-x-1.5"
              title="Share topic URL"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{copiedLink ? 'Copied Link!' : 'Share'}</span>
            </button>
            <Link
              href={`/feed?compose=true&tag=${normalizedSlug}`}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-colors flex items-center space-x-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Post with Tag</span>
            </Link>
          </div>
        </div>

        {/* Aggregate Entity Counts Bar */}
        <div className="pt-5 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <button
            onClick={() => setActiveTab('EVENTS')}
            className={`p-3 rounded-xl border text-left transition-all ${
              activeTab === 'EVENTS'
                ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                : 'bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-700'
            }`}
          >
            <div className="flex items-center justify-between">
              <Calendar className="w-4 h-4 opacity-70" />
              <span className="font-extrabold text-base">{matchedEvents.length}</span>
            </div>
            <div className="font-medium text-[11px] mt-1">Upcoming Events</div>
          </button>

          <button
            onClick={() => setActiveTab('JOURNALS')}
            className={`p-3 rounded-xl border text-left transition-all ${
              activeTab === 'JOURNALS'
                ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                : 'bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-700'
            }`}
          >
            <div className="flex items-center justify-between">
              <BookOpen className="w-4 h-4 opacity-70" />
              <span className="font-extrabold text-base">{matchedJournals.length}</span>
            </div>
            <div className="font-medium text-[11px] mt-1">Past Journals</div>
          </button>

          <button
            onClick={() => setActiveTab('ORGS')}
            className={`p-3 rounded-xl border text-left transition-all ${
              activeTab === 'ORGS'
                ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                : 'bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-700'
            }`}
          >
            <div className="flex items-center justify-between">
              <Building2 className="w-4 h-4 opacity-70" />
              <span className="font-extrabold text-base">{matchedOrgs.length}</span>
            </div>
            <div className="font-medium text-[11px] mt-1">Organizations</div>
          </button>

          <button
            onClick={() => setActiveTab('POSTS')}
            className={`p-3 rounded-xl border text-left transition-all ${
              activeTab === 'POSTS'
                ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                : 'bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-700'
            }`}
          >
            <div className="flex items-center justify-between">
              <MessageSquare className="w-4 h-4 opacity-70" />
              <span className="font-extrabold text-base">{matchedPosts.length}</span>
            </div>
            <div className="font-medium text-[11px] mt-1">Community Posts</div>
          </button>
        </div>
      </div>

      {/* Main Tabbed Layout */}
      <div className="space-y-6">
        {/* Navigation Tabs Pill Bar */}
        <div className="flex items-center space-x-1 bg-white p-1 rounded-xl border border-slate-200 w-fit">
          <button
            onClick={() => setActiveTab('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === 'ALL'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            All Content ({count})
          </button>
          <button
            onClick={() => setActiveTab('EVENTS')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === 'EVENTS'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            Events ({matchedEvents.length})
          </button>
          <button
            onClick={() => setActiveTab('JOURNALS')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === 'JOURNALS'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            Journals ({matchedJournals.length})
          </button>
          <button
            onClick={() => setActiveTab('ORGS')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === 'ORGS'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            Organizations ({matchedOrgs.length})
          </button>
          <button
            onClick={() => setActiveTab('POSTS')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === 'POSTS'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            Posts ({matchedPosts.length})
          </button>
        </div>

        {/* Stream Content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <div className="lg:col-span-2 space-y-4">
            {count === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
                <Tag className="w-8 h-8 text-slate-300 mx-auto" />
                <h3 className="text-sm font-bold text-slate-800">No content connected yet</h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Be the first to publish an event, journal, or feed post tagged with #{normalizedSlug}.
                </p>
                <Link
                  href={`/feed?compose=true&tag=${normalizedSlug}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create First Post</span>
                </Link>
              </div>
            ) : (
              <>
                {/* Events Section */}
                {(activeTab === 'ALL' || activeTab === 'EVENTS') && matchedEvents.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Events ({matchedEvents.length})</span>
                      </h2>
                    </div>
                    {matchedEvents.map((evt) => (
                      <div
                        key={evt.id}
                        className="bg-white p-4 rounded-2xl border border-slate-200 hover:border-slate-300 shadow-subtle hover:shadow-md transition-all flex flex-col sm:flex-row gap-4 items-start"
                      >
                        { }
                        <MediaImage
                          src={evt.posterUrl}
                          alt={evt.title}
                          className="w-full sm:w-36 h-24 rounded-xl object-cover border border-slate-200 shrink-0"
                        />
                        <div className="flex-1 min-w-0 space-y-1.5">
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-100">
                              {evt.category}
                            </span>
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                              {evt.fee === 0 ? 'Free' : `Rp ${(evt.fee / 1000).toFixed(0)}k`}
                            </span>
                          </div>
                          <Link
                            href={`/events/${evt.id}`}
                            className="block text-sm font-bold text-slate-900 hover:text-emerald-700 transition-colors"
                          >
                            {evt.title}
                          </Link>
                          <p className="text-xs text-slate-500 line-clamp-1">{evt.description}</p>
                          <div className="flex items-center gap-3 text-[11px] text-slate-400">
                            <span>{evt.date}</span>
                            <span>•</span>
                            <span>{evt.isOnline ? 'Online' : evt.location}</span>
                            <span>•</span>
                            <span>{evt.organizerName}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Journals Section */}
                {(activeTab === 'ALL' || activeTab === 'JOURNALS') && matchedJournals.length > 0 && (
                  <div className="space-y-3">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                      <BookOpen className="w-3.5 h-3.5 text-rose-600" />
                      <span>Retrospective Journals ({matchedJournals.length})</span>
                    </h2>
                    {matchedJournals.map((j) => (
                      <div
                        key={j.id}
                        className="bg-white p-4 rounded-2xl border border-slate-200 hover:border-slate-300 shadow-subtle hover:shadow-md transition-all flex flex-col sm:flex-row gap-4 items-start"
                      >
                        {j.coverUrl ? (

                          <MediaImage
                            src={j.coverUrl}
                            alt={j.title}
                            className="w-full sm:w-36 h-24 rounded-xl object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="w-full sm:w-36 h-24 rounded-xl bg-rose-50 text-rose-700 border border-rose-100 flex items-center justify-center shrink-0">
                            <BookOpen className="w-6 h-6" />
                          </div>
                        )}
                        <div className="flex-1 min-w-0 space-y-1.5">
                          <Link
                            href={`/journals/${j.id}`}
                            className="block text-sm font-bold text-slate-900 hover:text-rose-700 transition-colors"
                          >
                            {j.title}
                          </Link>
                          <p className="text-xs text-slate-500 line-clamp-2">
                            {j.summary || 'Retrospective and lessons learned documentation.'}
                          </p>
                          <div className="text-[11px] text-slate-400">
                            Published on {j.publishedAt}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Organizations Section */}
                {(activeTab === 'ALL' || activeTab === 'ORGS') && matchedOrgs.length > 0 && (
                  <div className="space-y-3">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-sky-600" />
                      <span>Student Organizations ({matchedOrgs.length})</span>
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {matchedOrgs.map((org) => (
                        <div
                          key={org.id}
                          className="bg-white p-4 rounded-2xl border border-slate-200 hover:border-slate-300 shadow-subtle transition-all space-y-2"
                        >
                          <div className="flex items-center gap-3">
                            { }
                            <MediaImage
                              src={org.logo}
                              alt={org.name}
                              className="w-10 h-10 rounded-xl object-cover border border-slate-200 shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <Link
                                href={`/org/${org.slug || org.id}`}
                                className="text-xs font-bold text-slate-900 hover:text-sky-700 transition-colors truncate block"
                              >
                                {org.name}
                              </Link>
                              <div className="text-[10px] text-slate-400">{org.category}</div>
                            </div>
                          </div>
                          <p className="text-[11px] text-slate-500 line-clamp-2">{org.mission}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Posts Section */}
                {(activeTab === 'ALL' || activeTab === 'POSTS') && matchedPosts.length > 0 && (
                  <div className="space-y-3">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                      <MessageSquare className="w-3.5 h-3.5 text-amber-600" />
                      <span>Community Posts ({matchedPosts.length})</span>
                    </h2>
                    {matchedPosts.map((post) => (
                      <div
                        key={post.id}
                        className="bg-white p-4 rounded-2xl border border-slate-200 hover:border-slate-300 shadow-subtle transition-all space-y-2"
                      >
                        <div className="flex items-center gap-2.5">
                          { }
                          <MediaImage
                            src={post.authorAvatar}
                            alt={post.authorName}
                            className="w-7 h-7 rounded-full object-cover border border-slate-200"
                          />
                          <div>
                            <span className="text-xs font-bold text-slate-900 block leading-tight">
                              {post.authorName}
                            </span>
                            <span className="text-[10px] text-slate-400">{post.createdAt}</span>
                          </div>
                        </div>
                        <p className="text-xs text-slate-800 whitespace-pre-line leading-relaxed">
                          {post.content}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Right Sidebar: Topic Stats & Related Tags */}
          <aside className="space-y-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-subtle space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                About this Topic
              </h3>
              <div className="text-xs text-slate-600 space-y-2">
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-400">Canonical Slug</span>
                  <span className="font-mono font-medium text-slate-800">#{normalizedSlug}</span>
                </div>
                {domain && (
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-400">Primary Domain</span>
                    <span className="font-medium text-slate-800">{domain}</span>
                  </div>
                )}
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-400">Total Mentions</span>
                  <span className="font-bold text-emerald-700">{count}</span>
                </div>
              </div>
            </div>

            {/* Related Topics */}
            {relatedTags.length > 0 && (
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-subtle space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                  Related Topics
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {relatedTags.map((tag) => (
                    <TagChip key={tag} tag={tag} size="xs" />
                  ))}
                </div>
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
