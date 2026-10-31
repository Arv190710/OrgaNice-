'use client';

import React, { useState, useMemo } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useOrganiceStore } from '@/lib/store';
import {
  User,
  Building2,
  Calendar,
  ShieldCheck,
  Award,
  MessageSquare,
  UserPlus,
  Mail,
  ExternalLink,
  CheckCircle2,
  FileText,
  Clock,
  Sparkles,
  MapPin,
  Tag,
  ArrowRight,
  Globe,
  Share2,
} from 'lucide-react';
import { EventParticipationRole, EventParticipationStatus } from '@/lib/types';

export default function UserProfilePage() {
  const params = useParams();
  const userId = params?.id as string;
  const {
    personas,
    activePersona,
    organizations,
    events,
    posts,
    journals,
    memberships,
    eventParticipations,
  } = useOrganiceStore();

  const profile = personas.find((p) => p.id === userId);
  const isOwnProfile = profile ? profile.id === activePersona.id : false;

  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'ORGANIZATIONS' | 'EVENTS' | 'POSTS'>('OVERVIEW');
  const [eventStatusFilter, setEventStatusFilter] = useState<'ALL' | 'UPCOMING' | 'COMPLETED'>('ALL');
  const [isConnected, setIsConnected] = useState(false);

  // 1. Organization Memberships belonging specifically to this viewed user
  const userMemberships = useMemo(() => {
    if (!profile) return [];
    return memberships
      .filter((m) => m.userId === profile.id)
      .map((m) => {
        const org = organizations.find((o) => o.id === m.organizationId);
        return {
          membership: m,
          org,
        };
      })
      .filter((item) => item.org !== undefined);
  }, [memberships, profile, organizations]);

  // 2. Events & Competitions participated in or organized by this user
  const userEventsWithRoles = useMemo(() => {
    if (!profile) return [];
    // Collect from eventParticipations
    const participations = eventParticipations.filter((ep) => ep.userId === profile.id);
    const mapped = participations
      .map((ep) => {
        const event = events.find((e) => e.id === ep.eventId);
        if (!event) return null;
        return {
          event,
          role: ep.role,
          status: ep.status,
          registeredAt: ep.registeredAt,
        };
      })
      .filter(Boolean) as {
        event: (typeof events)[0];
        role: EventParticipationRole;
        status: EventParticipationStatus;
        registeredAt: string;
      }[];

    // Also include any events where user is in registeredUserIds if not already in participations
    events.forEach((e) => {
      if (
        e.registeredUserIds.includes(profile.id) &&
        !mapped.some((m) => m.event.id === e.id)
      ) {
        mapped.push({
          event: e,
          role: 'Participant',
          status: 'UPCOMING',
          registeredAt: e.date,
        });
      }
    });

    return mapped;
  }, [eventParticipations, profile, events]);

  // Filter events by sub-filter
  const filteredEvents = useMemo(() => {
    if (eventStatusFilter === 'ALL') return userEventsWithRoles;
    if (eventStatusFilter === 'UPCOMING') {
      return userEventsWithRoles.filter(
        (item) => item.status === 'UPCOMING' || item.status === 'ONGOING'
      );
    }
    if (eventStatusFilter === 'COMPLETED') {
      return userEventsWithRoles.filter((item) => item.status === 'COMPLETED');
    }
    return userEventsWithRoles;
  }, [userEventsWithRoles, eventStatusFilter]);

  // 3. Authored Posts & Journals
  const userPosts = useMemo(() => {
    if (!profile) return [];
    return posts.filter((p) => p.authorId === profile.id);
  }, [posts, profile]);

  const userJournals = useMemo(() => {
    if (!profile) return [];
    return journals.filter((j) => j.author?.id === profile.id);
  }, [journals, profile]);

  if (!profile) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
          <User className="w-8 h-8" />
        </div>
        <h1 className="text-xl font-bold text-slate-900">
          Profile Not Found
        </h1>
        <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
          The requested profile identifier <code className="font-mono text-slate-700 bg-slate-100 px-1 py-0.5 rounded">&ldquo;{userId}&rdquo;</code> could not be found in the Organice student and organization directory.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <Link
            href={`/profile/${activePersona.id}`}
            className="w-full sm:w-auto px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-colors"
          >
            View My Profile
          </Link>
          <Link
            href="/search?tab=People"
            className="w-full sm:w-auto px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition-colors"
          >
            Browse Directory
          </Link>
        </div>
      </div>
    );
  }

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
                className="w-24 h-24 rounded-2xl object-cover border-4 border-white shadow-md bg-white flex-shrink-0"
              />
              <div className="mb-1">
                <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                  <h1 className="text-xl font-bold text-slate-900">
                    {profile.name}
                  </h1>
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold border border-slate-200">
                    {profile.roleTitle}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">{profile.handle}</p>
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

          {/* Bio Preview */}
          <p className="text-xs text-slate-700 max-w-2xl leading-relaxed">
            {profile.bio}
          </p>

          {/* Quick Credential Badges */}
          <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-slate-500 pt-3 border-t border-slate-100">
            {profile.institutionAffiliation && (
              <div className="flex items-center space-x-1.5" title="Declared Campus Affiliation">
                <Building2 className="w-4 h-4 text-slate-400" />
                <span className="font-medium text-slate-700">{profile.institutionAffiliation}</span>
              </div>
            )}
            {(isOwnProfile || profile.fieldVisibility?.email === 'PUBLIC') && (
              <div className="flex items-center space-x-1.5">
                <Mail className="w-4 h-4 text-slate-400" />
                <span>{profile.email}</span>
              </div>
            )}
            {profile.isInstitutionVerified && (
              <div className="flex items-center space-x-1.5 text-emerald-700 font-medium">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>Verified Campus Member</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Profile Navigation Tabs (Section 1 Requirement: Overview, Organizations, Events & Competitions, Posts) */}
      <div className="flex border-b border-slate-200 space-x-6 text-xs font-semibold overflow-x-auto no-scrollbar">
        <button
          onClick={() => setActiveTab('OVERVIEW')}
          className={`pb-3 transition-colors flex items-center space-x-2 whitespace-nowrap ${
            activeTab === 'OVERVIEW'
              ? 'border-b-2 border-emerald-600 text-emerald-900'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <User className="w-4 h-4" />
          <span>Overview</span>
        </button>

        <button
          onClick={() => setActiveTab('ORGANIZATIONS')}
          className={`pb-3 transition-colors flex items-center space-x-2 whitespace-nowrap ${
            activeTab === 'ORGANIZATIONS'
              ? 'border-b-2 border-emerald-600 text-emerald-900'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>Organizations ({userMemberships.length})</span>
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
          <span>Events & Competitions ({userEventsWithRoles.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('POSTS')}
          className={`pb-3 transition-colors flex items-center space-x-2 whitespace-nowrap ${
            activeTab === 'POSTS'
              ? 'border-b-2 border-emerald-600 text-emerald-900'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Posts & Journals ({userPosts.length + userJournals.length})</span>
        </button>
      </div>

      {/* ============================================================
          TAB 1: OVERVIEW
         ============================================================ */}
      {activeTab === 'OVERVIEW' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Main Column */}
          <div className="md:col-span-2 space-y-6">
            {/* Biography & Academic Details */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-subtle space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                Biography & Academic Background
              </h3>
              <p className="text-xs text-slate-700 leading-relaxed">
                {profile.bio}
              </p>
              {profile.academicYear && (
                <div className="pt-2 text-xs text-slate-500 flex items-center space-x-2">
                  <span className="font-semibold text-slate-700">Academic Standing:</span>
                  <span>{profile.academicYear}</span>
                </div>
              )}
            </div>

            {/* Skills & Domain Expertise */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-subtle space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                Skills & Technical Competencies
              </h3>
              <div className="flex flex-wrap gap-2">
                {profile.skills && profile.skills.length > 0 ? (
                  profile.skills.map((skill) => (
                    <span
                      key={skill}
                      className="px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200"
                    >
                      {skill}
                    </span>
                  ))
                ) : (
                  ['TypeScript', 'Next.js', 'UI Engineering', 'Community Leadership', 'Robotics'].map(
                    (skill) => (
                      <span
                        key={skill}
                        className="px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200"
                      >
                        {skill}
                      </span>
                    )
                  )
                )}
              </div>
            </div>
          </div>

          {/* Right Rail: Highlights & Social Links */}
          <div className="space-y-6">
            {/* Summary Highlights */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-subtle space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                Activity Highlights
              </h3>
              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-100">
                  <span className="text-slate-600">Organizations:</span>
                  <span className="font-bold text-slate-900">{userMemberships.length} verified</span>
                </div>
                <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-100">
                  <span className="text-slate-600">Event Roles:</span>
                  <span className="font-bold text-slate-900">{userEventsWithRoles.length} events</span>
                </div>
                <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-100">
                  <span className="text-slate-600">Authored Updates:</span>
                  <span className="font-bold text-slate-900">{userPosts.length + userJournals.length} posts</span>
                </div>
              </div>
            </div>

            {/* Social & Contact */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-subtle space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                Connected Profiles
              </h3>
              <div className="space-y-2 text-xs">
                {(isOwnProfile || profile.fieldVisibility?.email === 'PUBLIC') && (
                  <a
                    href={`mailto:${profile.email}`}
                    className="flex items-center space-x-2 text-slate-600 hover:text-emerald-700 transition-colors"
                  >
                    <Mail className="w-3.5 h-3.5 text-slate-400" />
                    <span className="truncate">{profile.email}</span>
                  </a>
                )}
                {profile.socialLinks?.github && (
                  <a
                    href={`https://github.com/${profile.socialLinks.github}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center space-x-2 text-slate-600 hover:text-emerald-700 transition-colors"
                  >
                    <Globe className="w-3.5 h-3.5 text-slate-400" />
                    <span>github.com/{profile.socialLinks.github}</span>
                  </a>
                )}
                {profile.socialLinks?.linkedin && (
                  <a
                    href={`https://linkedin.com/in/${profile.socialLinks.linkedin}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center space-x-2 text-slate-600 hover:text-emerald-700 transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                    <span>linkedin.com/in/{profile.socialLinks.linkedin}</span>
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================
          TAB 2: ORGANIZATIONS (Section 1 Requirement)
         ============================================================ */}
      {activeTab === 'ORGANIZATIONS' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500">
              Verified organization affiliations, active leadership roles, and club memberships
            </p>
            <Link
              href="/organizations"
              className="text-xs font-semibold text-emerald-700 hover:underline inline-flex items-center space-x-1"
            >
              <span>Explore All Organizations</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {userMemberships.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {userMemberships.map(({ membership, org }) => {
                if (!org) return null;
                const isVerified = org.verifiedStatus === 'VERIFIED';

                return (
                  <div
                    key={membership.id}
                    className="bg-white rounded-2xl border border-slate-200 p-5 shadow-subtle hover:border-slate-300 transition-all flex flex-col justify-between space-y-4"
                  >
                    <div className="flex items-start space-x-3.5">
                      {/* Organization Logo */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={org.logo}
                        alt={org.name}
                        className="w-12 h-12 rounded-xl object-cover border border-slate-200 bg-white flex-shrink-0"
                      />

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                          <Link
                            href={`/org/${org.slug}`}
                            className="text-sm font-bold text-slate-900 hover:text-emerald-700 transition-colors truncate"
                          >
                            {org.name}
                          </Link>
                          {isVerified && (
                            <span
                              className="inline-flex items-center space-x-0.5 text-[10px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded-full"
                              title="Verified Institutional Chapter"
                            >
                              <ShieldCheck className="w-3 h-3 text-emerald-600" />
                              <span>Verified</span>
                            </span>
                          )}
                        </div>

                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {org.category}
                        </p>
                      </div>
                    </div>

                    {/* Member's Role & Status within this Org */}
                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                      <div>
                        <span className="text-[10px] text-slate-400 block font-medium">Role</span>
                        <span className="font-semibold text-slate-900">{membership.role}</span>
                      </div>

                      <div className="text-right">
                        <span className="text-[10px] text-slate-400 block font-medium">Status</span>
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                            membership.status === 'ACTIVE'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}
                        >
                          {membership.status}
                        </span>
                      </div>
                    </div>

                    <Link
                      href={`/org/${org.slug}`}
                      className="w-full py-2 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-semibold rounded-xl text-center border border-slate-200 transition-colors"
                    >
                      View Organization Profile &rarr;
                    </Link>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-12 text-center bg-white rounded-2xl border border-slate-200 shadow-subtle space-y-3">
              <Building2 className="w-8 h-8 text-slate-300 mx-auto" />
              <h3 className="text-sm font-bold text-slate-900">
                No Organization Memberships
              </h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                {profile.name} is not currently an official member of any campus organizations.
              </p>
              <div className="pt-2">
                <Link
                  href="/organizations"
                  className="inline-flex items-center space-x-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl transition-colors shadow-sm"
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span>Discover Organizations</span>
                </Link>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ============================================================
          TAB 3: EVENTS & COMPETITIONS (Section 1 Requirement)
         ============================================================ */}
      {activeTab === 'EVENTS' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-slate-500">
              Events where {profile.name} contributed as a participant, competitor, committee, or organizer
            </p>

            {/* Event Sub-filter tabs */}
            <div className="flex items-center space-x-1 bg-white p-1 rounded-xl border border-slate-200 self-start sm:self-auto">
              {(['ALL', 'UPCOMING', 'COMPLETED'] as const).map((filter) => (
                <button
                  key={filter}
                  onClick={() => setEventStatusFilter(filter)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                    eventStatusFilter === filter
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  {filter.charAt(0) + filter.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
          </div>

          {filteredEvents.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredEvents.map(({ event, role, status }) => (
                <div
                  key={event.id}
                  className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-subtle flex flex-col justify-between hover:border-slate-300 transition-all"
                >
                  <div className="p-4 flex items-start space-x-3.5">
                    {/* Event Poster */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={event.posterUrl}
                      alt={event.title}
                      className="w-20 h-20 rounded-xl object-cover flex-shrink-0 bg-slate-100"
                    />

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                          {event.category}
                        </span>

                        {/* Event Progress Status Badge */}
                        <span
                          className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                            status === 'COMPLETED'
                              ? 'bg-slate-100 text-slate-700 border border-slate-200'
                              : status === 'ONGOING'
                              ? 'bg-amber-100 text-amber-800 border border-amber-200'
                              : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          }`}
                        >
                          {status}
                        </span>
                      </div>

                      <h3 className="text-xs font-bold text-slate-900 mt-1 truncate">
                        {event.title}
                      </h3>

                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {event.date} • {event.isOnline ? 'Online' : event.location}
                      </p>

                      <p className="text-[10px] text-slate-400 mt-1">
                        Organized by {event.organizerName}
                      </p>
                    </div>
                  </div>

                  {/* Individual Event Role Badge & Action Footer */}
                  <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
                    <div className="flex items-center space-x-1.5">
                      <span className="text-[10px] text-slate-500">Event Role:</span>
                      <span className="text-xs font-bold text-slate-900 bg-white px-2 py-0.5 rounded-md border border-slate-200">
                        {role}
                      </span>
                    </div>

                    <Link
                      href={`/events/${event.id}`}
                      className="text-xs font-semibold text-emerald-700 hover:underline inline-flex items-center space-x-1"
                    >
                      <span>Details</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-12 text-center bg-white rounded-2xl border border-slate-200 shadow-subtle space-y-3">
              <Calendar className="w-8 h-8 text-slate-300 mx-auto" />
              <h3 className="text-sm font-bold text-slate-900">
                No Events Found
              </h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                {profile.name} does not have any event participation records matching this filter.
              </p>
              <div className="pt-2">
                <Link
                  href="/events"
                  className="inline-flex items-center space-x-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl transition-colors shadow-sm"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Discover Competitions & Hackathons</span>
                </Link>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ============================================================
          TAB 4: POSTS & JOURNALS (Section 1 Requirement)
         ============================================================ */}
      {activeTab === 'POSTS' && (
        <div className="space-y-4">
          <p className="text-xs text-slate-500">
            Posts, announcements, and retrospective journals authored by {profile.name}
          </p>

          {/* Render User Journals */}
          {userJournals.length > 0 && (
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Event Journals & Retrospectives
              </h4>
              {userJournals.map((jnl) => (
                <div
                  key={jnl.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 shadow-subtle hover:border-slate-300 transition-all flex flex-col sm:flex-row gap-4"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={jnl.coverUrl}
                    alt={jnl.title}
                    className="w-full sm:w-36 h-28 rounded-xl object-cover flex-shrink-0 bg-slate-100"
                  />
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded">
                          Official Retrospective
                        </span>
                        <span className="text-[10px] text-slate-400">{jnl.publishedAt}</span>
                      </div>
                      <h3 className="text-sm font-bold text-slate-900 mt-1">
                        {jnl.title}
                      </h3>
                      <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                        {jnl.summary}
                      </p>
                    </div>

                    <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-[11px] text-slate-500">
                        82 projects delivered • 482 attendees
                      </span>
                      <Link
                        href={`/events/${jnl.eventId}`}
                        className="text-xs font-semibold text-emerald-700 hover:underline"
                      >
                        Read Retrospective &rarr;
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Render User Feed Posts */}
          {userPosts.length > 0 ? (
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Community Updates & Posts
              </h4>
              {userPosts.map((post) => (
                <div
                  key={post.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 shadow-subtle space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                      {post.type}
                    </span>
                    <span className="text-[10px] text-slate-400">{post.createdAt}</span>
                  </div>

                  <p className="text-xs text-slate-800 leading-relaxed whitespace-pre-line">
                    {post.content}
                  </p>

                  {post.mediaUrls && post.mediaUrls.length > 0 && (
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      {post.mediaUrls.map((url, idx) => (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          key={idx}
                          src={url}
                          alt="Post Media"
                          className="w-full h-40 rounded-xl object-cover border border-slate-100"
                        />
                      ))}
                    </div>
                  )}

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                    <span>❤️ {post.likes} likes</span>
                    <span>💬 {post.commentsCount} comments</span>
                  </div>
                </div>
              ))}
            </div>
          ) : userJournals.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-2xl border border-slate-200 shadow-subtle space-y-3">
              <FileText className="w-8 h-8 text-slate-300 mx-auto" />
              <h3 className="text-sm font-bold text-slate-900">No Posts Shared</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                {profile.name} has not published any announcements or event journals yet.
              </p>
              {isOwnProfile && (
                <div className="pt-2">
                  <Link
                    href="/feed"
                    className="inline-flex items-center space-x-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl transition-colors shadow-sm"
                  >
                    <span>Create Your First Post</span>
                  </Link>
                </div>
              )}
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
