'use client';

import React, { useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useOrganiceStore } from '@/lib/store';
import {
  Building2,
  ShieldCheck,
  Star,
  Users,
  Calendar,
  HeartHandshake,
  Award,
  Globe,
  Share2,
  MessageSquare,
  FileText,
  AlertCircle,
  ExternalLink,
  CheckCircle2,
  Info,
  ArrowRight,
} from 'lucide-react';

export default function OrganizationPublicProfilePage() {
  const params = useParams();
  const slug = params?.slug as string;
  const { organizations, events, campaigns, reviews, activePersona } = useOrganiceStore();

  const org =
    organizations.find((o) => o.slug === slug || o.id === slug);

  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'EVENTS' | 'CAMPAIGNS' | 'FINANCE' | 'REVIEWS'>('OVERVIEW');
  const [isFollowing, setIsFollowing] = useState(false);

  if (!org) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
          <Building2 className="w-8 h-8" />
        </div>
        <h1 className="text-xl font-bold text-slate-900">
          Organization Not Found
        </h1>
        <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
          The requested student organization or club <code className="font-mono text-slate-700 bg-slate-100 px-1 py-0.5 rounded">&ldquo;{slug}&rdquo;</code> could not be found in the directory.
        </p>
        <div className="pt-2">
          <Link
            href="/organizations"
            className="inline-flex items-center space-x-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-colors"
          >
            <span>Explore All Organizations</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    );
  }

  // Filter items by this org
  const orgEvents = events.filter((e) => e.organizerId === org.id);
  const orgCampaigns = campaigns.filter((c) => c.organizationId === org.id);
  const orgReviews = reviews.filter((r) => r.organizationId === org.id);

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      {/* Cover and Header */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-subtle">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={org.coverImage}
          alt={org.name}
          className="w-full h-44 sm:h-56 object-cover"
        />

        <div className="px-6 pb-6 pt-0 relative">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between -mt-14 mb-4 gap-4">
            <div className="flex items-end space-x-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={org.logo}
                alt={org.name}
                className="w-24 h-24 rounded-2xl object-cover border-4 border-white shadow-md bg-white"
              />
              <div className="mb-1">
                <div className="flex items-center space-x-2">
                  <h1 className="text-xl font-bold text-slate-900">{org.name}</h1>
                  {org.verifiedStatus === 'VERIFIED' && (
                    <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{org.verificationBadgeLabel}</span>
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 font-medium">{org.category} • {org.institutionAffiliation}</p>
              </div>
            </div>

            <div className="flex items-center space-x-2 self-start sm:self-end">
              <button
                onClick={() => setIsFollowing(!isFollowing)}
                className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
                  isFollowing
                    ? 'bg-slate-100 text-slate-700 border border-slate-200'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                }`}
              >
                {isFollowing ? 'Following' : 'Follow Organization'}
              </button>
              <Link
                href={`/messages?recipient=${org.id}`}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold flex items-center space-x-1.5 shadow-sm transition-colors"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Contact / Sponsor</span>
              </Link>
            </div>
          </div>

          <p className="text-xs text-slate-700 leading-relaxed max-w-3xl">
            {org.description}
          </p>

          {/* Social Links & Meta */}
          <div className="mt-4 flex flex-wrap items-center gap-6 text-xs text-slate-500 pt-3 border-t border-slate-100">
            {org.website && (
              <a
                href={org.website}
                target="_blank"
                rel="noreferrer"
                className="flex items-center space-x-1.5 text-emerald-700 hover:underline font-medium"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>{org.website.replace('https://', '')}</span>
              </a>
            )}
            <div className="flex items-center space-x-1.5">
              <Users className="w-3.5 h-3.5 text-slate-400" />
              <span>{org.memberCount} active members</span>
            </div>
            <div className="flex items-center space-x-1.5 text-amber-600 font-semibold">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              <span>{org.rating} / 5.0 ({org.reviewCount} verified reviews)</span>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs Bar */}
      <div className="flex border-b border-slate-200 space-x-6 text-xs font-semibold overflow-x-auto">
        <button
          onClick={() => setActiveTab('OVERVIEW')}
          className={`pb-3 transition-colors flex items-center space-x-2 whitespace-nowrap ${
            activeTab === 'OVERVIEW'
              ? 'border-b-2 border-emerald-600 text-emerald-900'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>Overview</span>
        </button>

        <button
          onClick={() => setActiveTab('EVENTS')}
          className={`pb-3 transition-colors flex items-center space-x-2 whitespace-nowrap ${
            activeTab === 'EVENTS'
              ? 'border-b-2 border-emerald-600 text-emerald-900'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <Calendar className="w-4 h-4" />
          <span>Events & Competitions ({orgEvents.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('CAMPAIGNS')}
          className={`pb-3 transition-colors flex items-center space-x-2 whitespace-nowrap ${
            activeTab === 'CAMPAIGNS'
              ? 'border-b-2 border-emerald-600 text-emerald-900'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <HeartHandshake className="w-4 h-4" />
          <span>Fundraising ({orgCampaigns.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('FINANCE')}
          className={`pb-3 transition-colors flex items-center space-x-2 whitespace-nowrap ${
            activeTab === 'FINANCE'
              ? 'border-b-2 border-emerald-600 text-emerald-900'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Financial Transparency</span>
        </button>

        <button
          onClick={() => setActiveTab('REVIEWS')}
          className={`pb-3 transition-colors flex items-center space-x-2 whitespace-nowrap ${
            activeTab === 'REVIEWS'
              ? 'border-b-2 border-emerald-600 text-emerald-900'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <Award className="w-4 h-4" />
          <span>Participant Reviews ({orgReviews.length})</span>
        </button>
      </div>

      {/* Tab 1: Overview */}
      {activeTab === 'OVERVIEW' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2 space-y-5">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-subtle">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-2">
                Mission
              </h3>
              <p className="text-xs text-slate-700 leading-relaxed">{org.mission}</p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-subtle">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-2">
                Vision
              </h3>
              <p className="text-xs text-slate-700 leading-relaxed">{org.vision}</p>
            </div>

            {/* Verification Disclaimer */}
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs text-slate-600 flex items-start space-x-3">
              <Info className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-slate-800">
                  Verification Disclosure:
                </span>{' '}
                This organization holds a verified badge based on authenticated
                institutional letterhead documentation. The badge verifies organizational
                authenticity, not an independent audit guarantee of every claim or event.
              </div>
            </div>
          </div>

          {/* Leadership Roster */}
          <div className="space-y-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-subtle">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3">
                Key Leadership
              </h3>
              <div className="space-y-3">
                <div className="flex items-center space-x-3">
                  <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center font-bold text-xs">
                    DP
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-900">David Prasetyo</p>
                    <p className="text-[10px] text-slate-500">President & Founder</p>
                  </div>
                </div>
                <div className="flex items-center space-x-3">
                  <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center font-bold text-xs">
                    ML
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-900">Maya Lin</p>
                    <p className="text-[10px] text-slate-500">Treasurer & CFO</p>
                  </div>
                </div>
                <div className="flex items-center space-x-3">
                  <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center font-bold text-xs">
                    RR
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-900">Rizky Ramadhan</p>
                    <p className="text-[10px] text-slate-500">Head of Event Operations</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Events */}
      {activeTab === 'EVENTS' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {orgEvents.map((evt) => (
            <div
              key={evt.id}
              className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-subtle flex flex-col"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={evt.posterUrl}
                alt={evt.title}
                className="w-full h-36 object-cover"
              />
              <div className="p-4 flex-1 flex flex-col justify-between">
                <div>
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                    {evt.category}
                  </span>
                  <h3 className="text-xs font-bold text-slate-900 mt-2 line-clamp-1">
                    {evt.title}
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">
                    {evt.description}
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="text-slate-500">{evt.date}</span>
                  <Link
                    href={`/events/${evt.id}`}
                    className="font-bold text-emerald-700 hover:underline"
                  >
                    View & Register &rarr;
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tab 3: Campaigns */}
      {activeTab === 'CAMPAIGNS' && (
        <div className="space-y-4">
          {orgCampaigns.map((camp) => (
            <div
              key={camp.id}
              className="bg-white rounded-xl border border-slate-200 p-5 shadow-subtle space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                    {camp.category}
                  </span>
                  <h3 className="text-sm font-bold text-slate-900 mt-1">
                    {camp.title}
                  </h3>
                </div>
                <Link
                  href={`/fundraising/${camp.id}`}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl shadow-sm transition-colors self-start sm:self-auto"
                >
                  View Budget & Support
                </Link>
              </div>

              <div className="space-y-1.5">
                <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                  <div
                    className="bg-emerald-600 h-2 rounded-full"
                    style={{
                      width: `${(camp.currentAmount / camp.targetAmount) * 100}%`,
                    }}
                  />
                </div>
                <div className="flex justify-between text-xs text-slate-500">
                  <span>
                    Raised:{' '}
                    <strong className="text-slate-900">
                      Rp {camp.currentAmount.toLocaleString()}
                    </strong>{' '}
                    of Rp {camp.targetAmount.toLocaleString()}
                  </span>
                  <span>{camp.donorCount} Donors</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tab 4: Financial Transparency */}
      {activeTab === 'FINANCE' && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-subtle space-y-6">
          <div className="border-b border-slate-100 pb-4">
            <h3 className="text-sm font-bold text-slate-900">
              Public Financial Transparency Summary
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Published expenditures and itemized project budgets for active initiatives.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
              <span className="text-[11px] text-slate-500 font-medium">
                Total Reconciled Inflow
              </span>
              <p className="text-lg font-bold text-emerald-700 mt-1">
                Rp 18,750,000
              </p>
            </div>
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
              <span className="text-[11px] text-slate-500 font-medium">
                Recorded Project Outflows
              </span>
              <p className="text-lg font-bold text-slate-900 mt-1">
                Rp 18,750,000
              </p>
            </div>
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
              <span className="text-[11px] text-slate-500 font-medium">
                Reconciliation Rate
              </span>
              <p className="text-lg font-bold text-blue-700 mt-1">100%</p>
            </div>
          </div>

          <div className="p-4 bg-amber-50/70 rounded-xl border border-amber-200/80 text-xs text-amber-900">
            <strong>Platform Disclosure:</strong> Financial figures shown are
            reconciled by the organization treasurer with attached receipts. The platform
            does not independently certify financial statements or guarantee non-fraudulence.
          </div>
        </div>
      )}

      {/* Tab 5: Reviews */}
      {activeTab === 'REVIEWS' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-subtle flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="text-2xl font-extrabold text-slate-900">
                {org.rating}
              </div>
              <div>
                <div className="flex items-center text-amber-400">
                  {'★'.repeat(Math.round(org.rating))}
                </div>
                <p className="text-[11px] text-slate-500">
                  Based on {org.reviewCount} verified participant reviews
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            {orgReviews.map((rev) => (
              <div
                key={rev.id}
                className="bg-white rounded-xl border border-slate-200 p-4 shadow-subtle space-y-2"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={rev.userAvatar}
                      alt={rev.userName}
                      className="w-6 h-6 rounded-full object-cover"
                    />
                    <span className="text-xs font-bold text-slate-900">
                      {rev.userName}
                    </span>
                    {rev.isVerifiedParticipant && (
                      <span className="text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 px-1.5 py-0.2 rounded flex items-center space-x-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        <span>Verified Participant</span>
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-bold text-amber-500">
                    ★ {rev.rating} / 5.0
                  </span>
                </div>

                <p className="text-xs text-slate-700 leading-relaxed">
                  "{rev.comment}"
                </p>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400">
                  <span>Event: {rev.eventTitle}</span>
                  <span>{rev.createdAt}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
