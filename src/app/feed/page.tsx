'use client';

import React, { useState } from 'react';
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
  TrendingUp,
  Building2,
  ExternalLink,
} from 'lucide-react';
import { PostItem } from '@/lib/types';

export default function FeedPage() {
  const {
    activePersona,
    posts,
    createPost,
    likePost,
    addComment,
    events,
    campaigns,
    organizations,
  } = useOrganiceStore();

  const [activeTab, setActiveTab] = useState<'FOR_YOU' | 'FOLLOWING' | 'EVENTS' | 'CAMPAIGNS'>('FOR_YOU');
  const [composerText, setComposerText] = useState('');
  const [composerType, setComposerType] = useState<PostItem['type']>('ANNOUNCEMENT');
  const [commentInput, setCommentInput] = useState<{ [postId: string]: string }>({});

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
  };

  // Filter feed based on active tab
  const filteredPosts = posts.filter((p) => {
    if (activeTab === 'EVENTS') return p.type === 'EVENT' || p.eventId;
    if (activeTab === 'CAMPAIGNS') return p.type === 'CAMPAIGN' || p.campaignId;
    return true;
  });

  return (
    <div className="max-w-6xl mx-auto px-4 py-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Main Feed Column */}
        <div className="lg:col-span-8 space-y-5">
          {/* Recommendation Tabs (Section 6 Requirement) */}
          <div className="bg-white rounded-xl border border-slate-200 p-1 flex space-x-1 shadow-subtle">
            <button
              onClick={() => setActiveTab('FOR_YOU')}
              className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all ${
                activeTab === 'FOR_YOU'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              For You
            </button>
            <button
              onClick={() => setActiveTab('FOLLOWING')}
              className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all ${
                activeTab === 'FOLLOWING'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              Following
            </button>
            <button
              onClick={() => setActiveTab('EVENTS')}
              className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all ${
                activeTab === 'EVENTS'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              Competitions
            </button>
            <button
              onClick={() => setActiveTab('CAMPAIGNS')}
              className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all ${
                activeTab === 'CAMPAIGNS'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              Fundraising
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
                      <option value="CAMPAIGN">Fundraising Campaign</option>
                      <option value="RECAP">Post-Event Recap</option>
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
            {filteredPosts.map((post) => (
              <div
                key={post.id}
                className="bg-white rounded-xl border border-slate-200 shadow-subtle overflow-hidden"
              >
                {/* Post Author Header */}
                <div className="p-4 flex items-start justify-between">
                  <div className="flex items-center space-x-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={post.authorAvatar}
                      alt={post.authorName}
                      className="w-9 h-9 rounded-full object-cover border border-slate-200"
                    />
                    <div>
                      <div className="flex items-center space-x-1.5">
                        <span className="text-xs font-bold text-slate-900">
                          {post.authorName}
                        </span>
                        {post.isVerifiedOrg && (
                          <span
                            title="Verified Institutional Organization"
                            className="inline-flex text-emerald-600"
                          >
                            <ShieldCheck className="w-3.5 h-3.5 fill-emerald-100 text-emerald-600" />
                          </span>
                        )}
                        <span className="text-[11px] text-slate-400">
                          {post.authorHandle}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-500">{post.authorRole} • {post.createdAt}</p>
                    </div>
                  </div>

                  <span className="text-[10px] uppercase font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                    {post.type}
                  </span>
                </div>

                {/* Post Text Content */}
                <div className="px-4 pb-3">
                  <p className="text-xs text-slate-800 leading-relaxed whitespace-pre-line">
                    {post.content}
                  </p>
                </div>

                {/* Optional Attached Media */}
                {post.mediaUrls && post.mediaUrls.length > 0 && (
                  <div className="border-t border-b border-slate-100">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={post.mediaUrls[0]}
                      alt="Post attachment"
                      className="w-full max-h-96 object-cover"
                    />
                  </div>
                )}

                {/* Linked Event Preview Card */}
                {post.eventId && (
                  <div className="m-4 p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
                        <Calendar className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-900">
                          Nusantara HackFest 2026: AI for Sustainable Futures
                        </p>
                        <p className="text-[10px] text-slate-500">
                          Nov 14, 2026 • 36-hr Hackathon • Rp 75M Prize Pool
                        </p>
                      </div>
                    </div>
                    <Link
                      href={`/events/${post.eventId}`}
                      className="px-3 py-1 bg-white border border-slate-300 hover:border-emerald-500 text-slate-800 text-xs font-semibold rounded-lg shadow-sm transition-colors flex items-center space-x-1"
                    >
                      <span>Details</span>
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                )}

                {/* Linked Campaign Preview Card */}
                {post.campaignId && (
                  <div className="m-4 p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center">
                        <HeartHandshake className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-900">
                          Sponsor 10,000 Rhizophora Seedlings for Coastal Barrier
                        </p>
                        <p className="text-[10px] text-slate-500">
                          82% funded • Rp 12,300,000 raised • 142 donors
                        </p>
                      </div>
                    </div>
                    <Link
                      href={`/fundraising/${post.campaignId}`}
                      className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg shadow-sm transition-colors"
                    >
                      Support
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

                    <div className="flex items-center space-x-1.5">
                      <MessageCircle className="w-4 h-4" />
                      <span>{post.commentsCount}</span>
                    </div>

                    <button className="flex items-center space-x-1.5 hover:text-slate-800">
                      <Share2 className="w-4 h-4" />
                      <span>{post.sharesCount}</span>
                    </button>
                  </div>

                  <button className="hover:text-slate-800">
                    <Bookmark className="w-4 h-4" />
                  </button>
                </div>

                {/* Comments Section */}
                <div className="bg-slate-50/60 p-3 border-t border-slate-100 space-y-2">
                  {post.comments && post.comments.length > 0 && (
                    <div className="space-y-2 mb-2">
                      {post.comments.map((c) => (
                        <div key={c.id} className="flex items-start space-x-2 text-xs">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={c.authorAvatar}
                            alt={c.authorName}
                            className="w-5 h-5 rounded-full object-cover mt-0.5"
                          />
                          <div className="bg-white p-2 rounded-lg border border-slate-200 flex-1">
                            <span className="font-bold text-slate-900 mr-1.5">
                              {c.authorName}
                            </span>
                            <span className="text-slate-700">{c.content}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Add Comment Input */}
                  <div className="flex items-center space-x-2">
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
                      placeholder="Write a comment..."
                      className="flex-1 bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-xs text-slate-900 focus:outline-none focus:border-emerald-500"
                    />
                    <button
                      onClick={() => handleCommentSubmit(post.id)}
                      className="p-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs"
                    >
                      <Send className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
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

          {/* Active Campaigns Card */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-subtle">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center space-x-1.5 text-xs font-bold text-slate-900">
                <HeartHandshake className="w-4 h-4 text-amber-600" />
                <span>Transparent Causes</span>
              </div>
              <Link
                href="/fundraising/camp-robotics-national"
                className="text-[11px] font-semibold text-emerald-700 hover:underline"
              >
                View
              </Link>
            </div>

            {campaigns[0] && (
              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-900">
                  {campaigns[0].title}
                </p>
                <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                  <div
                    className="bg-emerald-600 h-1.5 rounded-full"
                    style={{
                      width: `${(campaigns[0].currentAmount / campaigns[0].targetAmount) * 100}%`,
                    }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>
                    Rp {campaigns[0].currentAmount.toLocaleString()} raised
                  </span>
                  <span className="font-semibold text-slate-700">
                    {Math.round((campaigns[0].currentAmount / campaigns[0].targetAmount) * 100)}%
                  </span>
                </div>
                <Link
                  href={`/fundraising/${campaigns[0].id}`}
                  className="block mt-2 w-full py-1.5 text-center bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-lg transition-colors"
                >
                  Inspect Budget & Donate
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
