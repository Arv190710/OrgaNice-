'use client';

import { MediaImage } from '@/components/ui/MediaImage';

import React, { useState, useRef, useMemo, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useOrganiceStore } from '@/lib/store';
import {
  Compass,
  MessageCircle,
  Share2,
  Bookmark,
  ShieldCheck,
  Send,
  Image as ImageIcon,
  Calendar,
  ArrowRight,
  Building2,
  Plus,
  MoreHorizontal,
  Edit2,
  Trash2,
  EyeOff,
  Globe,
  ThumbsUp,
  MapPin,
  Tag,
  X,
  Lock,
  TrendingUp,
} from 'lucide-react';
import { PostItem } from '@/lib/types';
import { FileUpload } from '@/components/ui/FileUpload';
import { UpcomingEvents } from '@/components/events/UpcomingEvents';
import { HypeSlidingDashboard } from '@/components/feed/HypeSlidingDashboard';
import { ContextInspector } from '@/components/layout/ContextInspector';
import { getSpotlightBanner } from '@/lib/adapters/workspace';
import { POST_LEDGER_PROOFS, computeDeterministicProofHash } from '@/lib/seed-fixtures';
import { TagChip } from '@/components/ui/TagChip';
import { normalizeTag, extractHashtags } from '@/lib/tags';
import { engagementCount } from '@/lib/demo-engagement';
import { canPublishAsOrganization, isOrganizationFollowedBy } from '@/lib/relationships';
import { canViewPost, isFollowedPost, postTimestamp, rankFeed, FeedContext } from '@/lib/ranking/rankFeed';
import { useCurrentTime } from '@/components/layout/Clock';
import { useLocationHash } from '@/lib/useLocationHash';

export default function DemoFeed() {
  const identity = useOrganiceStore((state) => state.activePersona.id);
  const ready = useOrganiceStore((state) => state._hasHydrated);
  if (!ready) return <p className="p-8 text-sm text-slate-600" role="status">Loading your community feed…</p>;
  return <FeedContent key={identity} />;
}

function FeedContent() {
  const now = useCurrentTime();
  const hash = useLocationHash();
  const {
    activePersona,
    posts,
    createPost,
    editPost,
    deletePost,
    likePost,
    sharePost,
    incrementPostViews,
    addComment,
    bookmarkPost,
    bookmarkedPostIds,
    organizations,
    events,
    campaigns,
    memberships,
    connections,
    follows,
    userFollows,
    followOrganization,
    unfollowOrganization,
    customTags,
    addCustomTag,
    toggleTopicPreference,
    toggleCopilot,
  } = useOrganiceStore();
  const spotlight = getSpotlightBanner('demo');

  const [activeTab, setActiveTab] = useState<'FOR_YOU' | 'FOLLOWING' | 'EVENTS' | 'COLLAB'>('FOR_YOU');
  const [selectedOrgFilter, setSelectedOrgFilter] = useState<string | null>(null);
  const [activeTagFilter, setActiveTagFilter] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    if (params.get('compose') === 'true') return null;
    const urlTag = params.get('tag');
    return urlTag ? normalizeTag(urlTag) || null : null;
  });

  // Composer State
  const [composerOpen, setComposerOpen] = useState<boolean | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    return params.get('compose') === 'true' ? true : null;
  });
  const composerExpanded = composerOpen ?? hash === '#compose';
  const [composerText, setComposerText] = useState('');
  const [composerType, setComposerType] = useState<PostItem['type']>('ANNOUNCEMENT');
  const [audience, setAudience] = useState<'CAMPUS' | 'CONNECTIONS' | 'MEMBERS'>('CAMPUS');
  const [postAsOrg, setPostAsOrg] = useState(false);
  const [attachedImageUrl, setAttachedImageUrl] = useState('');
  const [showImageInput, setShowImageInput] = useState(false);
  const [selectedEventId, setSelectedEventId] = useState('');
  const [composerTags, setComposerTags] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    const params = new URLSearchParams(window.location.search);
    if (params.get('compose') !== 'true') return [];
    const urlTag = params.get('tag');
    const norm = urlTag ? normalizeTag(urlTag) : '';
    return norm ? [norm] : [];
  });
  const [composerTagInput, setComposerTagInput] = useState('');

  // Post Actions State
  const [commentInput, setCommentInput] = useState<{ [postId: string]: string }>({});
  const [replyTarget, setReplyTarget] = useState<{ [postId: string]: { id: string; name: string } | null }>({});
  const [expandedComments, setExpandedComments] = useState<{ [postId: string]: boolean }>({});
  const [expandedText, setExpandedText] = useState<{ [postId: string]: boolean }>({});
  const [activeMenuPostId, setActiveMenuPostId] = useState<string | null>(null);
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [hiddenPostIds, setHiddenPostIds] = useState<string[]>([]);
  const [statusMessage, setStatusMessage] = useState('');
  const [visiblePostCount, setVisiblePostCount] = useState(6);
  const [publishedPostId, setPublishedPostId] = useState<string | null>(null);

  const composerTextareaRef = useRef<HTMLTextAreaElement>(null);

  const activeOrg = useMemo(() => {
    return organizations.find((organization) => canPublishAsOrganization(activePersona, memberships, organization.id));
  }, [activePersona, memberships, organizations]);

  const handlePostSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!composerText.trim()) return;
    if (audience === 'MEMBERS' && (!postAsOrg || !activeOrg)) {
      setStatusMessage('Post as an organization you manage to use a members-only audience.');
      return;
    }

    const inlineTags = extractHashtags(composerText);
    const mergedPostTags = Array.from(
      new Set([...composerTags, ...inlineTags].map((t) => normalizeTag(t)).filter(Boolean))
    );
    if (audience === 'CAMPUS') mergedPostTags.forEach((t) => addCustomTag(t));

    if (postAsOrg && activeOrg) {
      createPost({
        content: composerText,
        audience,
        authorType: 'ORGANIZATION',
        authorId: activePersona.id,
        authorName: activeOrg.name,
        authorHandle: `@${activeOrg.slug}`,
        authorAvatar: activeOrg.logo,
        authorRole: 'Official Organization',
        isVerifiedOrg: activeOrg.verifiedStatus === 'VERIFIED',
        type: selectedEventId ? 'EVENT' : composerType,
        organizationId: activeOrg.id,
        eventId: selectedEventId || undefined,
        tags: mergedPostTags.length > 0 ? mergedPostTags : undefined,
        mediaUrls: attachedImageUrl ? [attachedImageUrl] : undefined,
        isLiked: false,
        commentsCount: 0,
        sharesCount: 0,
      });
    } else {
      createPost({
        content: composerText,
        audience,
        authorType: 'PERSONAL',
        authorId: activePersona.id,
        authorName: activePersona.name,
        authorHandle: activePersona.handle,
        authorAvatar: activePersona.avatar,
        authorRole: activePersona.roleTitle,
        isVerifiedOrg: false,
        type: selectedEventId ? 'EVENT' : composerType,
        eventId: selectedEventId || undefined,
        tags: mergedPostTags.length > 0 ? mergedPostTags : undefined,
        mediaUrls: attachedImageUrl ? [attachedImageUrl] : undefined,
        isLiked: false,
        commentsCount: 0,
        sharesCount: 0,
      });
    }

    setComposerText('');
    setAttachedImageUrl('');
    setSelectedEventId('');
    setComposerTags([]);
    setComposerTagInput('');
    setShowImageInput(false);
    setComposerOpen(false);
    setStatusMessage('Post saved in this browser.');
    setPublishedPostId(useOrganiceStore.getState().posts[0]?.id || null);
    setActiveTab('FOR_YOU');
    setSelectedOrgFilter(null);
    setActiveTagFilter(null);
    setVisiblePostCount(6);
  };

  const handleEditSubmit = (postId: string) => {
    if (!editingText.trim()) return;
    editPost(postId, editingText);
    setEditingPostId(null);
    setEditingText('');
  };

  const handleCommentSubmit = (postId: string) => {
    const text = commentInput[postId];
    if (!text || !text.trim()) return;

    const target = replyTarget[postId];
    addComment(
      postId,
      target ? `@${target.name} ${text}` : text,
      {
        id: activePersona.id,
        name: activePersona.name,
        avatar: activePersona.avatar,
      },
      target?.id
    );

    setCommentInput({ ...commentInput, [postId]: '' });
    setReplyTarget({ ...replyTarget, [postId]: null });
    setExpandedComments({ ...expandedComments, [postId]: true });
  };

  const handleShare = async (postId: string) => {
    sharePost(postId);
    try {
      const url = `${window.location.origin}/feed#${postId}`;
      await navigator.clipboard.writeText(url);
      setStatusMessage('Post shared and link copied.');
    } catch {
      setStatusMessage('Post share recorded.');
    }
  };

  const handleHide = (postId: string) => {
    setActiveMenuPostId(null);
    setHiddenPostIds([...hiddenPostIds, postId]);
  };

  const focusComposer = useCallback(() => {
    setComposerOpen(true);
    setTimeout(() => {
      composerTextareaRef.current?.focus();
      composerTextareaRef.current?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }, 50);
  }, []);

  useEffect(() => {
    if (hash === '#compose') composerTextareaRef.current?.focus();
    window.addEventListener('organice:compose', focusComposer);
    return () => window.removeEventListener('organice:compose', focusComposer);
  }, [focusComposer, hash]);

  const feedContext: FeedContext = { viewer: activePersona, connections, memberships, follows, userFollows, events, campaigns, now };
  const rankedPosts = rankFeed(posts, feedContext);
  const rankingReasons = new Map(rankedPosts.map((entry) => [entry.item.id, entry.reason]));
  const orderedPosts = activeTab === 'FOR_YOU' ? rankedPosts.map((entry) => entry.item) :
    [...posts].sort((a, b) => postTimestamp(b) - postTimestamp(a));

  // Privacy applies before any tab or personalization filter.
  const filteredPosts = orderedPosts.filter((p) => {
    if (!canViewPost(p, feedContext)) return false;
    if (hiddenPostIds.includes(p.id)) return false;
    if (selectedOrgFilter && p.authorId !== selectedOrgFilter && p.authorName !== selectedOrgFilter) {
      return false;
    }
    if (activeTagFilter) {
      const normFilter = normalizeTag(activeTagFilter);
      const postTags = [
        ...(p.tags || []),
        ...extractHashtags(p.content || ''),
      ].map((t) => normalizeTag(t));
      const matchesPostTag = postTags.includes(normFilter) || p.content.toLowerCase().includes(normFilter.replace(/-/g, ' '));
      if (!matchesPostTag) return false;
    }
    if (activeTab === 'FOLLOWING') {
      return isFollowedPost(p, feedContext);
    }
    if (activeTab === 'EVENTS') return p.type === 'COMPETITION' || events.some((event) => event.id === p.eventId && event.category === 'COMPETITION');
    if (activeTab === 'COLLAB') {
      return (
        p.content.toLowerCase().includes('collaborat') ||
        p.content.toLowerCase().includes('team') ||
        p.content.includes('#hackfest') ||
        p.content.includes('#frontend')
      );
    }
    return true;
  });

  // A permalink opens its visible post even when it sits beyond the first page
  // or the current personalization filters. Private audiences still apply.
  const linkedPost = posts.find(post => `#${post.id}` === hash && canViewPost(post, feedContext));
  const linkedPostId = linkedPost?.id;
  const pinnedPost = linkedPost || posts.find(post => post.id === publishedPostId && canViewPost(post, feedContext));
  const visiblePosts = (pinnedPost ? [pinnedPost, ...filteredPosts.filter(post => post.id !== pinnedPost.id)] : filteredPosts).slice(0, visiblePostCount);
  useEffect(() => {
    if (!linkedPostId) return;
    incrementPostViews(linkedPostId);
    const frame = requestAnimationFrame(() => document.getElementById(linkedPostId)?.scrollIntoView({ block: 'start', behavior: 'instant' }));
    return () => cancelAnimationFrame(frame);
  }, [linkedPostId, incrementPostViews]);

  return (
    <div className="max-w-[1340px] mx-auto px-3 sm:px-6 py-6 pb-24 md:pb-8 lg:h-full lg:min-h-0">
      {/* 2. Two-Column Social Feed Architecture matching reference mockup */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start lg:h-full lg:min-h-0">
        {/* Center Feed Stream (8 Cols on Desktop) */}
        <section aria-label="Community post stream" tabIndex={0} className="lg:col-span-8 space-y-4 min-w-0 lg:h-full lg:overflow-y-auto lg:overscroll-contain lg:pr-2 lg:pb-4">
          {/* #1 Hype Spotlight Banner */}
          <div className="rounded-2xl border border-[rgba(4,57,39,0.12)] bg-[#EBF0EC] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#043927] px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-white">
                  <TrendingUp className="w-3 h-3 text-[#10B981]" />
                  {spotlight.badge}
                </span>
                <span className="font-mono text-[11px] font-bold tabular-nums text-[#059669]">
                  {spotlight.score}
                </span>
              </div>
              <h2 className="text-sm sm:text-base font-bold text-[#0C1712] leading-snug">
                {spotlight.title}
              </h2>
              <p className="font-mono text-[11px] tabular-nums text-[#4B5E54]">
                {spotlight.subtitle}
              </p>
            </div>
            <Link
              href={spotlight.href}
              className="btn-tactile shrink-0 rounded-full bg-[#043927] hover:bg-[#064E3B] px-4 py-2 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 shadow-2xs"
            >
              <span>{spotlight.ctaLabel}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <HypeSlidingDashboard onSelectTag={(tag) => setActiveTagFilter(tag)} />
          {statusMessage && <p role="status" className="text-sm text-[#043927] bg-[#EBF0EC] border border-[rgba(4,57,39,0.12)] p-3 rounded-xl">{statusMessage}</p>}
          {/* Quick Post Composer Card */}
          <div id="compose" className="bg-white rounded-2xl border border-[rgba(4,57,39,0.12)] p-4 shadow-2xs space-y-3">
            <div className="flex items-center space-x-3">
              { }
              <MediaImage
                src={activePersona.avatar}
                alt={activePersona.name}
                className="w-9 h-9 rounded-full object-cover ring-2 ring-emerald-500/20 shrink-0"
              />
              <button
                type="button"
                onClick={focusComposer}
                className="flex-1 bg-slate-50/80 hover:bg-slate-100 border border-slate-200/80 rounded-full px-4 py-2 text-left text-xs text-slate-500 transition-colors"
              >
                Share something with the community...
              </button>
            </div>

            {/* Expanded Composer State */}
            {composerExpanded && (
              <div className="pt-2 border-t border-slate-100 space-y-3">
                {/* Identity & Audience Switcher */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <span className="text-[11px] font-medium text-slate-600">Post as:</span>
                    <button
                      type="button"
                      disabled={!activeOrg}
                      onClick={() => setPostAsOrg(!postAsOrg)}
                      className="text-xs font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-200"
                    >
                      {postAsOrg && activeOrg ? activeOrg.name : activePersona.name}
                    </button>
                  </div>
                  <select
                    aria-label="Post audience"
                    value={audience}
                    onChange={(e) => setAudience(e.target.value as typeof audience)}
                    className="text-[11px] bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-slate-700"
                  >
                    <option value="CAMPUS">Campus Public</option>
                    <option value="CONNECTIONS">Connections Only</option>
                    <option value="MEMBERS" disabled={!postAsOrg || !activeOrg}>Members Only</option>
                  </select>
                </div>

                <textarea
                  aria-label="Post content"
                  ref={composerTextareaRef}
                  value={composerText}
                  onChange={(e) => setComposerText(e.target.value)}
                  placeholder="What is happening on campus? Share opportunities or collaborations..."
                  rows={3}
                  className="w-full bg-slate-50/70 border border-slate-200 rounded-xl p-3 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-700 resize-none"
                />

                {showImageInput && (
                  <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                    <FileUpload label="Attach a post image" accept="image/jpeg,image/png,image/webp,image/gif" maxSizeMB={5}
                      value={attachedImageUrl} onFileSelect={(dataUrl) => setAttachedImageUrl(dataUrl)} onRemove={() => setAttachedImageUrl('')} />
                  </div>
                )}

                {composerType === 'EVENT' && (
                  <div className="p-2.5 bg-emerald-50/50 rounded-xl border border-emerald-200/80 space-y-1.5">
                    <label className="block text-[11px] font-semibold text-emerald-950">
                      Link a Campus Event (optional)
                    </label>
                    <select
                      aria-label="Link campus event"
                      value={selectedEventId}
                      onChange={(e) => setSelectedEventId(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-800"
                    >
                      <option value="">Select an event to feature...</option>
                      {events.map((evt) => (
                        <option key={evt.id} value={evt.id}>
                          {evt.title} ({evt.date})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Composer Tag Picker */}
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {composerTags.map((tag) => (
                      <TagChip
                        key={tag}
                        tag={tag}
                        size="xs"
                        onRemove={(removed) =>
                          setComposerTags((prev) => prev.filter((t) => normalizeTag(t) !== removed))
                        }
                      />
                    ))}
                    <div className="inline-flex items-center gap-1">
                      <input
                        type="text"
                        aria-label="Add topic tag"
                        value={composerTagInput}
                        onChange={(e) => setComposerTagInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ',') {
                            e.preventDefault();
                            const norm = normalizeTag(composerTagInput);
                            if (norm && !composerTags.includes(norm)) {
                              setComposerTags([...composerTags, norm]);
                            }
                            setComposerTagInput('');
                          }
                        }}
                        placeholder="+ Add #tag..."
                        className="bg-slate-50 border border-slate-200 rounded-full px-2.5 py-1 text-[11px] text-slate-800 w-28 focus:outline-none focus:border-emerald-600"
                      />
                      {composerTagInput.trim() && (
                        <button
                          type="button"
                          onClick={() => {
                            const norm = normalizeTag(composerTagInput);
                            if (norm && !composerTags.includes(norm)) {
                              setComposerTags([...composerTags, norm]);
                            }
                            setComposerTagInput('');
                          }}
                          className="px-2 py-0.5 rounded-full bg-emerald-950 text-white text-[10px] font-semibold"
                        >
                          Add
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Quick Action Triggers Row */}
            <div className="flex items-center justify-between pt-1">
              <div className="flex items-center space-x-3 text-slate-600 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => {
                    setComposerOpen(true);
                    setShowImageInput(!showImageInput);
                  }}
                  className="flex items-center space-x-1.5 hover:text-emerald-700 transition-colors"
                >
                  <ImageIcon className="w-4 h-4 text-emerald-600" />
                  <span>Photo</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setComposerOpen(true);
                    setComposerType('EVENT');
                  }}
                  className="flex items-center space-x-1.5 hover:text-emerald-700 transition-colors"
                >
                  <Calendar className="w-4 h-4 text-emerald-600" />
                  <span>Event</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setComposerOpen(true);
                    setComposerType('ANNOUNCEMENT');
                  }}
                  className="flex items-center space-x-1.5 hover:text-emerald-700 transition-colors"
                >
                  <Send className="w-4 h-4 text-emerald-600" />
                  <span>Announcement</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => handlePostSubmit()}
                disabled={!composerText.trim()}
                className="px-5 py-1.5 bg-emerald-950 hover:bg-emerald-900 disabled:opacity-40 text-white rounded-full text-xs font-semibold shadow-xs transition-all active:scale-95"
              >
                Post
              </button>
            </div>
          </div>

          {/* Feed Filter Chips */}
          <div className="flex items-center space-x-2 overflow-x-auto pb-1 scrollbar-thin">
            <button
              onClick={() => { setActiveTab('FOR_YOU'); setVisiblePostCount(6); }}
              className={`btn-tactile px-3.5 py-1.5 rounded-full text-xs font-semibold ${
                activeTab === 'FOR_YOU'
                  ? 'bg-[#043927] text-white shadow-2xs'
                  : 'bg-white border border-[rgba(4,57,39,0.12)] text-[#4B5E54] hover:bg-[#EBF0EC] hover:text-[#0C1712]'
              }`}
            >
              For You
            </button>
            <button
              onClick={() => { setActiveTab('FOLLOWING'); setVisiblePostCount(6); }}
              className={`btn-tactile px-3.5 py-1.5 rounded-full text-xs font-semibold ${
                activeTab === 'FOLLOWING'
                  ? 'bg-[#043927] text-white shadow-2xs'
                  : 'bg-white border border-[rgba(4,57,39,0.12)] text-[#4B5E54] hover:bg-[#EBF0EC] hover:text-[#0C1712]'
              }`}
            >
              Following
            </button>
            <button
              onClick={() => { setActiveTab('EVENTS'); setVisiblePostCount(6); }}
              className={`btn-tactile px-3.5 py-1.5 rounded-full text-xs font-semibold ${
                activeTab === 'EVENTS'
                  ? 'bg-[#043927] text-white shadow-2xs'
                  : 'bg-white border border-[rgba(4,57,39,0.12)] text-[#4B5E54] hover:bg-[#EBF0EC] hover:text-[#0C1712]'
              }`}
            >
              Competitions
            </button>
            <button
              onClick={() => { setActiveTab('COLLAB'); setVisiblePostCount(6); }}
              className={`btn-tactile px-3.5 py-1.5 rounded-full text-xs font-semibold ${
                activeTab === 'COLLAB'
                  ? 'bg-[#059669] text-white shadow-2xs'
                  : 'bg-white border border-[rgba(4,57,39,0.12)] text-[#4B5E54] hover:bg-[#EBF0EC] hover:text-[#0C1712]'
              }`}
            >
              Team Finder
            </button>

            {['climate-tech', 'bounties'].map((editorialTag) => {
              const isSelected = activeTagFilter === editorialTag;
              return (
                <button
                  key={editorialTag}
                  type="button"
                  onClick={() => setActiveTagFilter(isSelected ? null : editorialTag)}
                  className={`btn-tactile px-3 py-1.5 rounded-full font-mono text-xs font-semibold whitespace-nowrap ${
                    isSelected
                      ? 'bg-[#043927] text-white shadow-2xs'
                      : 'bg-[#EBF0EC] border border-[rgba(4,57,39,0.12)] text-[#043927] hover:bg-[#dce5de]'
                  }`}
                >
                  #{editorialTag}
                </button>
              );
            })}

            {Array.from(
              new Set(
                [...(activePersona.eventPreferences || []), ...(customTags || []).slice(0, 5)]
                  .map((t) => normalizeTag(t))
                  .filter(Boolean)
              )
            )
              .slice(0, 5)
              .map((tag) => {
                const isSelected = activeTagFilter === tag;
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setActiveTagFilter(isSelected ? null : tag)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
                      isSelected
                        ? 'bg-emerald-950 text-white shadow-xs'
                        : 'bg-emerald-50/70 border border-emerald-200/80 text-emerald-900 hover:bg-emerald-100/70'
                    }`}
                  >
                    #{tag}
                  </button>
                );
              })}
          </div>

          {activeTagFilter && (
            <div className="bg-emerald-50/80 border border-emerald-200 rounded-xl px-3.5 py-2 flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-emerald-950 font-medium">
                <Tag className="w-3.5 h-3.5 text-emerald-700" />
                <span>Filtering posts by tag:</span>
                <span className="font-bold">#{normalizeTag(activeTagFilter)}</span>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => toggleTopicPreference(activeTagFilter)}
                  className="font-semibold text-emerald-800 hover:underline"
                >
                  {(activePersona.eventPreferences || []).some(
                    (p) => normalizeTag(p) === normalizeTag(activeTagFilter)
                  )
                    ? '✓ Following Topic'
                    : '+ Follow Topic'}
                </button>
                <Link
                  href={`/tags/${normalizeTag(activeTagFilter)}`}
                  className="font-semibold text-emerald-800 hover:underline"
                >
                  Topic Hub →
                </Link>
                <button
                  type="button"
                  onClick={() => setActiveTagFilter(null)}
                  className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 font-semibold"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
              </div>
            </div>
          )}

          {/* Posts Feed Stream */}
          <div className="space-y-4">
            {visiblePosts.map((post) => {
              const linkedEvent = events.find((event) => event.id === post.eventId);
              const isBookmarked = bookmarkedPostIds.includes(post.id) || post.isBookmarked;
              const isCommentsOpen = expandedComments[post.id] ?? false;
              const isTextExpanded = expandedText[post.id] ?? false;
              const isLongText = post.content.length > 220;
              const isAuthorOrAdmin =
                post.authorId === activePersona.id ||
                (post.organizationId && activePersona.organizationId === post.organizationId) ||
                activePersona.role === 'PLATFORM_ADMIN';

              return (
                <div
                  key={post.id}
                  id={post.id}
                  data-post-id={post.id}
                  className="bg-white rounded-2xl border border-slate-200/80 shadow-subtle overflow-hidden transition-all hover:border-slate-300 relative space-y-3 p-4"
                >
                  {/* Author Header */}
                  <div className="flex items-start justify-between">
                    <div className="flex items-center space-x-3">
                      <Link href={`/profile/${post.authorId}`}>
                        { }
                        <MediaImage
                          src={post.authorAvatar}
                          alt={post.authorName}
                          className="w-10 h-10 rounded-full object-cover ring-2 ring-emerald-500/20"
                        />
                      </Link>
                      <div>
                        <div className="flex items-center space-x-1.5 flex-wrap">
                          <Link
                            href={`/profile/${post.authorId}`}
                            className="text-sm font-bold text-slate-900 hover:text-emerald-800 transition-colors"
                          >
                            {post.authorName}
                          </Link>
                          {post.isVerifiedOrg && (
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          )}
                        </div>
                        <p className="mt-1 break-words text-xs text-slate-600">{post.authorHandle} · {post.authorRole}</p>
                        <p className="text-xs text-slate-600 flex flex-wrap items-center gap-1 mt-0.5">
                          <span>{post.createdAt}</span>
                          <span>•</span>
                          <span>{post.audience === 'CONNECTIONS' ? 'Connections only' : post.audience === 'MEMBERS' ? 'Organization members' : 'Public'}</span>
                          <Globe className="w-3 h-3 text-slate-400 ml-0.5" />
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      aria-label={`Post actions by ${post.authorName}`}
                      aria-expanded={activeMenuPostId === post.id}
                      onClick={() =>
                        setActiveMenuPostId(activeMenuPostId === post.id ? null : post.id)
                      }
                      className="min-h-11 min-w-11 flex items-center justify-center rounded-full text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors"
                    >
                      <MoreHorizontal className="w-4 h-4" />
                    </button>
                  </div>

                  {activeTab === 'FOR_YOU' && <p className="text-xs text-slate-600">{rankingReasons.get(post.id)}</p>}

                  {/* Dropdown Options if open */}
                  {activeMenuPostId === post.id && (
                    <div className="absolute right-4 top-12 w-44 bg-white rounded-xl shadow-lg border border-slate-200 py-1 z-30 text-xs">
                      <button
                        onClick={() => {
                          handleShare(post.id);
                          setActiveMenuPostId(null);
                        }}
                        className="w-full px-3 py-1.5 text-left text-slate-700 hover:bg-slate-50 flex items-center space-x-2"
                      >
                        <Share2 className="w-3.5 h-3.5 text-slate-400" />
                        <span>Copy Link</span>
                      </button>
                      {isAuthorOrAdmin && (
                        <>
                          <button
                            onClick={() => {
                              setEditingPostId(post.id);
                              setEditingText(post.content);
                              setActiveMenuPostId(null);
                            }}
                            className="w-full px-3 py-1.5 text-left text-slate-700 hover:bg-slate-50 flex items-center space-x-2"
                          >
                            <Edit2 className="w-3.5 h-3.5 text-slate-400" />
                            <span>Edit Post</span>
                          </button>
                          <button
                            onClick={() => {
                              deletePost(post.id);
                              setActiveMenuPostId(null);
                            }}
                            className="w-full px-3 py-1.5 text-left text-rose-600 hover:bg-rose-50 flex items-center space-x-2"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                            <span>Delete Post</span>
                          </button>
                        </>
                      )}
                      <button
                        onClick={() => handleHide(post.id)}
                        className="w-full px-3 py-1.5 text-left text-slate-600 hover:bg-slate-50 flex items-center space-x-2"
                      >
                        <EyeOff className="w-3.5 h-3.5 text-slate-400" />
                        <span>Hide from Feed</span>
                      </button>
                    </div>
                  )}

                  {/* Post Content or Inline Editor */}
                  {editingPostId === post.id ? (
                    <div className="space-y-2 pt-1">
                      <textarea
                        value={editingText}
                        onChange={(e) => setEditingText(e.target.value)}
                        rows={3}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs text-slate-900 focus:outline-none focus:border-emerald-700"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingPostId(null)}
                          className="px-3 py-1 rounded-full text-xs text-slate-600 hover:bg-slate-100"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEditSubmit(post.id)}
                          className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-950 text-white"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <p className="text-xs text-slate-800 leading-relaxed whitespace-pre-line">
                        {isLongText && !isTextExpanded
                          ? `${post.content.slice(0, 220)}...`
                          : post.content}
                      </p>
                      {isLongText && (
                        <button
                          onClick={() =>
                            setExpandedText({
                              ...expandedText,
                              [post.id]: !isTextExpanded,
                            })
                          }
                          className="text-[11px] font-semibold text-emerald-800 hover:underline"
                        >
                          {isTextExpanded ? 'See less' : 'See more'}
                        </button>
                      )}
                      {/* Post Topic Tags */}
                      {(() => {
                        const postTags = Array.from(
                          new Set(
                            [...(post.tags || []), ...extractHashtags(post.content || '')]
                              .map((t) => normalizeTag(t))
                              .filter(Boolean)
                          )
                        );
                        if (postTags.length === 0) return null;
                        return (
                          <div className="flex flex-wrap items-center gap-1.5 pt-1">
                            {postTags.map((tag) => (
                              <TagChip
                                key={tag}
                                tag={tag}
                                size="xs"
                                active={activeTagFilter === tag}
                                onClick={(slug) =>
                                  setActiveTagFilter(activeTagFilter === slug ? null : slug)
                                }
                              />
                            ))}
                          </div>
                        );
                      })()}
                    </div>
                  )}

                  {/* High-Fidelity Attached Event Card (Exact Match to Reference Mockup) */}
                  {post.eventId && linkedEvent && (
                    <div className="rounded-2xl overflow-hidden relative shadow-xs group">
                      {/* Background Photo */}
                      <div className="h-44 sm:h-52 w-full relative">
                        { }
                        <MediaImage
                          src={linkedEvent?.posterUrl || post.mediaUrls?.[0]}
                          alt={linkedEvent?.title || 'Event poster'}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        {/* Dark Gradient Overlay */}
                        <div className="absolute inset-0 bg-gradient-to-t from-emerald-950/95 via-emerald-950/60 to-transparent" />
                      </div>

                      {/* Content Overlay */}
                      <div className="absolute inset-0 p-4 sm:p-5 flex flex-col justify-between text-white z-10">
                        <div>
                          <span className="inline-block bg-emerald-600/90 text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                            EVENT
                          </span>
                        </div>

                        <div className="space-y-2">
                          <h4 className="text-base sm:text-lg font-bold tracking-tight text-white leading-snug">
                            {linkedEvent?.title || 'Event details unavailable'}
                          </h4>

                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                            <div className="text-[11px] text-emerald-100 space-y-0.5">
                              <p className="flex items-center space-x-1">
                                <Calendar className="w-3.5 h-3.5 text-emerald-300" />
                                <span>{linkedEvent?.date} · {linkedEvent?.time}</span>
                              </p>
                              <p className="flex items-center space-x-1 text-emerald-200">
                                <MapPin className="w-3.5 h-3.5 text-emerald-300" />
                                <span>{linkedEvent?.location}</span>
                              </p>
                            </div>

                            <Link
                              href={`/events/${post.eventId}`}
                              className="self-start sm:self-auto px-4 py-2 bg-white hover:bg-slate-100 text-slate-900 rounded-full text-xs font-bold shadow-md transition-all active:scale-95 inline-flex items-center space-x-1"
                            >
                              <span>Register Now</span>
                              <span>→</span>
                            </Link>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Standard Image Attachment */}
                  {post.mediaUrls && post.mediaUrls.length > 0 && !post.eventId && (
                    <div className="rounded-xl overflow-hidden border border-slate-200 max-h-80">
                      { }
                      <MediaImage
                        src={post.mediaUrls[0]}
                        alt="Attachment"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}

                  {/* Embedded Cryptographic Ledger Card for Verified Organizations */}
                  {(post.isVerifiedOrg || post.authorType === 'ORGANIZATION') && (() => {
                    const orgProof = post.organizationId ? POST_LEDGER_PROOFS[post.organizationId] : undefined;
                    const fallbackDigest = computeDeterministicProofHash(post.id);
                    const proofHash = orgProof?.proofHash ?? `SHA-256: ${fallbackDigest.shortHash}`;
                    const trackSummary = orgProof?.trackSummary ?? 'Track 1 & 2 Synced · 0 Discrepancies';
                    const amountLabel = orgProof?.amountLabel ?? 'Rp 25,000,000';
                    return (
                      <div className="rounded-xl border border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold tabular-nums text-[#043927]">
                            <Lock className="w-3.5 h-3.5 text-[#059669] shrink-0" />
                            <span>{proofHash} · Status: Escrow Verified</span>
                          </div>
                          <p className="font-mono text-[11px] tabular-nums text-[#4B5E54] truncate">
                            {amountLabel} Audited · {trackSummary}
                          </p>
                        </div>
                        <Link
                          href="/dashboard/finance"
                          className="shrink-0 font-mono text-[11px] font-bold text-[#059669] hover:text-[#043927] hover:underline"
                        >
                          Verify Receipt →
                        </Link>
                      </div>
                    );
                  })()}

                  {/* Engagement Counts Bar */}
                  <div className="flex items-center justify-between text-[11px] text-[#4B5E54] pt-1 border-t border-[rgba(4,57,39,0.12)]">
                    <div className="flex items-center space-x-1">
                      <span className="w-4 h-4 rounded-full bg-blue-600 text-white flex items-center justify-center text-[9px]">
                        👍
                      </span>
                      <span className="w-4 h-4 rounded-full bg-rose-500 text-white flex items-center justify-center text-[9px] -ml-1.5">
                        ❤️
                      </span>
                      <span className="pl-1 font-semibold text-slate-700">{engagementCount(post.likes)}</span>
                    </div>
                    <div className="space-x-2 text-slate-500">
                      <span>{engagementCount(post.commentsCount)} comments</span>
                      <span>•</span>
                      <span>{post.sharesCount} shares</span>
                    </div>
                  </div>

                  {/* Interaction Buttons Row (Matching Reference) */}
                  <div className="grid grid-cols-4 pt-1 border-t border-slate-100 text-slate-600 text-xs font-semibold text-center">
                    <button
                      onClick={() => likePost(post.id)}
                      className={`py-1.5 rounded-lg hover:bg-slate-50 flex items-center justify-center space-x-1.5 transition-colors ${
                        post.isLiked ? 'text-blue-600 font-bold' : ''
                      }`}
                    >
                      <ThumbsUp className="w-3.5 h-3.5" />
                      <span>Like</span>
                    </button>

                    <button
                      onClick={() =>
                        setExpandedComments({
                          ...expandedComments,
                          [post.id]: !isCommentsOpen,
                        })
                      }
                      className="py-1.5 rounded-lg hover:bg-slate-50 flex items-center justify-center space-x-1.5 transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Comment</span>
                    </button>

                    <button
                      onClick={() => handleShare(post.id)}
                      className="py-1.5 rounded-lg hover:bg-slate-50 flex items-center justify-center space-x-1.5 transition-colors"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Share</span>
                    </button>

                    <button
                      onClick={() => bookmarkPost(post.id)}
                      className={`py-1.5 rounded-lg hover:bg-slate-50 flex items-center justify-center space-x-1.5 transition-colors ${
                        isBookmarked ? 'text-emerald-700 font-bold' : ''
                      }`}
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                      <span>Save</span>
                    </button>
                  </div>

                  {/* Comments Expansion */}
                  {isCommentsOpen && (
                    <div className="pt-2 border-t border-slate-100 space-y-2">
                      {post.comments && post.comments.map((c) => (
                        <div key={c.id} className={`flex items-start space-x-2 text-xs ${c.parentId ? 'ml-6 border-l-2 border-emerald-100 pl-2' : ''}`}>
                          { }
                          <MediaImage
                            src={c.authorAvatar}
                            alt={c.authorName}
                            className="w-6 h-6 rounded-full object-cover shrink-0 mt-0.5"
                          />
                          <div className="bg-slate-50 rounded-xl p-2.5 flex-1 min-w-0 break-words border border-slate-100">
                            {c.parentId && <p className="mb-1 text-slate-600">Reply to {post.comments?.find(parent => parent.id === c.parentId)?.authorName || 'a comment'}</p>}
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-slate-900 block">{c.authorName}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  setReplyTarget({
                                    ...replyTarget,
                                    [post.id]: { id: c.parentId || c.id, name: c.authorName },
                                  })
                                }
                                className="text-[10px] font-semibold text-emerald-800 hover:underline"
                              >
                                Reply
                              </button>
                            </div>
                            <p className="text-slate-700 mt-0.5">{c.content}</p>
                          </div>
                        </div>
                      ))}

                      {replyTarget[post.id] && (
                        <div className="flex items-center justify-between bg-emerald-50/70 border border-emerald-200/80 rounded-lg px-2.5 py-1 text-[11px] text-emerald-900">
                          <span>Replying to <strong>@{replyTarget[post.id]?.name}</strong></span>
                          <button
                            type="button"
                            onClick={() => setReplyTarget({ ...replyTarget, [post.id]: null })}
                            className="text-slate-500 hover:text-slate-800 font-semibold"
                          >
                            Cancel
                          </button>
                        </div>
                      )}

                      {/* Add comment */}
                      <div className="flex items-center space-x-2 pt-1">
                        <input
                          type="text"
                          aria-label={`Comment on ${post.authorName}'s post`}
                          value={commentInput[post.id] || ''}
                          onChange={(e) =>
                            setCommentInput({
                              ...commentInput,
                              [post.id]: e.target.value,
                            })
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleCommentSubmit(post.id);
                          }}
                          placeholder="Write a comment..."
                          className="flex-1 bg-slate-50 border border-slate-200 rounded-full px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-emerald-700"
                        />
                        <button
                          aria-label="Send comment"
                          onClick={() => handleCommentSubmit(post.id)}
                          className="p-1.5 bg-emerald-950 text-white rounded-full text-xs"
                        >
                          <Send className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {filteredPosts.length > visiblePostCount && (
              <div className="pt-2 text-center">
                <button
                  type="button"
                  onClick={() => setVisiblePostCount((prev) => prev + 5)}
                  className="px-5 py-2 rounded-full bg-white hover:bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 shadow-2xs transition-colors"
                >
                  Load more posts
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Right Rail: Copilot & Ranking Proof, Upcoming Events, Recommended Organizations */}
        <aside aria-label="Upcoming events and recommended organizations" tabIndex={0} className="hidden lg:block lg:col-span-4 lg:h-full lg:overflow-y-auto lg:overscroll-contain space-y-5 pr-0.5">
          <ContextInspector mode="ranking" embedded onOpenCopilot={toggleCopilot} />

          {/* Upcoming Events / Competitions Card (Contains Upcoming Competitions exactly once for tests) */}
          <div className="bg-white rounded-2xl border border-[rgba(4,57,39,0.12)] p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-1.5">
                <Calendar className="w-4 h-4 text-emerald-800" />
                <h3 className="text-xs font-bold text-slate-900">
                  Upcoming Events
                </h3>
              </div>
              <Link
                href="/events"
                className="text-[11px] font-semibold text-emerald-800 hover:underline flex items-center space-x-1"
              >
                <span>See all</span>
                <span>→</span>
              </Link>
            </div>

            <UpcomingEvents events={events} />
          </div>

          {/* Recommended Organizations Card (Exact Match to Mockup) */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-subtle space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-900">
                Recommended Organizations
              </h3>
              <Link
                href="/organizations"
                className="text-[11px] font-semibold text-emerald-800 hover:underline flex items-center space-x-1"
              >
                <span>See all</span>
                <span>→</span>
              </Link>
            </div>

            <div className="space-y-3">
              {organizations.slice(0, 3).map((org) => {
                const isFollowed = isOrganizationFollowedBy(follows, activePersona.id, org.id);
                return (
                  <div
                    key={org.id}
                    className="flex items-center justify-between gap-2.5 p-1 rounded-xl hover:bg-slate-50 transition-colors"
                  >
                    <Link
                      href={`/org/${org.slug}`}
                      className="flex items-center space-x-2.5 min-w-0 flex-1"
                    >
                      { }
                      <MediaImage
                        src={org.logo}
                        alt={org.name}
                        className="w-9 h-9 rounded-xl object-cover border border-slate-200 shrink-0"
                      />
                      <div className="min-w-0">
                        <span className="text-xs font-bold text-slate-900 truncate block">
                          {org.name}
                        </span>
                        <p className="text-[10px] text-slate-500 truncate">
                          {org.category}
                        </p>
                      </div>
                    </Link>

                    <button
                      type="button"
                      onClick={() => {
                        if (isFollowed) unfollowOrganization(org.id);
                        else followOrganization(org.id);
                      }}
                      className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-colors shrink-0 ${
                        isFollowed
                          ? 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          : 'border border-slate-200 text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      {isFollowed ? 'Following' : 'Follow'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </aside>
      </div>

      {/* Mobile Sticky Bottom Navigation Dock */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 px-4 py-2 pb-5 flex items-center justify-around shadow-lg">
        <Link
          href="/feed"
          className="flex flex-col items-center text-emerald-800 group"
        >
          <Compass className="w-5 h-5" />
          <span className="text-[10px] font-bold mt-0.5">Feed</span>
          <span className="w-1 h-1 rounded-full bg-emerald-800 mt-0.5" />
        </Link>

        <Link
          href="/events"
          className="flex flex-col items-center text-slate-500 hover:text-slate-900 group"
        >
          <Calendar className="w-5 h-5" />
          <span className="text-[10px] font-medium mt-0.5">Events</span>
        </Link>

        <button
          onClick={focusComposer}
          className="w-10 h-10 -mt-4 rounded-full bg-emerald-950 text-white flex items-center justify-center shadow-md hover:bg-emerald-900 transition-transform active:scale-95"
          title="Create New Post"
        >
          <Plus className="w-5 h-5 stroke-[2.5]" />
        </button>

        <Link
          href="/organizations"
          className="flex flex-col items-center text-slate-500 hover:text-slate-900 group"
        >
          <Building2 className="w-5 h-5" />
          <span className="text-[10px] font-medium mt-0.5">Clubs</span>
        </Link>

        <Link
          href={`/profile/${activePersona.id}`}
          className="flex flex-col items-center text-slate-500 hover:text-slate-900 group"
        >
          { }
          <MediaImage
            src={activePersona.avatar}
            alt={activePersona.name}
            className="w-5 h-5 rounded-full object-cover border border-slate-200"
          />
          <span className="text-[10px] font-medium mt-0.5">Profile</span>
        </Link>
      </div>
    </div>
  );
}
