'use client';

import React, { useState, useRef } from 'react';
import Link from 'next/link';
import { useOrganiceStore } from '@/lib/store';
import {
  Compass,
  Sparkles,
  Heart,
  MessageCircle,
  Share2,
  Bookmark,
  ShieldCheck,
  Send,
  Image as ImageIcon,
  Calendar,
  HeartHandshake,
  ArrowRight,
  Building2,
  Users,
  Check,
  Plus,
  Tag,
  Search,
} from 'lucide-react';
import { PostItem } from '@/lib/types';

export default function FeedPage() {
  const {
    activePersona,
    posts,
    createPost,
    likePost,
    addComment,
    bookmarkPost,
    bookmarkedPostIds,
    events,
    organizations,
    memberships,
  } = useOrganiceStore();

  const [activeTab, setActiveTab] = useState<'FOR_YOU' | 'FOLLOWING' | 'EVENTS' | 'COLLAB'>('FOR_YOU');
  const [selectedOrgFilter, setSelectedOrgFilter] = useState<string | null>(null);
  const [composerText, setComposerText] = useState('');
  const [composerType, setComposerType] = useState<PostItem['type']>('ANNOUNCEMENT');
  const [commentInput, setCommentInput] = useState<{ [postId: string]: string }>({});
  const [expandedComments, setExpandedComments] = useState<{ [postId: string]: boolean }>({});
  const [shareToastPostId, setShareToastPostId] = useState<string | null>(null);

  const composerTextareaRef = useRef<HTMLTextAreaElement>(null);

  const handlePostSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!composerText.trim()) return;

    createPost(composerText, composerType);
    setComposerText('');
  };

  const handleCommentSubmit = (postId: string) => {
    const text = commentInput[postId];
    if (!text || !text.trim()) return;

    addComment(postId, text);
    setCommentInput({ ...commentInput, [postId]: '' });
    setExpandedComments({ ...expandedComments, [postId]: true });
  };

  const handleShare = (postId: string) => {
    if (typeof window !== 'undefined') {
      const url = `${window.location.origin}/feed#${postId}`;
      navigator.clipboard?.writeText(url);
      setShareToastPostId(postId);
      setTimeout(() => setShareToastPostId(null), 2500);
    }
  };

  const focusComposer = () => {
    composerTextareaRef.current?.focus();
    composerTextareaRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // Active user's affiliated organization IDs for following feed
  const userOrgIds = new Set(
    (memberships || [])
      .filter((m) => m.userId === activePersona.id)
      .map((m) => m.organizationId)
  );
  if (activePersona.organizationId) {
    userOrgIds.add(activePersona.organizationId);
  }

  // Filter feed based on active tab and optional organization filter
  const filteredPosts = posts.filter((p) => {
    if (selectedOrgFilter && p.authorId !== selectedOrgFilter && p.authorName !== selectedOrgFilter) {
      return false;
    }
    if (activeTab === 'FOLLOWING') {
      const isFromUserOrg = userOrgIds.has(p.authorId);
      const isFromOwnPost = p.authorId === activePersona.id;
      return isFromUserOrg || isFromOwnPost;
    }
    if (activeTab === 'EVENTS') return p.type === 'EVENT' || p.eventId;
    if (activeTab === 'COLLAB') {
      return (
        p.content.toLowerCase().includes('collaborat') ||
        p.content.toLowerCase().includes('team') ||
        p.content.includes('#hackfest') ||
        p.content.includes('#frontend') ||
        p.type === 'GENERAL' ||
        p.type === 'ANNOUNCEMENT'
      );
    }
    return true;
  });

  // Extract hashtag pills from post text
  const extractHashtags = (text: string) => {
    const matches = text.match(/#[a-z0-9_]+/gi);
    return matches ? Array.from(new Set(matches)) : [];
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-5 pb-24 md:pb-8">
      {/* 1. Stories & Campus Circles Tray (From FigCraft Mobile Spec) */}
      <div className="mb-5 bg-white rounded-2xl border border-slate-200 p-3.5 shadow-subtle">
        <div className="flex items-center justify-between mb-2.5 px-1">
          <div className="flex items-center space-x-1.5 text-xs font-bold text-slate-900">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Campus Circles & Stories</span>
          </div>
          {selectedOrgFilter && (
            <button
              onClick={() => setSelectedOrgFilter(null)}
              className="text-[11px] font-semibold text-emerald-700 hover:underline"
            >
              Show all updates ✕
            </button>
          )}
        </div>

        <div className="flex items-center space-x-3.5 overflow-x-auto pb-1 scrollbar-thin">
          {/* Your Story (+) Button */}
          <button
            onClick={focusComposer}
            className="flex flex-col items-center flex-shrink-0 group focus:outline-none"
          >
            <div className="relative w-12 h-12 rounded-full bg-slate-50 border-2 border-dashed border-slate-300 group-hover:border-emerald-500 flex items-center justify-center transition-colors">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activePersona.avatar}
                alt={activePersona.name}
                className="w-10 h-10 rounded-full object-cover"
              />
              <div className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[10px] font-bold shadow-sm">
                <Plus className="w-3 h-3 stroke-[3]" />
              </div>
            </div>
            <span className="text-[10px] font-medium text-slate-600 mt-1.5 truncate max-w-[56px]">
              Your Story
            </span>
          </button>

          {/* Organization Story Circles with Emerald Verified Rings */}
          {organizations.map((org) => {
            const isSelected = selectedOrgFilter === org.name || selectedOrgFilter === org.id;
            return (
              <button
                key={org.id}
                onClick={() => setSelectedOrgFilter(isSelected ? null : org.name)}
                className="flex flex-col items-center flex-shrink-0 group focus:outline-none"
                title={`${org.name} (${org.verificationBadgeLabel})`}
              >
                <div
                  className={`w-12 h-12 rounded-full p-[2px] transition-all ${
                    isSelected
                      ? 'ring-2 ring-emerald-600 ring-offset-2'
                      : 'bg-gradient-to-tr from-emerald-600 to-teal-400 p-[2px] group-hover:scale-105'
                  }`}
                >
                  <div className="w-full h-full bg-white rounded-full p-0.5 flex items-center justify-center overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={org.logo}
                      alt={org.name}
                      className="w-full h-full rounded-full object-cover"
                    />
                  </div>
                </div>
                <span
                  className={`text-[10px] mt-1.5 truncate max-w-[62px] ${
                    isSelected
                      ? 'font-bold text-emerald-700'
                      : 'font-medium text-slate-700 group-hover:text-slate-900'
                  }`}
                >
                  {org.name.split(' ')[0]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Main Feed Column */}
        <div className="lg:col-span-8 space-y-4">
          {/* Segmented Filter Tabs (Section 6 Requirement) */}
          <div className="bg-white rounded-xl border border-slate-200 p-1 flex space-x-1 shadow-subtle overflow-x-auto">
            <button
              onClick={() => setActiveTab('FOR_YOU')}
              className={`flex-1 min-w-[70px] py-1.5 px-3 text-xs font-semibold rounded-lg transition-all ${
                activeTab === 'FOR_YOU'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              For You
            </button>
            <button
              onClick={() => setActiveTab('FOLLOWING')}
              className={`flex-1 min-w-[70px] py-1.5 px-3 text-xs font-semibold rounded-lg transition-all ${
                activeTab === 'FOLLOWING'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              Following
            </button>
            <button
              onClick={() => setActiveTab('EVENTS')}
              className={`flex-1 min-w-[90px] py-1.5 px-3 text-xs font-semibold rounded-lg transition-all ${
                activeTab === 'EVENTS'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              Competitions
            </button>
            <button
              onClick={() => setActiveTab('COLLAB')}
              className={`flex-1 min-w-[90px] py-1.5 px-3 text-xs font-semibold rounded-lg transition-all ${
                activeTab === 'COLLAB'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              Team Finder
            </button>
          </div>

          {/* Clean Post Composer (Section 6 Requirement) */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-subtle">
            <div className="flex items-start space-x-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activePersona.avatar}
                alt={activePersona.name}
                className="w-9 h-9 rounded-full object-cover border border-slate-200"
              />
              <div className="flex-1">
                <textarea
                  ref={composerTextareaRef}
                  value={composerText}
                  onChange={(e) => setComposerText(e.target.value)}
                  placeholder={`Share an announcement, event update, or call for collaborators, ${activePersona.name.split(' ')[0]}...`}
                  rows={2}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-emerald-500 resize-none transition-colors"
                />

                <div className="mt-2.5 flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <select
                      value={composerType}
                      onChange={(e) => setComposerType(e.target.value as any)}
                      className="text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200 rounded-lg px-2 py-1 focus:outline-none"
                    >
                      <option value="ANNOUNCEMENT">Announcement</option>
                      <option value="EVENT">Event Listing</option>
                                            <option value="RECAP">Post-Event Recap</option>
                      <option value="GENERAL">Team Finder / Peer Collab</option>
                    </select>

                    <button
                      type="button"
                      className="p-1.5 text-slate-400 hover:text-slate-600 rounded hover:bg-slate-100"
                      title="Attach Image"
                    >
                      <ImageIcon className="w-4 h-4" />
                    </button>
                  </div>

                  <button
                    onClick={handlePostSubmit}
                    disabled={!composerText.trim()}
                    className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold text-xs rounded-lg shadow-sm transition-colors flex items-center space-x-1.5"
                  >
                    <span>Post</span>
                    <Send className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Posts Feed List */}
          <div className="space-y-4">
            {filteredPosts.length === 0 ? (
              <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-500 space-y-2">
                <p className="text-sm font-semibold text-slate-800">
                  {activeTab === 'FOLLOWING'
                    ? 'No updates from followed organizations yet'
                    : 'No posts found in this category'}
                </p>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  {activeTab === 'FOLLOWING'
                    ? 'Join campus clubs or follow verified student organizations to see their announcements here.'
                    : 'Be the first to share an update with your campus network!'}
                </p>
                {activeTab === 'FOLLOWING' && (
                  <div className="pt-2">
                    <Link
                      href="/organizations"
                      className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors"
                    >
                      <span>Explore Organizations</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                )}
              </div>
            ) : (
              filteredPosts.map((post) => {
                const hashtags = extractHashtags(post.content);
                const isBookmarked = bookmarkedPostIds.includes(post.id) || post.isBookmarked;
                const isCommentsOpen = expandedComments[post.id] ?? false;

                return (
                  <div
                    key={post.id}
                    id={post.id}
                    className="bg-white rounded-xl border border-slate-200 shadow-subtle overflow-hidden transition-all hover:border-slate-300"
                  >
                    {/* Post Author Header */}
                    <div className="p-4 pb-3 flex items-start justify-between">
                      <div className="flex items-center space-x-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={post.authorAvatar}
                          alt={post.authorName}
                          className="w-10 h-10 rounded-full object-cover border border-slate-200"
                        />
                        <div>
                          <div className="flex items-center space-x-1.5 flex-wrap">
                            <span className="text-xs font-bold text-slate-900">
                              {post.authorName}
                            </span>
                            {post.isVerifiedOrg && (
                              <span
                                title="Verified Institutional Organization"
                                className="inline-flex items-center text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200"
                              >
                                <ShieldCheck className="w-3 h-3 text-emerald-600 mr-0.5" />
                                <span>Verified</span>
                              </span>
                            )}
                            <span className="text-[11px] text-slate-400">
                              {post.authorHandle}
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-500 mt-0.5">
                            {post.authorRole} • {post.createdAt}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`text-[9px] uppercase font-bold tracking-wider px-2 py-0.5 rounded ${
                          post.type === 'EVENT'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : post.type === 'CAMPAIGN'
                            ? 'bg-amber-50 text-amber-700 border border-amber-200'
                            : 'bg-slate-100 text-slate-700 border border-slate-200'
                        }`}
                      >
                        {post.type === 'GENERAL' ? 'TEAM FINDER' : post.type}
                      </span>
                    </div>

                    {/* Post Text Content */}
                    <div className="px-4 pb-3">
                      <p className="text-xs text-slate-800 leading-relaxed whitespace-pre-line">
                        {post.content}
                      </p>

                      {/* Extracted Hashtags */}
                      {hashtags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-2.5">
                          {hashtags.map((tag) => (
                            <span
                              key={tag}
                              className="text-[10px] font-medium text-emerald-700 bg-emerald-50/60 px-2 py-0.5 rounded border border-emerald-100 hover:bg-emerald-100 cursor-pointer transition-colors"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Optional Attached Media */}
                    {post.mediaUrls && post.mediaUrls.length > 0 && (
                      <div className="border-t border-b border-slate-100 bg-slate-50">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={post.mediaUrls[0]}
                          alt="Post attachment"
                          className="w-full max-h-96 object-cover"
                        />
                      </div>
                    )}

                    {/* Embedded Event Preview Card (Aligned with FigCraft) */}
                    {post.eventId && (
                      <div className="m-4 mt-1 p-3.5 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                        <div className="flex items-center space-x-3 min-w-0">
                          <div className="w-9 h-9 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center flex-shrink-0">
                            <Calendar className="w-4 h-4 text-emerald-700" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 truncate">
                              Nusantara HackFest 2026: AI for Sustainable Futures
                            </p>
                            <p className="text-[10px] text-slate-500 mt-0.5">
                              📅 Nov 14–16, 2026 • Hybrid • Free Entry • Rp 75M Prize Pool
                            </p>
                          </div>
                        </div>
                        <Link
                          href={`/events/${post.eventId}`}
                          className="ml-3 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg shadow-sm transition-colors flex items-center space-x-1 flex-shrink-0"
                        >
                          <span>Register</span>
                          <ArrowRight className="w-3 h-3" />
                        </Link>
                      </div>
                    )}

                    {/* Interactions Bar */}
                    <div className="px-4 py-2.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                      <div className="flex items-center space-x-6">
                        <button
                          onClick={() => likePost(post.id)}
                          className={`flex items-center space-x-1.5 transition-colors ${
                            post.isLiked
                              ? 'text-rose-600 font-semibold'
                              : 'hover:text-rose-600'
                          }`}
                        >
                          <Heart
                            className={`w-4 h-4 ${
                              post.isLiked ? 'fill-rose-600 text-rose-600' : ''
                            }`}
                          />
                          <span>{post.likes}</span>
                        </button>

                        <button
                          onClick={() =>
                            setExpandedComments({
                              ...expandedComments,
                              [post.id]: !isCommentsOpen,
                            })
                          }
                          className="flex items-center space-x-1.5 hover:text-slate-800 transition-colors"
                        >
                          <MessageCircle className="w-4 h-4" />
                          <span>{post.commentsCount}</span>
                        </button>

                        <button
                          onClick={() => handleShare(post.id)}
                          className="flex items-center space-x-1.5 hover:text-slate-800 transition-colors relative"
                          title="Share Post Link"
                        >
                          {shareToastPostId === post.id ? (
                            <Check className="w-4 h-4 text-emerald-600" />
                          ) : (
                            <Share2 className="w-4 h-4" />
                          )}
                          <span>{post.sharesCount}</span>
                          {shareToastPostId === post.id && (
                            <span className="absolute -top-7 left-1/2 -translate-x-1/2 bg-slate-900 text-white text-[10px] px-2 py-0.5 rounded shadow whitespace-nowrap">
                              Link copied!
                            </span>
                          )}
                        </button>
                      </div>

                      <button
                        onClick={() => bookmarkPost(post.id)}
                        className={`transition-colors ${
                          isBookmarked
                            ? 'text-emerald-600'
                            : 'text-slate-400 hover:text-slate-700'
                        }`}
                        title={isBookmarked ? 'Bookmarked' : 'Save post'}
                      >
                        <Bookmark
                          className={`w-4 h-4 ${
                            isBookmarked ? 'fill-emerald-600 text-emerald-600' : ''
                          }`}
                        />
                      </button>
                    </div>

                    {/* Comments Section */}
                    {isCommentsOpen && (
                      <div className="bg-slate-50/70 p-3.5 border-t border-slate-100 space-y-2.5">
                        {post.comments && post.comments.length > 0 && (
                          <div className="space-y-2 mb-2">
                            {post.comments.map((c) => (
                              <div key={c.id} className="flex items-start space-x-2.5 text-xs">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={c.authorAvatar}
                                  alt={c.authorName}
                                  className="w-6 h-6 rounded-full object-cover mt-0.5 border border-slate-200"
                                />
                                <div className="bg-white p-2.5 rounded-xl border border-slate-200 flex-1 shadow-xs">
                                  <div className="flex items-center justify-between mb-0.5">
                                    <span className="font-bold text-slate-900">
                                      {c.authorName}
                                    </span>
                                    <span className="text-[10px] text-slate-400">
                                      {c.createdAt}
                                    </span>
                                  </div>
                                  <p className="text-slate-700 leading-relaxed">{c.content}</p>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Add Comment Input */}
                        <div className="flex items-center space-x-2">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={activePersona.avatar}
                            alt={activePersona.name}
                            className="w-6 h-6 rounded-full object-cover border border-slate-200 hidden sm:block"
                          />
                          <input
                            type="text"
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
                            placeholder={`Write a comment as ${activePersona.name.split(' ')[0]}...`}
                            className="flex-1 bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-emerald-500 shadow-xs"
                          />
                          <button
                            onClick={() => handleCommentSubmit(post.id)}
                            disabled={!commentInput[post.id]?.trim()}
                            className="p-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg text-xs transition-colors"
                          >
                            <Send className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Recommended Panel (Desktop) */}
        <div className="hidden lg:block lg:col-span-4 space-y-5">
          {/* Upcoming Competitions Card */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-subtle">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center space-x-1.5 text-xs font-bold text-slate-900">
                <Calendar className="w-4 h-4 text-emerald-600" />
                <span>Upcoming Competitions</span>
              </div>
              <Link
                href="/events"
                className="text-[11px] font-semibold text-emerald-700 hover:underline"
              >
                All
              </Link>
            </div>

            <div className="space-y-3">
              {events.slice(0, 2).map((evt) => (
                <Link
                  key={evt.id}
                  href={`/events/${evt.id}`}
                  className="block p-2.5 rounded-lg border border-slate-100 hover:border-slate-200 hover:bg-slate-50 transition-colors"
                >
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                    {evt.category}
                  </span>
                  <p className="text-xs font-bold text-slate-900 mt-1 line-clamp-1">
                    {evt.title}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {evt.date} • {evt.fee === 0 ? 'Free' : `Rp ${evt.fee.toLocaleString()}`}
                  </p>
                </Link>
              ))}
            </div>
          </div>

          {/* Featured Verified Organizations */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-subtle">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center space-x-1.5 text-xs font-bold text-slate-900">
                <Building2 className="w-4 h-4 text-emerald-600" />
                <span>Verified Organizations</span>
              </div>
              <Link
                href="/organizations"
                className="text-[11px] font-semibold text-emerald-700 hover:underline"
              >
                Directory
              </Link>
            </div>

            <div className="space-y-3">
              {organizations.slice(0, 3).map((org) => (
                <Link
                  key={org.id}
                  href={`/org/${org.slug}`}
                  className="flex items-center space-x-2.5 p-1.5 rounded-lg hover:bg-slate-50 transition-colors"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={org.logo}
                    alt={org.name}
                    className="w-8 h-8 rounded-lg object-cover border border-slate-200"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center space-x-1">
                      <span className="text-xs font-bold text-slate-900 truncate">
                        {org.name}
                      </span>
                      {org.verifiedStatus === 'VERIFIED' && (
                        <ShieldCheck className="w-3 h-3 text-emerald-600 flex-shrink-0" />
                      )}
                    </div>
                    <p className="text-[10px] text-slate-500 truncate">
                      {org.category} • {org.memberCount} members
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>

        </div>
      </div>

      {/* Mobile Sticky Bottom Navigation Dock (Matching FigCraft Spec) */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 px-4 py-2 pb-5 flex items-center justify-around shadow-lg">
        <Link
          href="/feed"
          className="flex flex-col items-center text-emerald-600 group"
        >
          <Compass className="w-5 h-5" />
          <span className="text-[10px] font-bold mt-0.5">Feed</span>
          <span className="w-1 h-1 rounded-full bg-emerald-600 mt-0.5" />
        </Link>

        <Link
          href="/events"
          className="flex flex-col items-center text-slate-500 hover:text-slate-900 group"
        >
          <Calendar className="w-5 h-5" />
          <span className="text-[10px] font-medium mt-0.5">Events</span>
        </Link>

        {/* Center Floating Action Button (+) */}
        <button
          onClick={focusComposer}
          className="w-10 h-10 -mt-4 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-md hover:bg-emerald-700 transition-transform active:scale-95"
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
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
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
