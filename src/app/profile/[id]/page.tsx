'use client';

import React, { useState } from 'react';
import { useParams } from 'next/navigation';
import { useOrganiceStore } from '@/lib/store';
import Link from 'next/link';
import {
  User,
  Building2,
  Calendar,
  ShieldCheck,
  Award,
  MessageSquare,
  UserPlus,
  Mail,
  MapPin,
  ExternalLink,
  CheckCircle2,
  HeartHandshake,
} from 'lucide-react';

export default function UserProfilePage() {
  const params = useParams();
  const userId = params?.id as string;
  const { personas, activePersona, events, reviews, donations } = useOrganiceStore();

  const profile = personas.find((p) => p.id === userId) || activePersona;
  const isOwnProfile = profile.id === activePersona.id;

  const [activeTab, setActiveTab] = useState<'EVENTS' | 'REVIEWS' | 'DONATIONS'>('EVENTS');
  const [isConnected, setIsConnected] = useState(false);

  // Events registered by this user
  const userRegisteredEvents = events.filter((e) =>
    e.registeredUserIds.includes(profile.id)
  );

  // Reviews authored by this user
  const userReviews = reviews.filter((r) => r.userId === profile.id);

  // Donations made by this user
  const userDonations = donations.filter(
    (d) => d.donorEmail === profile.email || d.donorName.includes(profile.name)
  );

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      {/* Profile Header Card */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-subtle">
        {/* Subtle decorative cover */}
        <div className="h-32 bg-gradient-to-r from-slate-800 via-slate-900 to-emerald-950" />

        <div className="px-6 pb-6 pt-0 relative">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between -mt-14 mb-4 gap-4">
            {/* Avatar & Identifiers */}
            <div className="flex items-end space-x-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={profile.avatar}
                alt={profile.name}
                className="w-24 h-24 rounded-2xl object-cover border-4 border-white shadow-md bg-white"
              />
              <div className="mb-1">
                <div className="flex items-center space-x-2">
                  <h1 className="text-xl font-bold text-slate-900">
                    {profile.name}
                  </h1>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold border border-slate-200">
                    {profile.roleTitle}
                  </span>
                </div>
                <p className="text-xs text-slate-500">{profile.handle}</p>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center space-x-2 self-start sm:self-end">
              {!isOwnProfile ? (
                <>
                  <button
                    onClick={() => setIsConnected(!isConnected)}
                    className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-all shadow-sm ${
                      isConnected
                        ? 'bg-slate-100 text-slate-700 border border-slate-200'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    }`}
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>{isConnected ? 'Connected' : 'Connect'}</span>
                  </button>
                  <Link
                    href={`/messages?recipient=${profile.id}`}
                    className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold flex items-center space-x-1.5 shadow-sm transition-colors"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Message</span>
                  </Link>
                </>
              ) : (
                <Link
                  href="/settings"
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-semibold border border-slate-200 transition-colors"
                >
                  Edit Profile
                </Link>
              )}
            </div>
          </div>

          {/* Bio & Details */}
          <p className="text-xs text-slate-700 max-w-2xl leading-relaxed">
            {profile.bio}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-slate-500 pt-3 border-t border-slate-100">
            {profile.institutionAffiliation && (
              <div className="flex items-center space-x-1.5">
                <Building2 className="w-4 h-4 text-slate-400" />
                <span>{profile.institutionAffiliation}</span>
              </div>
            )}
            <div className="flex items-center space-x-1.5">
              <Mail className="w-4 h-4 text-slate-400" />
              <span>{profile.email}</span>
            </div>
            <div className="flex items-center space-x-1.5 text-emerald-700 font-medium">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Verified Campus Email</span>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 space-x-6 text-xs font-semibold">
        <button
          onClick={() => setActiveTab('EVENTS')}
          className={`pb-3 transition-colors flex items-center space-x-2 ${
            activeTab === 'EVENTS'
              ? 'border-b-2 border-emerald-600 text-emerald-900'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <Calendar className="w-4 h-4" />
          <span>Attending Events ({userRegisteredEvents.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('REVIEWS')}
          className={`pb-3 transition-colors flex items-center space-x-2 ${
            activeTab === 'REVIEWS'
              ? 'border-b-2 border-emerald-600 text-emerald-900'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <Award className="w-4 h-4" />
          <span>Verified Reviews ({userReviews.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('DONATIONS')}
          className={`pb-3 transition-colors flex items-center space-x-2 ${
            activeTab === 'DONATIONS'
              ? 'border-b-2 border-emerald-600 text-emerald-900'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <HeartHandshake className="w-4 h-4" />
          <span>Supported Causes ({userDonations.length})</span>
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === 'EVENTS' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {userRegisteredEvents.length > 0 ? (
            userRegisteredEvents.map((evt) => (
              <div
                key={evt.id}
                className="bg-white rounded-xl border border-slate-200 p-4 shadow-subtle flex items-start space-x-3.5"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={evt.posterUrl}
                  alt={evt.title}
                  className="w-20 h-20 rounded-lg object-cover flex-shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                    {evt.category}
                  </span>
                  <h3 className="text-xs font-bold text-slate-900 mt-1 truncate">
                    {evt.title}
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {evt.date} • {evt.location}
                  </p>
                  <Link
                    href={`/events/${evt.id}`}
                    className="inline-block mt-2 text-[11px] font-semibold text-emerald-700 hover:underline"
                  >
                    View Ticket & Info &rarr;
                  </Link>
                </div>
              </div>
            ))
          ) : (
            <div className="col-span-2 p-8 text-center bg-white rounded-xl border border-slate-200 text-xs text-slate-500">
              No registered events yet.{' '}
              <Link href="/events" className="text-emerald-700 font-semibold underline">
                Discover competitions
              </Link>
            </div>
          )}
        </div>
      )}

      {activeTab === 'REVIEWS' && (
        <div className="space-y-3">
          {userReviews.length > 0 ? (
            userReviews.map((rev) => (
              <div
                key={rev.id}
                className="bg-white rounded-xl border border-slate-200 p-4 shadow-subtle"
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center space-x-2">
                    <span className="text-xs font-bold text-slate-900">
                      {rev.eventTitle}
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
                <p className="text-[10px] text-slate-400 mt-2">{rev.createdAt}</p>
              </div>
            ))
          ) : (
            <div className="p-8 text-center bg-white rounded-xl border border-slate-200 text-xs text-slate-500">
              No verified reviews submitted yet. Reviews are unlocked once an event concludes.
            </div>
          )}
        </div>
      )}

      {activeTab === 'DONATIONS' && (
        <div className="space-y-3">
          {userDonations.length > 0 ? (
            userDonations.map((don) => (
              <div
                key={don.id}
                className="bg-white rounded-xl border border-slate-200 p-4 shadow-subtle flex items-center justify-between"
              >
                <div>
                  <p className="text-xs font-bold text-slate-900">
                    {don.campaignTitle}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Ref: {don.referenceCode} • {don.method} • {new Date(don.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-bold text-emerald-700">
                    Rp {don.amount.toLocaleString()}
                  </p>
                  <span
                    className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded ${
                      don.status === 'CONFIRMED'
                        ? 'bg-emerald-50 text-emerald-800'
                        : 'bg-amber-50 text-amber-800'
                    }`}
                  >
                    {don.status === 'CONFIRMED' ? 'Confirmed' : 'Pending Confirmation'}
                  </span>
                </div>
              </div>
            ))
          ) : (
            <div className="p-8 text-center bg-white rounded-xl border border-slate-200 text-xs text-slate-500">
              No campaign contributions recorded yet.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
