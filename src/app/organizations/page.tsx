'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useOrganiceStore } from '@/lib/store';
import {
  Building2,
  ShieldCheck,
  Search,
  Users,
  Star,
  ExternalLink,
  ArrowRight,
  Filter,
  CheckCircle,
} from 'lucide-react';

export default function OrganizationsDirectoryPage() {
  const { organizations } = useOrganiceStore();
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [verifiedOnly, setVerifiedOnly] = useState(false);

  const categories = [
    'ALL',
    'Technology & Engineering',
    'Student Government & Council',
    'Environment & Social Impact',
    'Technology & Robotics',
    'Arts & Culture',
  ];

  const filtered = organizations.filter((org) => {
    const matchesSearch =
      org.name.toLowerCase().includes(search.toLowerCase()) ||
      org.category.toLowerCase().includes(search.toLowerCase()) ||
      org.mission.toLowerCase().includes(search.toLowerCase());

    const matchesCat =
      selectedCategory === 'ALL' || org.category === selectedCategory;

    const matchesVerif = verifiedOnly
      ? org.verifiedStatus === 'VERIFIED'
      : true;

    return matchesSearch && matchesCat && matchesVerif;
  });

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      {/* Title & Introduction */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Organization Directory
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Explore verified student councils, engineering clubs, and non-profits
          </p>
        </div>

        <Link
          href="/verification"
          className="inline-flex items-center space-x-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-colors self-start"
        >
          <ShieldCheck className="w-4 h-4" />
          <span>Apply for Organization Verification</span>
        </Link>
      </div>

      {/* Filters & Search Toolbar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-subtle space-y-3">
        <div className="flex flex-col sm:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by organization name, university, or mission..."
              className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-9 pr-3 py-2 text-xs focus:outline-none focus:bg-white focus:border-emerald-500"
            />
          </div>

          <label className="flex items-center space-x-2 text-xs font-medium text-slate-700 cursor-pointer self-start sm:self-center">
            <input
              type="checkbox"
              checked={verifiedOnly}
              onChange={(e) => setVerifiedOnly(e.target.checked)}
              className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            <span>Verified Organizations Only</span>
          </label>
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-colors ${
                selectedCategory === cat
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {cat === 'ALL' ? 'All Categories' : cat}
            </button>
          ))}
        </div>
      </div>

      {/* Organization Cards Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500 space-y-3">
          <Building2 className="w-8 h-8 text-slate-300 mx-auto" />
          <h3 className="text-sm font-bold text-slate-900">No Organizations Found</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            No campus clubs or student societies matched your search criteria. Try clearing filters or searching with a different term.
          </p>
          <div className="pt-1">
            <button
              onClick={() => {
                setSearch('');
                setSelectedCategory('ALL');
                setVerifiedOnly(false);
              }}
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold shadow-sm transition-colors"
            >
              Reset Filters
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filtered.map((org) => (
          <div
            key={org.id}
            className="bg-white rounded-2xl border border-slate-200 shadow-subtle hover:shadow-card transition-shadow flex flex-col overflow-hidden"
          >
            {/* Cover image banner */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={org.coverImage}
              alt={org.name}
              className="w-full h-28 object-cover border-b border-slate-100"
            />

            <div className="p-5 flex-1 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between -mt-10 mb-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={org.logo}
                    alt={org.name}
                    className="w-14 h-14 rounded-xl object-cover border-2 border-white shadow-md bg-white"
                  />
                  {org.verifiedStatus === 'VERIFIED' ? (
                    <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                      <ShieldCheck className="w-3 h-3 text-emerald-600" />
                      <span>Verified</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600">
                      <span>{org.verificationBadgeLabel}</span>
                    </span>
                  )}
                </div>

                <h3 className="text-sm font-bold text-slate-900 leading-snug">
                  {org.name}
                </h3>
                <p className="text-[11px] font-medium text-emerald-700 mt-0.5">
                  {org.category}
                </p>

                <p className="text-xs text-slate-600 mt-2 line-clamp-2 leading-relaxed">
                  {org.description}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                <div className="flex items-center space-x-3 text-slate-500 text-[11px]">
                  <span className="flex items-center space-x-1">
                    <Users className="w-3.5 h-3.5 text-slate-400" />
                    <span>{org.memberCount} members</span>
                  </span>
                  <span className="flex items-center space-x-1 text-amber-600 font-semibold">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    <span>{org.rating} ({org.reviewCount})</span>
                  </span>
                </div>

                <Link
                  href={`/org/${org.slug}`}
                  className="font-bold text-emerald-700 hover:text-emerald-800 flex items-center space-x-1"
                >
                  <span>Profile</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            </div>
          </div>
        ))}
        </div>
      )}
    </div>
  );
}
