'use client';

import { MediaImage } from '@/components/ui/MediaImage';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { useOrganiceStore } from '@/lib/store';
import { isPersonaPrivate } from '@/lib/search';
import { areConnected, canViewProfileField, getConnection, isOrganizationFollowedBy, isUserFollowedBy } from '@/lib/relationships';
import { ConnectionButton } from '@/components/profile/ConnectionButton';
import {
  Users,
  Search,
  Building2,
  CheckCircle2,
  UserPlus,
  UserCheck,
  MessageSquare,
  ExternalLink,
  GraduationCap,
  Filter,
  Check,
} from 'lucide-react';

export default function DemoConnections() {
  const {
    activePersona,
    personas,
    organizations,
    memberships,
    connections,
    userFollows,
    follows,
    followUser,
    unfollowUser,
    followOrganization,
    unfollowOrganization,
  } = useOrganiceStore();

  const [activeTab, setActiveTab] = useState<'ALL' | 'MY_CONNECTIONS' | 'FOLLOWING' | 'ORGANIZATIONS' | 'REQUESTS'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedInstitution, setSelectedInstitution] = useState<string>('ALL');

  // Derive from the subscribed relationship arrays, so changes are visible immediately.
  const otherPeople = personas.filter((person) => {
    if (person.id === activePersona.id) return false;
    const connection = getConnection(connections, activePersona.id, person.id);
    return !isPersonaPrivate(person) || connection?.status === 'CONNECTED' || connection?.status === 'PENDING';
  });
  const institutions = Array.from(new Set(otherPeople.flatMap((person) =>
    canViewProfileField(person, 'institutionAffiliation', activePersona.id, connections) && person.institutionAffiliation
      ? [person.institutionAffiliation] : []
  )));
  const filteredPeople = otherPeople.filter((person) => {
    const connection = getConnection(connections, activePersona.id, person.id);
    if (activeTab === 'MY_CONNECTIONS' && connection?.status !== 'CONNECTED') return false;
    if (activeTab === 'REQUESTS' && connection?.status !== 'PENDING') return false;
    if (activeTab === 'FOLLOWING' && !userFollows.some((follow) =>
      follow.userId === activePersona.id && follow.targetUserId === person.id)) return false;
    const canSeeInstitution = canViewProfileField(person, 'institutionAffiliation', activePersona.id, connections);
    if (selectedInstitution !== 'ALL' && (!canSeeInstitution || person.institutionAffiliation !== selectedInstitution)) return false;
    const searchable = [person.name, person.handle, person.roleTitle,
      canSeeInstitution ? person.institutionAffiliation : '',
      canViewProfileField(person, 'skills', activePersona.id, connections) ? person.skills?.join(' ') : '',
    ].filter(Boolean).join(' ').toLowerCase();
    return searchable.includes(searchQuery.trim().toLowerCase());
  });

  // Filtered organizations for organizations tab
  const filteredOrganizations = useMemo(() => {
    return organizations.filter((org) => {
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesName = org.name.toLowerCase().includes(query);
        const matchesCat = org.category.toLowerCase().includes(query);
        const matchesInst = org.institutionAffiliation?.toLowerCase().includes(query);
        return matchesName || matchesCat || matchesInst;
      }
      return true;
    });
  }, [organizations, searchQuery]);

  const connectedCount = otherPeople.filter((p) => areConnected(connections, activePersona.id, p.id)).length;
  const followedPeopleCount = userFollows.filter((f) => f.userId === activePersona.id).length;
  const followedOrgCount = follows.filter((f) => f.userId === activePersona.id).length;
  const requestCount = connections.filter((c) => c.status === 'PENDING' &&
    (c.userId === activePersona.id || c.targetUserId === activePersona.id)).length;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-2xs">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
              Connections
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-2xl">
              Follow peers for feed updates, establish mutual connections with student leaders and faculty advisors, or message collaborators directly.
            </p>
          </div>

          {/* Quick Relationship Summary */}
          <div className="grid grid-cols-3 gap-2 w-full xl:w-auto xl:shrink-0">
            <div className="bg-[#F4F7F5] border border-slate-200/80 rounded-xl px-2 py-2.5 text-center min-w-0">
              <span className="block text-xl font-extrabold text-slate-900">{connectedCount}</span>
              <span className="text-xs font-medium text-slate-600 break-words">Connections</span>
            </div>
            <div className="bg-[#F4F7F5] border border-slate-200/80 rounded-xl px-2 py-2.5 text-center min-w-0">
              <span className="block text-xl font-extrabold text-slate-900">{followedPeopleCount}</span>
              <span className="text-xs font-medium text-slate-600 break-words">Following</span>
            </div>
            <div className="bg-[#F4F7F5] border border-slate-200/80 rounded-xl px-2 py-2.5 text-center min-w-0">
              <span className="block text-xl font-extrabold text-slate-900">{followedOrgCount}</span>
              <span className="text-xs font-medium text-slate-600 break-words">Followed clubs</span>
            </div>
          </div>
        </div>

        {/* Navigation Pill Tabs */}
        <div className="flex items-center gap-2 mt-5 pt-4 border-t border-slate-100 flex-wrap">
          <button
            onClick={() => setActiveTab('ALL')}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors ${
              activeTab === 'ALL'
                ? 'bg-[#14532D] text-white shadow-2xs'
                : 'bg-[#F4F7F5] text-slate-700 hover:bg-slate-200/70'
            }`}
          >
            All ({otherPeople.length})
          </button>
          <button
            onClick={() => setActiveTab('MY_CONNECTIONS')}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors ${
              activeTab === 'MY_CONNECTIONS'
                ? 'bg-[#14532D] text-white shadow-2xs'
                : 'bg-[#F4F7F5] text-slate-700 hover:bg-slate-200/70'
            }`}
          >
            Connections ({connectedCount})
          </button>
          <button
            onClick={() => setActiveTab('FOLLOWING')}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors ${
              activeTab === 'FOLLOWING'
                ? 'bg-[#14532D] text-white shadow-2xs'
                : 'bg-[#F4F7F5] text-slate-700 hover:bg-slate-200/70'
            }`}
          >
            Following ({followedPeopleCount})
          </button>
          <button
            onClick={() => setActiveTab('ORGANIZATIONS')}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors ${
              activeTab === 'ORGANIZATIONS'
                ? 'bg-[#14532D] text-white shadow-2xs'
                : 'bg-[#F4F7F5] text-slate-700 hover:bg-slate-200/70'
            }`}
          >
            Groups &amp; Organizations ({organizations.length})
          </button>
          <Link
            href="/messages"
            className="ml-auto px-4 py-1.5 rounded-full bg-[#E6F4EA] hover:bg-emerald-100 text-[#14532D] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Open Messages</span>
          </Link>
          <button
            onClick={() => setActiveTab('REQUESTS')}
            aria-pressed={activeTab === 'REQUESTS'}
            className="min-h-11 px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 hover:bg-slate-100"
          >
            Requests ({requestCount})
          </button>
        </div>
      </div>

      {/* Search and Filters Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            aria-label="Search connections and organizations"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              activeTab === 'ORGANIZATIONS'
                ? 'Search organizations by name, category, or university...'
                : 'Search people by name, role, skills, or university affiliation...'
            }
            className="w-full bg-[#F4F7F5] border border-slate-200/80 focus:border-[#15803D] focus:bg-white rounded-xl pl-9 pr-4 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none transition-colors"
          />
        </div>

        {activeTab !== 'ORGANIZATIONS' && institutions.length > 0 && (
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <select
              aria-label="Filter connections by university"
              value={selectedInstitution}
              onChange={(e) => setSelectedInstitution(e.target.value)}
              className="bg-[#F4F7F5] border border-slate-200/80 text-slate-700 text-xs font-semibold rounded-xl px-3 py-2 focus:outline-none focus:border-[#15803D] w-full sm:w-auto"
            >
              <option value="ALL">All Universities</option>
              {institutions.map((inst) => (
                <option key={inst} value={inst}>
                  {inst}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Content Stream */}
      {activeTab === 'ORGANIZATIONS' ? (
        filteredOrganizations.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
            <Building2 className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">No organizations match your query</p>
            <p className="text-xs text-slate-500 mt-1">Try clearing search terms to discover registered clubs.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredOrganizations.map((org) => {
              const isFollowed = isOrganizationFollowedBy(follows, activePersona.id, org.id);
              return (
                <div
                  key={org.id}
                  className="bg-white rounded-xl border border-slate-200 p-5 shadow-subtle hover:border-slate-300 transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      { }
                      <MediaImage
                        src={org.logo}
                        alt={org.name}
                        className="w-12 h-12 rounded-xl object-cover border border-slate-200"
                      />
                      {org.verifiedStatus === 'VERIFIED' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          <span>Verified</span>
                        </span>
                      )}
                    </div>

                    <Link
                      href={`/org/${org.slug || org.id}`}
                      className="text-sm font-bold text-slate-900 hover:text-emerald-800 transition-colors mt-3 line-clamp-1 block"
                    >
                      {org.name}
                    </Link>
                    <p className="text-xs text-slate-500 font-medium">{org.category}</p>
                    {org.institutionAffiliation && (
                      <p className="text-xs text-slate-600 flex items-center gap-1 mt-1">
                        <GraduationCap className="w-3 h-3 text-slate-400" />
                        <span>{org.institutionAffiliation}</span>
                      </p>
                    )}
                    <p className="text-xs text-slate-600 mt-2 line-clamp-2 leading-relaxed">
                      {org.description}
                    </p>
                  </div>

                  <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                    <button
                      onClick={() =>
                        isFollowed ? unfollowOrganization(org.id) : followOrganization(org.id)
                      }
                      className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 ${
                        isFollowed
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'bg-emerald-950 text-white hover:bg-emerald-900 shadow-sm'
                      }`}
                    >
                      {isFollowed ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Following</span>
                        </>
                      ) : (
                        <>
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>Follow</span>
                        </>
                      )}
                    </button>
                    <Link
                      href={`/org/${org.slug || org.id}`}
                      className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
                      title="View Club Profile"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : filteredPeople.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
          <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-700">No student profiles found</p>
          <p className="text-xs text-slate-500 mt-1">
            {activeTab === 'MY_CONNECTIONS'
              ? "You haven't established connections yet. Browse 'All People' to connect."
              : activeTab === 'FOLLOWING'
              ? "You aren't following any people yet. Follow peers to see their updates in your Following feed."
              : 'Try adjusting your search criteria.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredPeople.map((person) => {
            const connected = areConnected(connections, activePersona.id, person.id);
            const followed = isUserFollowedBy(userFollows, activePersona.id, person.id);
            const canSeeInst =
              !person.fieldVisibility?.institutionAffiliation ||
              person.fieldVisibility.institutionAffiliation === 'PUBLIC' ||
              (person.fieldVisibility.institutionAffiliation === 'CONNECTIONS_ONLY' && connected);
            const userOrgs = memberships
              .filter((m) => m.userId === person.id && m.status === 'ACTIVE')
              .map((m) => organizations.find((o) => o.id === m.organizationId))
              .filter(Boolean);

            return (
              <div
                key={person.id}
                className="bg-white rounded-xl border border-slate-200 p-5 shadow-subtle hover:border-slate-300 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start gap-3">
                    { }
                    <MediaImage
                      src={person.avatar}
                      alt={person.name}
                      className="w-12 h-12 rounded-full object-cover border border-slate-200 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Link
                          href={`/profile/${person.id}`}
                          className="text-sm font-bold text-slate-900 hover:text-emerald-800 transition-colors truncate"
                        >
                          {person.name}
                        </Link>
                        {person.isInstitutionVerified && (
                          <CheckCircle2
                            className="w-3.5 h-3.5 text-emerald-600 shrink-0"
                            aria-label="Verified Institutional Affiliation"
                          />
                        )}
                      </div>
                      <p className="text-xs text-slate-500 font-medium truncate">{person.handle}</p>
                      <p className="text-xs text-emerald-800 font-semibold mt-0.5 truncate">
                        {person.roleTitle || 'Campus Member'}
                      </p>
                    </div>
                  </div>

                  {canSeeInst && person.institutionAffiliation && (
                    <p className="text-xs text-slate-600 flex items-center gap-1.5 mt-3">
                      <GraduationCap className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{person.institutionAffiliation}</span>
                    </p>
                  )}

                  {person.bio && (
                    <p className="text-xs text-slate-600 mt-2 line-clamp-2 leading-relaxed">
                      {person.bio}
                    </p>
                  )}

                  {userOrgs.length > 0 && (
                    <p className="text-[11px] text-slate-500 mt-2 truncate">
                      Member of{' '}
                      <span className="font-semibold text-slate-700">
                        {userOrgs.map((o) => o?.name).join(', ')}
                      </span>
                    </p>
                  )}

                  {canViewProfileField(person, 'skills', activePersona.id, connections) && person.skills && person.skills.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-3">
                      {person.skills.slice(0, 3).map((skill) => (
                        <span
                          key={skill}
                          className="text-[10px] bg-slate-100 text-slate-700 font-medium px-2 py-0.5 rounded-md"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Distinct Follow, Connect, and Message actions */}
                <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-2">
                  <button
                    onClick={() =>
                      followed ? unfollowUser(person.id) : followUser(person.id)
                    }
                    className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1 ${
                      followed
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'bg-emerald-950 text-white hover:bg-emerald-900 shadow-2xs'
                    }`}
                  >
                    <span>{followed ? 'Following' : 'Follow'}</span>
                  </button>

                  <ConnectionButton targetUserId={person.id} />

                  <Link
                    href={`/messages?recipient=${person.id}`}
                    className="p-2 text-slate-600 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 rounded-lg border border-slate-200 transition-colors"
                    title="Message"
                    aria-label={`Message ${person.name}`}
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
