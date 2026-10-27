'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { useOrganiceStore } from '@/lib/store';
import {
  HeartHandshake,
  Building2,
  ShieldCheck,
  Search,
  Filter,
  Calendar,
  ArrowRight,
  TrendingUp,
  PlusCircle,
  ExternalLink,
  Users,
  AlertCircle,
  Wallet,
  CheckCircle2,
  Lock,
} from 'lucide-react';
import { CampaignItem } from '@/lib/types';

export default function FundraisingPage() {
  const {
    campaigns,
    organizations,
    activePersona,
    memberships,
    createCampaign,
  } = useOrganiceStore();

  // Determine initial organization:
  // User's managed organization if leader/treasurer, or first affiliated org, or premier verified org
  const initialOrgId = useMemo(() => {
    if (activePersona.organizationId) {
      return activePersona.organizationId;
    }
    const userMembership = memberships.find((m) => m.userId === activePersona.id);
    if (userMembership) {
      return userMembership.organizationId;
    }
    const verifiedOrg = organizations.find((o) => o.verifiedStatus === 'VERIFIED');
    return verifiedOrg ? verifiedOrg.id : organizations[0]?.id || '';
  }, [activePersona, memberships, organizations]);

  const [selectedOrgId, setSelectedOrgId] = useState<string>(initialOrgId);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'COMPLETED' | 'PAUSED'>('ALL');
  const [createModalOpen, setCreateModalOpen] = useState(false);

  // New campaign form state
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newCategory, setNewCategory] = useState('STEM & Robotics');
  const [newTarget, setNewTarget] = useState<number>(20000000);
  const [newDeadline, setNewDeadline] = useState('2026-12-31');

  const selectedOrg = organizations.find((o) => o.id === selectedOrgId) || organizations[0];

  // RBAC permissions check for the currently selected organization
  const canManageSelectedOrg = useMemo(() => {
    if (
      activePersona.role === 'PLATFORM_ADMIN' ||
      activePersona.role === 'INSTITUTION_ADMIN'
    ) {
      return true;
    }
    // Check if user is owner/admin/treasurer of this organization
    const membership = memberships.find(
      (m) => m.organizationId === selectedOrgId && m.userId === activePersona.id
    );
    if (membership) {
      const lowerRole = membership.role.toLowerCase();
      if (
        lowerRole.includes('president') ||
        lowerRole.includes('treasurer') ||
        lowerRole.includes('admin') ||
        lowerRole.includes('leader')
      ) {
        return true;
      }
    }
    if (
      activePersona.organizationId === selectedOrgId &&
      (activePersona.role === 'ORG_OWNER' ||
        activePersona.role === 'ORG_ADMIN' ||
        activePersona.role === 'TREASURER')
    ) {
      return true;
    }
    return false;
  }, [activePersona, memberships, selectedOrgId]);

  // Strictly filter campaigns by selected organization only
  const orgCampaigns = useMemo(() => {
    return campaigns.filter((c) => c.organizationId === selectedOrgId);
  }, [campaigns, selectedOrgId]);

  // Apply search and status filters
  const filteredCampaigns = useMemo(() => {
    return orgCampaigns.filter((c) => {
      const matchesSearch =
        c.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.category.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesStatus =
        statusFilter === 'ALL' || c.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [orgCampaigns, searchQuery, statusFilter]);

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newDescription.trim() || !selectedOrg) return;

    try {
      createCampaign({
        organizationId: selectedOrg.id,
        organizationName: selectedOrg.name,
        organizationLogo: selectedOrg.logo,
        isOrganizerVerified: selectedOrg.verifiedStatus === 'VERIFIED',
        title: newTitle,
        slug: newTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        description: newDescription,
        category: newCategory,
        targetAmount: Number(newTarget),
        deadline: newDeadline,
        status: 'ACTIVE',
        bankInfo: {
          bankName: 'Bank Mandiri',
          accountNumber: '127-00-1092837-4',
          accountHolder: selectedOrg.name,
          qrisImageUrl: 'https://images.unsplash.com/photo-1556742049-0a67c5574f73?w=400&h=400&fit=crop',
        },
      });
      setCreateModalOpen(false);
      setNewTitle('');
      setNewDescription('');
    } catch (err: any) {
      alert(err.message);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-8">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <div className="flex items-center space-x-2">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
              Transparent Grants & Fundraising
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-2">
            Organization-Specific Campaigns
          </h1>
          <p className="text-xs text-slate-500 mt-1 max-w-2xl leading-relaxed">
            Browse and support verified university initiatives. Every campaign features
            independent audit logs, verified bank disbursements, and line-item budget allocations.
          </p>
        </div>

        {/* Leadership Management Actions */}
        <div className="flex items-center space-x-2 self-start md:self-auto">
          {canManageSelectedOrg ? (
            <>
              <button
                onClick={() => setCreateModalOpen(true)}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-colors flex items-center space-x-1.5"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Launch Campaign</span>
              </button>
              <Link
                href="/dashboard/finance"
                className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold shadow-sm transition-colors flex items-center space-x-1.5"
                title="Inspect Dual-Track Ledger"
              >
                <Wallet className="w-4 h-4" />
                <span>Ledger</span>
              </Link>
            </>
          ) : (
            <div className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-medium flex items-center space-x-1.5 border border-slate-200">
              <Lock className="w-3.5 h-3.5 text-slate-400" />
              <span>Public Donor Mode</span>
            </div>
          )}
        </div>
      </div>

      {/* Organization Selector Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-subtle space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <label className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center space-x-1.5">
            <Building2 className="w-4 h-4 text-emerald-600" />
            <span>Select Organization:</span>
          </label>

          <div className="flex-1 max-w-md">
            <select
              value={selectedOrgId}
              onChange={(e) => setSelectedOrgId(e.target.value)}
              className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 transition-all cursor-pointer"
            >
              {organizations.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name} {org.verifiedStatus === 'VERIFIED' ? '✓ (Verified)' : ''}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Active Organization Context Summary */}
        {selectedOrg && (
          <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center space-x-3.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={selectedOrg.logo}
                alt={selectedOrg.name}
                className="w-12 h-12 rounded-xl object-cover border border-slate-200 bg-white shadow-sm flex-shrink-0"
              />
              <div>
                <div className="flex items-center space-x-2">
                  <h2 className="text-sm font-bold text-slate-900">
                    {selectedOrg.name}
                  </h2>
                  {selectedOrg.verifiedStatus === 'VERIFIED' && (
                    <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                      <ShieldCheck className="w-3 h-3 text-emerald-600" />
                      <span>{selectedOrg.verificationBadgeLabel}</span>
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-0.5 line-clamp-1 max-w-xl">
                  {selectedOrg.mission}
                </p>
              </div>
            </div>

            <Link
              href={`/org/${selectedOrg.slug}`}
              className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 inline-flex items-center space-x-1 whitespace-nowrap self-start sm:self-auto"
            >
              <span>View Club Profile</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder={`Search ${selectedOrg?.name || 'organization'} campaigns...`}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 transition-all"
          />
        </div>

        <div className="flex items-center space-x-1.5 bg-white p-1 rounded-xl border border-slate-200 self-start sm:self-auto">
          {(['ALL', 'ACTIVE', 'COMPLETED', 'PAUSED'] as const).map((status) => (
            <button
              key={status}
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                statusFilter === status
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              {status === 'ALL' ? 'All Statuses' : status.charAt(0) + status.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Campaign Cards Grid */}
      {filteredCampaigns.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCampaigns.map((camp) => {
            const percent = Math.min(
              100,
              Math.round((camp.currentAmount / camp.targetAmount) * 100)
            );

            return (
              <div
                key={camp.id}
                className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-subtle hover:shadow-md transition-shadow flex flex-col"
              >
                {/* Campaign Image */}
                <div className="relative h-44 bg-slate-100 overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={
                      camp.bankInfo?.qrisImageUrl ||
                      'https://images.unsplash.com/photo-1556742049-0a67c5574f73?w=600&fit=crop'
                    }
                    alt={camp.title}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-3 right-3">
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border shadow-sm ${
                        camp.status === 'ACTIVE'
                          ? 'bg-emerald-500 text-white border-emerald-600'
                          : camp.status === 'COMPLETED'
                          ? 'bg-blue-600 text-white border-blue-700'
                          : 'bg-amber-500 text-white border-amber-600'
                      }`}
                    >
                      {camp.status}
                    </span>
                  </div>
                  <div className="absolute bottom-3 left-3">
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-slate-900/80 backdrop-blur-sm text-white">
                      {camp.category}
                    </span>
                  </div>
                </div>

                {/* Campaign Body */}
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 line-clamp-2 leading-snug">
                      {camp.title}
                    </h3>
                    <p className="text-xs text-slate-500 mt-2 line-clamp-2 leading-relaxed">
                      {camp.description}
                    </p>
                  </div>

                  {/* Financial Progress Metrics */}
                  <div className="space-y-2 pt-3 border-t border-slate-100">
                    <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-emerald-600 h-2 rounded-full transition-all duration-500"
                        style={{ width: `${percent}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <div>
                        <span className="text-[10px] text-slate-500 block">Raised</span>
                        <span className="font-bold text-emerald-700">
                          Rp {camp.currentAmount.toLocaleString()}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] text-slate-500 block">Goal</span>
                        <span className="font-bold text-slate-900">
                          Rp {camp.targetAmount.toLocaleString()}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                      <span>{camp.donorCount} verified donors</span>
                      <span>Deadline: {camp.deadline}</span>
                    </div>
                  </div>

                  {/* CTA Link */}
                  <Link
                    href={`/fundraising/${camp.id}`}
                    className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl transition-colors flex items-center justify-center space-x-1.5 shadow-sm"
                  >
                    <span>Inspect & Donate</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Empty State */
        <div className="p-12 text-center bg-white rounded-2xl border border-slate-200 shadow-subtle space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <HeartHandshake className="w-6 h-6 text-slate-400" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              No Campaigns Found for {selectedOrg?.name}
            </h3>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              {searchQuery
                ? `No campaigns matched the query "${searchQuery}". Try adjusting your keywords or clearing the filter.`
                : `${selectedOrg?.name} does not currently have any active fundraising drives under this filter.`}
            </p>
          </div>

          <div className="flex items-center justify-center gap-3 pt-2">
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-semibold transition-colors"
              >
                Clear Search
              </button>
            )}
            {canManageSelectedOrg && (
              <button
                onClick={() => setCreateModalOpen(true)}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold transition-colors flex items-center space-x-1.5"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Launch New Campaign</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Leadership Launch Campaign Modal */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Launch Organization Campaign
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Publishing under {selectedOrg?.name} letterhead
                </p>
              </div>
              <button
                onClick={() => setCreateModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 text-xs font-semibold p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Campaign Title
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Funding Student Autonomous Rover for RoboCup 2026"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Category
                  </label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-500"
                  >
                    <option value="STEM & Robotics">STEM & Robotics</option>
                    <option value="Social Impact">Social Impact & Ecology</option>
                    <option value="Community Welfare">Community Welfare</option>
                    <option value="Student Innovation">Student Innovation</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Funding Target (Rp)
                  </label>
                  <input
                    type="number"
                    min={1000000}
                    step={1000000}
                    required
                    value={newTarget}
                    onChange={(e) => setNewTarget(Number(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Campaign Deadline
                </label>
                <input
                  type="date"
                  required
                  value={newDeadline}
                  onChange={(e) => setNewDeadline(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Description & Objective
                </label>
                <textarea
                  required
                  rows={3}
                  placeholder="Detail what equipment or materials will be purchased with donor contributions..."
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-500"
                />
              </div>

              <div className="p-3 rounded-xl bg-emerald-50 text-[11px] text-emerald-900 flex items-start space-x-2 border border-emerald-200">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                <span>
                  Disbursements are logged with verified dual-entry receipt tracking. Private bank details remain protected in accordance with platform security policies.
                </span>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-colors"
                >
                  Confirm & List Campaign
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
