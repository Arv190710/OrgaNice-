'use client';

import { MediaImage } from '@/components/ui/MediaImage';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { useOrganiceStore } from '@/lib/store';
import { isOrganizationFollowedBy } from '@/lib/relationships';
import {
  Building2,
  Search,
  Filter,
  CheckCircle2,
  LayoutGrid,
  List,
  UserCheck,
  Clock,
} from 'lucide-react';

export default function OrganizationsDirectoryPage() {
  const {
    organizations,
    activePersona,
    memberships,
    addOrganizationMembership,
    followOrganization,
    unfollowOrganization,
    follows,
  } = useOrganiceStore();
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [showFilterMenu, setShowFilterMenu] = useState(false);
  const [viewMode, setViewMode] = useState<'DIRECTORY' | 'COMPARE'>('DIRECTORY');

  const categories = useMemo(() => {
    const unique = Array.from(new Set(organizations.map((o) => o.category)));
    return ['ALL', ...unique];
  }, [organizations]);

  const filtered = useMemo(() => {
    return organizations.filter((org) => {
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        org.name.toLowerCase().includes(q) ||
        org.category.toLowerCase().includes(q) ||
        org.mission.toLowerCase().includes(q) ||
        Boolean(org.institutionAffiliation && org.institutionAffiliation.toLowerCase().includes(q));

      const matchesCat =
        selectedCategory === 'ALL' || org.category === selectedCategory;

      return matchesSearch && matchesCat;
    });
  }, [organizations, search, selectedCategory]);

  const getMembershipForOrg = (organizationId: string) => {
    return (memberships || []).find(
      (m) => m.organizationId === organizationId && m.userId === activePersona.id
    );
  };

  const handleQuickJoinRequest = (organizationId: string) => {
    const existing = getMembershipForOrg(organizationId);
    if (existing) return;
    addOrganizationMembership({
      organizationId,
      userId: activePersona.id,
      role: 'General Member Applicant',
      status: 'PENDING',
    });
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Title & Introduction matching Mockup Screen 5 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Organizations
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Explore and join communities that share your interests.
          </p>
        </div>

        <Link
          href="/verification"
          className="inline-flex items-center space-x-1.5 px-5 py-2 bg-emerald-950 hover:bg-emerald-900 text-white rounded-full text-xs font-semibold shadow-xs transition-colors self-start"
        >
          <span>Create +</span>
        </Link>
      </div>

      {/* Search Bar & Filter Button matching Mockup Screen 5 */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search organizations..."
            className="w-full bg-white border border-slate-200 rounded-full pl-10 pr-4 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-emerald-600 transition-colors shadow-2xs"
          />
        </div>

        <div className="relative">
          <button
            onClick={() => setShowFilterMenu((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-full text-xs font-semibold text-slate-700 shadow-2xs transition-colors"
          >
            <Filter className="w-3.5 h-3.5 text-slate-500" />
            <span>Filter ▾</span>
          </button>

          {showFilterMenu && (
            <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-lg border border-slate-200 py-2 z-30">
              <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Filter by Category
              </div>
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => {
                    setSelectedCategory(cat);
                    setShowFilterMenu(false);
                  }}
                  className={`w-full text-left px-3 py-1.5 text-xs transition-colors ${
                    selectedCategory === cat
                      ? 'bg-emerald-50 text-emerald-950 font-bold'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {cat === 'ALL' ? 'All Categories' : cat}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center bg-white p-1 rounded-full border border-slate-200 shadow-2xs">
          <button
            type="button"
            onClick={() => setViewMode('DIRECTORY')}
            aria-label="Directory cards view"
            className={`p-1.5 rounded-full transition-colors ${
              viewMode === 'DIRECTORY'
                ? 'bg-emerald-950 text-white'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('COMPARE')}
            aria-label="Comparison table view"
            className={`p-1.5 rounded-full transition-colors ${
              viewMode === 'COMPARE'
                ? 'bg-emerald-950 text-white'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <List className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Organization Cards Grid (3 columns matching Mockup Screen 5) */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center text-slate-500 space-y-3">
          <Building2 className="w-8 h-8 text-slate-300 mx-auto" />
          <h3 className="text-sm font-bold text-slate-900">No Organizations Found</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            No campus clubs or student societies matched your search criteria.
          </p>
          <button
            onClick={() => {
              setSearch('');
              setSelectedCategory('ALL');
            }}
            className="px-4 py-2 bg-emerald-950 hover:bg-emerald-900 text-white rounded-full text-xs font-semibold transition-colors"
          >
            Reset Search
          </button>
        </div>
      ) : viewMode === 'COMPARE' ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Organization</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Members</th>
                <th className="py-3 px-4">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.map((org) => {
                const isFollowing = isOrganizationFollowedBy(follows, activePersona.id, org.id);
                const membership = getMembershipForOrg(org.id);
                return (
                  <tr key={org.id} className="hover:bg-slate-50/80">
                    <td className="py-3 px-4 font-bold text-slate-900">
                      <Link href={`/org/${org.slug || org.id}`} className="hover:text-emerald-800">
                        {org.name}
                      </Link>
                    </td>
                    <td className="py-3 px-4 text-slate-600">{org.category}</td>
                    <td className="py-3 px-4 text-slate-600">{org.memberCount}</td>
                    <td className="py-3 px-4 flex items-center gap-2">
                      {!membership && (
                        <button
                          type="button"
                          onClick={() => handleQuickJoinRequest(org.id)}
                          className="px-3 py-1 rounded-full bg-emerald-950 text-white text-xs font-semibold"
                        >
                          Request to join
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          isFollowing ? unfollowOrganization(org.id) : followOrganization(org.id)
                        }
                        className="px-3 py-1 rounded-full border border-slate-300 text-xs font-semibold"
                      >
                        {isFollowing ? 'Following' : 'Follow'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((org) => {
            const isFollowing = isOrganizationFollowedBy(follows, activePersona.id, org.id);
            const membership = getMembershipForOrg(org.id);

            return (
              <div
                key={org.id}
                className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-2xs hover:shadow-md transition-all flex flex-col justify-between group"
              >
                <div>
                  {/* Banner Photo on Top */}
                  <div className="h-28 bg-gradient-to-r from-emerald-950 via-slate-800 to-slate-900 relative overflow-hidden">
                    { }
                    <MediaImage
                      src="https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=600&auto=format&fit=crop&q=80"
                      alt=""
                      className="w-full h-full object-cover opacity-50 group-hover:scale-105 transition-transform duration-500"
                    />
                  </div>

                  {/* Logo overlapping banner in bottom-left */}
                  <div className="px-5 pb-4 -mt-7">
                    { }
                    <MediaImage
                      src={org.logo}
                      alt={org.name}
                      className="w-14 h-14 rounded-xl object-cover border-2 border-white shadow-xs bg-white"
                    />

                    {/* Content below banner */}
                    <div className="mt-2.5">
                      <Link
                        href={`/org/${org.slug || org.id}`}
                        className="text-base font-bold text-slate-900 hover:text-emerald-950 flex items-center gap-1 transition-colors"
                      >
                        <span className="truncate">{org.name}</span>
                        {org.verifiedStatus === 'VERIFIED' && (
                          <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        )}
                      </Link>

                      <p className="text-xs text-slate-500 font-medium mt-0.5">
                        {org.category}
                      </p>

                      <p className="text-xs text-slate-600 mt-2 line-clamp-2 leading-relaxed">
                        {org.description}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Follow & Join Button Actions */}
                <div className="px-5 pb-5 pt-1 flex items-center justify-between border-t border-slate-100 text-xs gap-2">
                  <span className="text-slate-500 font-medium">
                    {org.memberCount} members
                  </span>

                  <div className="flex items-center gap-1.5">
                    {membership?.status === 'ACTIVE' ? (
                      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-[11px] font-semibold">
                        <UserCheck className="w-3 h-3" />
                        <span>Member</span>
                      </span>
                    ) : membership?.status === 'PENDING' ? (
                      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-50 text-amber-800 text-[11px] font-semibold">
                        <Clock className="w-3 h-3" />
                        <span>Pending</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleQuickJoinRequest(org.id)}
                        className="px-3.5 py-1.5 rounded-full bg-emerald-950 hover:bg-emerald-900 text-white text-xs font-semibold transition-all"
                      >
                        Request to join
                      </button>
                    )}

                    <button
                      onClick={() => {
                        if (isFollowing) {
                          unfollowOrganization(org.id);
                        } else {
                          followOrganization(org.id);
                        }
                      }}
                      className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all shadow-2xs ${
                        isFollowing
                          ? 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          : 'border border-slate-300 text-slate-800 hover:border-emerald-700 hover:text-emerald-950 hover:bg-emerald-50/50'
                      }`}
                    >
                      {isFollowing ? 'Following' : 'Follow'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
