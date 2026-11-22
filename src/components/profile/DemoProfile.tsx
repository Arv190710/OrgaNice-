'use client';

import { MediaImage } from '@/components/ui/MediaImage';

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
import { areConnected, canViewProfileField, isUserFollowedBy } from '@/lib/relationships';
import { profileLink } from '@/lib/profile-links';
import { ConnectionButton } from '@/components/profile/ConnectionButton';
import { canViewPost } from '@/lib/ranking/rankFeed';
import { TagChip } from '@/components/ui/TagChip';
import { FileUpload } from '@/components/ui/FileUpload';
import { normalizeTag } from '@/lib/tags';

const PROFILE_COVER_PRESETS = [
  {
    label: 'Campus Quad',
    url: 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=1200&auto=format&fit=crop&q=80',
  },
  {
    label: 'Innovation Hall',
    url: 'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?w=1200&auto=format&fit=crop&q=80',
  },
  {
    label: 'Green Canopy',
    url: 'https://images.unsplash.com/photo-1536147116438-62679a5e01f2?w=1200&auto=format&fit=crop&q=80',
  },
  {
    label: 'Robotics Lab',
    url: 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=1200&auto=format&fit=crop&q=80',
  },
];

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
    connections,
    userFollows,
    eventParticipations,
    followUser,
    unfollowUser,
    updateProfile,
  } = useOrganiceStore();

  const profile = personas.find((p) => p.id === userId);
  const isOwnProfile = profile ? profile.id === activePersona.id : false;

  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'ORGANIZATIONS' | 'EVENTS' | 'POSTS'>('OVERVIEW');
  const [eventStatusFilter, setEventStatusFilter] = useState<'ALL' | 'UPCOMING' | 'COMPLETED'>('ALL');
  const [isEditingCover, setIsEditingCover] = useState(false);
  const isConnected = profile ? areConnected(connections, activePersona.id, profile.id) : false;
  const isFollowed = profile ? isUserFollowedBy(userFollows, activePersona.id, profile.id) : false;
  const canViewEvents = profile
    ? isOwnProfile ||
      !profile.fieldVisibility?.registeredEvents ||
      profile.fieldVisibility.registeredEvents === 'PUBLIC' ||
      (profile.fieldVisibility.registeredEvents === 'CONNECTIONS_ONLY' && isConnected)
    : false;
  const canViewInstitution = profile
    ? isOwnProfile ||
      !profile.fieldVisibility?.institutionAffiliation ||
      profile.fieldVisibility.institutionAffiliation === 'PUBLIC' ||
      (profile.fieldVisibility.institutionAffiliation === 'CONNECTIONS_ONLY' && isConnected)
    : false;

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
    if (!profile || !canViewEvents) return [];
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
  }, [eventParticipations, profile, events, canViewEvents]);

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
    return posts.filter((p) => p.authorId === profile.id && canViewPost(p, { viewer: activePersona, connections, memberships }));
  }, [posts, profile, activePersona, connections, memberships]);

  const userJournals = useMemo(() => {
    if (!profile) return [];
    return journals.filter((j) => j.author?.id === profile.id && (j.status === 'PUBLISHED' || isOwnProfile));
  }, [journals, profile, isOwnProfile]);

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
            className="w-full sm:w-auto px-4 py-2 bg-emerald-950 hover:bg-emerald-900 text-white rounded-xl text-xs font-semibold shadow-sm transition-colors"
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
      {/* Profile Header Card matching Mockup Screen 4 */}
      <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-2xs">
        {/* Campus Photograph Cover Banner */}
        <div className="h-36 sm:h-44 relative bg-slate-900 overflow-hidden">
          { }
          <MediaImage
            src={
              profile.coverPhoto ||
              'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=1200&auto=format&fit=crop&q=80'
            }
            alt=""
            className="w-full h-full object-cover opacity-75"
          />
          {isOwnProfile && (
            <button
              type="button"
              onClick={() => setIsEditingCover((prev) => !prev)}
              className="absolute top-3 right-3 bg-white/90 hover:bg-white backdrop-blur-xs text-slate-900 text-[11px] font-semibold px-3 py-1.5 rounded-full shadow-2xs border border-slate-200/80 transition-colors"
            >
              {isEditingCover ? '✕ Close Cover Studio' : '📷 Edit Cover'}
            </button>
          )}
        </div>

        {isOwnProfile && isEditingCover && (
          <div className="bg-slate-50 border-b border-slate-200 px-6 py-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-800">
                Choose a Cover Preset or Upload Custom Banner
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {PROFILE_COVER_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      updateProfile(profile.id, { coverPhoto: preset.url });
                    }}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors ${
                      profile.coverPhoto === preset.url
                        ? 'bg-emerald-950 text-white'
                        : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
            <FileUpload
              label="Upload Custom Cover Banner"
              accept="image/jpeg,image/png,image/webp"
              maxSizeMB={5}
              value={profile.coverPhoto || ''}
              onFileSelect={(dataUrl) => {
                updateProfile(profile.id, { coverPhoto: dataUrl });
                setIsEditingCover(false);
              }}
              onRemove={() =>
                updateProfile(profile.id, { coverPhoto: PROFILE_COVER_PRESETS[0].url })
              }
            />
          </div>
        )}

        <div className="px-6 pb-6 pt-0 relative">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between -mt-12 sm:-mt-14 mb-4 gap-4">
            {/* Avatar & Identifiers */}
            <div className="flex items-end space-x-4">
              {/* Circular Avatar with thick white ring */}
              { }
              <MediaImage
                src={profile.avatar}
                alt={profile.name}
                className="w-24 h-24 sm:w-28 sm:h-28 rounded-full object-cover border-4 border-white shadow-md bg-white flex-shrink-0 ring-2 ring-emerald-600/20"
              />
              <div className="mb-1">
                <div className="flex items-center space-x-1.5 flex-wrap">
                  <h1 className="text-xl font-bold text-slate-900">
                    {profile.name}
                  </h1>
                  {profile.isInstitutionVerified && (
                    <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                  )}
                </div>
                <p className="text-xs text-slate-500 font-medium">{profile.handle}</p>
                <p className="text-xs text-slate-700 font-semibold mt-0.5">
                  {profile.roleTitle || 'Computer Science Student · UI Enthusiast'}
                </p>
              </div>
            </div>

            {/* Action Buttons: Edit Profile pill button */}
            <div className="flex items-center space-x-2 self-start sm:self-end flex-wrap gap-y-2">
              {!isOwnProfile ? (
                <>
                  <button
                    onClick={() => isFollowed ? unfollowUser(profile.id) : followUser(profile.id)}
                    className={`px-5 py-2 rounded-full text-xs font-semibold flex items-center space-x-1.5 transition-all shadow-2xs ${
                      isFollowed
                        ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                        : 'bg-emerald-950 hover:bg-emerald-900 text-white'
                    }`}
                  >
                    <span>{isFollowed ? 'Following' : 'Follow'}</span>
                  </button>
                  <ConnectionButton targetUserId={profile.id} />
                  <Link
                    href={`/messages?recipient=${profile.id}`}
                    className="px-5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-full text-xs font-semibold flex items-center space-x-1.5 transition-colors border border-slate-200"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Message</span>
                  </Link>
                </>
              ) : (
                <Link
                  href="/settings"
                  className="px-6 py-2 bg-emerald-950 hover:bg-emerald-900 text-white rounded-full text-xs font-semibold shadow-xs transition-colors"
                >
                  Edit Profile
                </Link>
              )}
            </div>
          </div>

          {/* Bio Preview */}
          <p className="text-xs text-slate-600 max-w-2xl leading-relaxed">
            {profile.bio}
          </p>

          {/* Quick Credential Badges */}
          <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-slate-500 pt-3 border-t border-slate-100">
            {canViewInstitution && profile.institutionAffiliation && (
              <div className="flex items-center space-x-1.5" title="Declared Campus Affiliation">
                <Building2 className="w-4 h-4 text-slate-400" />
                <span className="font-medium text-slate-700">{profile.institutionAffiliation}</span>
              </div>
            )}
            {canViewProfileField(profile, 'email', activePersona.id, connections) && (
              <div className="flex items-center space-x-1.5">
                <Mail className="w-4 h-4 text-slate-400" />
                <span>{profile.email}</span>
              </div>
            )}
            {profile.isInstitutionVerified && (
              <div className="flex items-center space-x-1.5 text-emerald-800 font-medium">
                <ShieldCheck className="w-4 h-4 text-emerald-700" />
                <span>Verified Campus Member</span>
              </div>
            )}
            {canViewProfileField(profile, 'academicYear', activePersona.id, connections) &&
              profile.academicYear && (
                <div className="flex items-center space-x-1.5 text-slate-600 font-medium">
                  <Calendar className="w-4 h-4 text-slate-400" />
                  <span>{profile.academicYear}</span>
                </div>
              )}
            {canViewProfileField(profile, 'socialLinks', activePersona.id, connections) &&
              profile.socialLinks && (
                <div className="flex flex-wrap items-center gap-3">
                  {profileLink('github', profile.socialLinks.github) && (
                    <a
                      href={profileLink('github', profile.socialLinks.github)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-emerald-800 hover:underline font-medium"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>GitHub</span>
                    </a>
                  )}
                  {profileLink('linkedin', profile.socialLinks.linkedin) && (
                    <a
                      href={profileLink('linkedin', profile.socialLinks.linkedin)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-emerald-800 hover:underline font-medium"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>LinkedIn</span>
                    </a>
                  )}
                  {profileLink('instagram', profile.socialLinks.instagram) && (
                    <a href={profileLink('instagram', profile.socialLinks.instagram)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-emerald-800 hover:underline font-medium"><ExternalLink className="w-3.5 h-3.5"/><span>Instagram</span></a>
                  )}
                  {profileLink('website', profile.socialLinks.website) && (
                    <a
                      href={profileLink('website', profile.socialLinks.website)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-emerald-800 hover:underline font-medium"
                    >
                      <Globe className="w-3.5 h-3.5" />
                      <span>Portfolio</span>
                    </a>
                  )}
                </div>
              )}
          </div>

          {/* Connected Skills & Followed Topic Tags */}
          {((canViewProfileField(profile, 'skills', activePersona.id, connections) &&
            profile.skills &&
            profile.skills.length > 0) ||
            (canViewProfileField(profile, 'eventPreferences', activePersona.id, connections) &&
              profile.eventPreferences &&
              profile.eventPreferences.length > 0)) && (
            <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-4">
              {canViewProfileField(profile, 'skills', activePersona.id, connections) &&
                profile.skills &&
                profile.skills.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1">
                      Skills:
                    </span>
                    {profile.skills.map((skill) => (
                      <TagChip key={skill} tag={skill} size="xs" showHash={false} />
                    ))}
                  </div>
                )}

              {canViewProfileField(profile, 'eventPreferences', activePersona.id, connections) &&
                profile.eventPreferences &&
                profile.eventPreferences.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1">
                      Topics:
                    </span>
                    {profile.eventPreferences.map((topic) => (
                      <TagChip key={topic} tag={normalizeTag(topic) || topic} size="xs" />
                    ))}
                  </div>
                )}
            </div>
          )}

          {/* Profile Navigation Tabs Inside Header Card Matching Reference Board */}
          <div className="flex border-t border-slate-100 space-x-8 text-xs font-semibold overflow-x-auto no-scrollbar mt-4 pt-1">
            <button
              onClick={() => setActiveTab('OVERVIEW')}
              className={`py-3 transition-colors whitespace-nowrap ${
                activeTab === 'OVERVIEW'
                  ? 'border-b-2 border-emerald-950 text-emerald-950 font-bold'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <span>Overview</span>
            </button>

            <button
              onClick={() => setActiveTab('ORGANIZATIONS')}
              className={`py-3 transition-colors whitespace-nowrap ${
                activeTab === 'ORGANIZATIONS'
                  ? 'border-b-2 border-emerald-950 text-emerald-950 font-bold'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <span>Organizations</span>
            </button>

            <button
              onClick={() => setActiveTab('EVENTS')}
              className={`py-3 transition-colors whitespace-nowrap ${
                activeTab === 'EVENTS'
                  ? 'border-b-2 border-emerald-950 text-emerald-950 font-bold'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <span>Events &amp; Competitions</span>
            </button>

            <button
              onClick={() => setActiveTab('POSTS')}
              className={`py-3 transition-colors whitespace-nowrap ${
                activeTab === 'POSTS'
                  ? 'border-b-2 border-emerald-950 text-emerald-950 font-bold'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <span>Posts</span>
            </button>
          </div>
        </div>
      </div>

      {/* ============================================================
          ORGANIZATIONS CARDS SECTION (Shown on Overview & Organizations Tabs to Match Reference Board Panel 4)
         ============================================================ */}
      {(activeTab === 'OVERVIEW' || activeTab === 'ORGANIZATIONS') && (
        <div className="space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Organizations</h2>
            <Link
              href="/organizations"
              className="text-xs font-semibold text-[#15803D] hover:underline inline-flex items-center space-x-1"
            >
              <span>See all</span>
              <span>→</span>
            </Link>
          </div>

          {userMemberships.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {userMemberships.map(({ membership, org }) => {
                if (!org) return null;

                return (
                  <div
                    key={membership.id}
                    className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs hover:border-slate-300 transition-all flex items-center gap-3.5"
                  >
                    {/* Organization Logo */}
                    { }
                    <MediaImage
                      src={org.logo}
                      alt={org.name}
                      className="w-12 h-12 rounded-xl object-cover border border-slate-200 bg-white shrink-0"
                    />

                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/org/${org.slug}`}
                        className="text-sm font-bold text-slate-900 hover:text-[#14532D] transition-colors truncate block"
                      >
                        {org.name}
                      </Link>
                      <p className="text-xs text-slate-500 font-medium">
                        {membership.role}
                      </p>
                      <div className="mt-1.5">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                            membership.status === 'ACTIVE'
                              ? 'bg-[#E6F4EA] text-[#14532D]'
                              : 'bg-indigo-50 text-indigo-700'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              membership.status === 'ACTIVE' ? 'bg-[#15803D]' : 'bg-indigo-500'
                            }`}
                          />
                          <span>
                            {membership.status === 'ACTIVE'
                              ? 'Active'
                              : membership.status === 'PENDING'
                              ? 'Pending'
                              : membership.status}
                          </span>
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-10 text-center bg-white rounded-2xl border border-slate-200/80 shadow-2xs space-y-3">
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
                  className="inline-flex items-center space-x-1.5 px-4 py-2 bg-[#14532D] hover:bg-[#166534] text-white text-xs font-semibold rounded-full transition-colors shadow-2xs"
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
          TAB 1: OVERVIEW DETAILS
         ============================================================ */}
      {activeTab === 'OVERVIEW' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Main Column */}
          <div className="md:col-span-2 space-y-6">
            {/* Biography & Academic Details */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                Biography &amp; Academic Background
              </h3>
              <p className="text-xs text-slate-700 leading-relaxed">
                {profile.bio}
              </p>
              <div className="pt-2 flex flex-wrap items-center gap-4 text-xs text-slate-500 border-t border-slate-100">
                {canViewInstitution && profile.institutionAffiliation && (
                  <div className="flex items-center space-x-1.5" title="Declared Campus Affiliation">
                    <Building2 className="w-4 h-4 text-slate-400" />
                    <span className="font-medium text-slate-700">{profile.institutionAffiliation}</span>
                  </div>
                )}
                {canViewProfileField(profile, 'academicYear', activePersona.id, connections) && profile.academicYear && (
                  <div className="flex items-center space-x-1.5">
                    <span className="font-semibold text-slate-700">Standing:</span>
                    <span>{profile.academicYear}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Skills & Domain Expertise */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                Skills &amp; Technical Competencies
              </h3>
              <div className="flex flex-wrap gap-2">
                {canViewProfileField(profile, 'skills', activePersona.id, connections) && profile.skills && profile.skills.length > 0 ? (
                  profile.skills.map((skill) => (
                    <span
                      key={skill}
                      className="px-2.5 py-1 rounded-lg text-xs font-medium bg-[#F4F7F5] text-slate-700 border border-slate-200/80"
                    >
                      {skill}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-slate-400">
                    No skills or focus areas listed yet.
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Right Rail: Highlights & Social Links */}
          <div className="space-y-6">
            {/* Summary Highlights */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                Activity Highlights
              </h3>
              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between p-2 rounded-lg bg-[#F4F7F5] border border-slate-100">
                  <span className="text-slate-600">Organizations:</span>
                  <span className="font-bold text-slate-900">
                    {userMemberships.filter((m) => m.membership.status === 'ACTIVE').length} active
                  </span>
                </div>
                <div className="flex items-center justify-between p-2 rounded-lg bg-[#F4F7F5] border border-slate-100">
                  <span className="text-slate-600">Event Roles:</span>
                  <span className="font-bold text-slate-900">{userEventsWithRoles.length} events</span>
                </div>
                <div className="flex items-center justify-between p-2 rounded-lg bg-[#F4F7F5] border border-slate-100">
                  <span className="text-slate-600">Authored Updates:</span>
                  <span className="font-bold text-slate-900">{userPosts.length + userJournals.length} posts</span>
                </div>
              </div>
            </div>

            {/* Social & Contact */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                Connected Profiles
              </h3>
              <div className="space-y-2 text-xs">
                {(isOwnProfile || profile.fieldVisibility?.email === 'PUBLIC' || (profile.fieldVisibility?.email === 'CONNECTIONS_ONLY' && isConnected)) && (
                  <a
                    href={`mailto:${profile.email}`}
                    className="flex items-center space-x-2 text-slate-600 hover:text-[#15803D] transition-colors"
                  >
                    <Mail className="w-3.5 h-3.5 text-slate-400" />
                    <span className="truncate">{profile.email}</span>
                  </a>
                )}
                {canViewProfileField(profile, 'socialLinks', activePersona.id, connections) && profileLink('github', profile.socialLinks?.github) && (
                  <a
                    href={profileLink('github', profile.socialLinks?.github)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center space-x-2 text-slate-600 hover:text-[#15803D] transition-colors"
                  >
                    <Globe className="w-3.5 h-3.5 text-slate-400" />
                    <span>GitHub profile</span>
                  </a>
                )}
                {canViewProfileField(profile, 'socialLinks', activePersona.id, connections) && profileLink('linkedin', profile.socialLinks?.linkedin) && (
                  <a
                    href={profileLink('linkedin', profile.socialLinks?.linkedin)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center space-x-2 text-slate-600 hover:text-[#15803D] transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                    <span>LinkedIn profile</span>
                  </a>
                )}
              </div>
            </div>
          </div>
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

          {!canViewEvents ? (
            <div className="p-12 text-center bg-white rounded-2xl border border-slate-200 shadow-subtle space-y-2">
              <Calendar className="w-8 h-8 text-slate-300 mx-auto" />
              <h3 className="text-sm font-bold text-slate-900">
                Event Participation Restricted
              </h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                {profile.name} only shares event participation history with connected peers.
              </p>
            </div>
          ) : filteredEvents.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredEvents.map(({ event, role, status }) => (
                <div
                  key={event.id}
                  className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-subtle flex flex-col justify-between hover:border-slate-300 transition-all"
                >
                  <div className="p-4 flex items-start space-x-3.5">
                    {/* Event Poster */}
                    { }
                    <MediaImage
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
                  { }
                  <MediaImage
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
                        Published by {jnl.author?.name || profile.name}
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

                        <MediaImage
                          key={idx}
                          src={url}
                          alt="Post Media"
                          className="w-full h-40 rounded-xl object-cover border border-slate-100"
                        />
                      ))}
                    </div>
                  )}

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                    <span>{post.likes} likes</span>
                    <span>{post.commentsCount} comments</span>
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
