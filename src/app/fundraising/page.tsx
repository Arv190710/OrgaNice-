'use client';

import { MediaImage } from '@/components/ui/MediaImage';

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

  // Allow viewing all organizations by default or switching to a specific organization
  const [selectedOrgId, setSelectedOrgId] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'COMPLETED' | 'PAUSED'>('ALL');
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // New campaign form state
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newCategory, setNewCategory] = useState('STEM & Robotics');
  const [newTarget, setNewTarget] = useState<number>(20000000);
  const [newDeadline, setNewDeadline] = useState('2026-12-31');

  const managedOrgId = useMemo(() => {
    if (selectedOrgId !== 'ALL') return selectedOrgId;
    if (activePersona.organizationId) return activePersona.organizationId;
    const userMembership = memberships.find((m) => m.userId === activePersona.id);
    if (userMembership) return userMembership.organizationId;
    return organizations[0]?.id || '';
  }, [selectedOrgId, activePersona, memberships, organizations]);

  const selectedOrg = organizations.find((o) => o.id === managedOrgId) || organizations[0];

  // RBAC permissions check for the currently selected/managed organization
  const canManageSelectedOrg = useMemo(() => {
    if (
      activePersona.role === 'PLATFORM_ADMIN' ||
      activePersona.role === 'INSTITUTION_ADMIN'
    ) {
      return true;
    }
    const membership = memberships.find(
      (m) => m.organizationId === managedOrgId && m.userId === activePersona.id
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
      activePersona.organizationId === managedOrgId &&
      (activePersona.role === 'ORG_OWNER' ||
        activePersona.role === 'ORG_ADMIN' ||
        activePersona.role === 'TREASURER')
    ) {
      return true;
    }
    return false;
  }, [activePersona, memberships, managedOrgId]);

  // Filter campaigns by selected organization when a specific organization is chosen
  const orgCampaigns = useMemo(() => {
    if (selectedOrgId === 'ALL') return campaigns;
    return campaigns.filter((c) => c.organizationId === selectedOrgId);
  }, [campaigns, selectedOrgId]);

  // Apply search and status filters
  const filteredCampaigns = useMemo(() => {
    return orgCampaigns.filter((c) => {
      const matchesSearch =
        c.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.organizationName.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesStatus =
        statusFilter === 'ALL' || c.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [orgCampaigns, searchQuery, statusFilter]);

  const getCampaignCoverImage = (camp: CampaignItem) => {
    if (camp.category.toLowerCase().includes('ecology') || camp.category.toLowerCase().includes('social')) {
      return 'https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?w=800&auto=format&fit=crop&q=80';
    }
    if (camp.category.toLowerCase().includes('community') || camp.category.toLowerCase().includes('welfare')) {
      return 'https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?w=800&auto=format&fit=crop&q=80';
    }
    return 'https://images.unsplash.com/photo-1509062522246-3755977927d7?w=800&auto=format&fit=crop&q=80';
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newDescription.trim() || !selectedOrg) return;

    try {
      setCreateError(null);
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
      setCreateError(err.message);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Page Header matching Mockup Screen 6 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Fundraising
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Support meaningful causes from trusted organizations.
          </p>
        </div>

        {/* Action Button */}
        <div className="flex items-center space-x-2 self-start sm:self-auto">
          {canManageSelectedOrg ? (
            <button
              onClick={() => setCreateModalOpen(true)}
              className="px-5 py-2 bg-emerald-950 hover:bg-emerald-900 text-white rounded-full text-xs font-semibold shadow-xs transition-colors flex items-center space-x-1.5"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Launch Campaign</span>
            </button>
          ) : (
            <Link
              href="/dashboard/finance"
              className="px-4 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-full text-xs font-semibold shadow-2xs transition-colors flex items-center space-x-1.5"
            >
              <Wallet className="w-3.5 h-3.5 text-emerald-700" />
              <span>Public Ledgers</span>
            </Link>
          )}
        </div>
      </div>

      {/* Filter and Search Bar matching Mockup Screen 6 */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 pt-1">
        {/* Left: Organization Selector & Campaign Search */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1 max-w-xl">
          {/* Organization Dropdown */}
          <div className="relative min-w-[200px]">
            <label className="sr-only">Select Organization:</label>
            <select
              value={selectedOrgId}
              onChange={(e) => setSelectedOrgId(e.target.value)}
              className="w-full appearance-none bg-white hover:bg-slate-50 border border-slate-200 rounded-full pl-4 pr-9 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:border-emerald-600 transition-colors shadow-2xs cursor-pointer"
            >
              <option value="ALL">All Organizations</option>
              {organizations.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name}
                </option>
              ))}
            </select>
            <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs">
              ▾
            </span>
          </div>

          {/* Search campaigns... */}
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search campaigns..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-white border border-slate-200 rounded-full pl-9 pr-4 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-emerald-600 transition-colors shadow-2xs"
            />
          </div>
        </div>

        {/* Right: Status Tabs: All, Active, Ended */}
        <div className="flex items-center gap-1.5 self-start sm:self-auto">
          {(['ALL', 'ACTIVE', 'COMPLETED'] as const).map((status) => {
            const isSelected = statusFilter === status;
            const label = status === 'ALL' ? 'All' : status === 'ACTIVE' ? 'Active' : 'Ended';
            return (
              <button
                key={status}
                onClick={() => setStatusFilter(status)}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${
                  isSelected
                    ? 'bg-emerald-950 text-white shadow-2xs'
                    : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Campaign Cards Grid (3 across matching Mockup Screen 6) */}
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
                className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-2xs hover:shadow-md transition-all flex flex-col justify-between group"
              >
                <div>
                  {/* Campaign Image */}
                  <div className="relative aspect-[16/10] w-full bg-slate-100 overflow-hidden">
                    { }
                    <MediaImage
                      src={getCampaignCoverImage(camp)}
                      alt={camp.title}
                      className="w-full h-full object-cover group-hover:scale-102 transition-transform duration-300"
                    />
                  </div>

                  {/* Campaign Body */}
                  <div className="p-4 space-y-3">
                    {/* Header row: Org logo + Title + Org name + Active badge */}
                    <div className="flex items-start gap-2.5">
                      { }
                      <MediaImage
                        src={camp.organizationLogo || selectedOrg?.logo}
                        alt=""
                        className="w-8 h-8 rounded-lg object-cover border border-slate-200 shrink-0 mt-0.5"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1">
                          <h3 className="text-sm font-bold text-slate-900 group-hover:text-emerald-950 truncate">
                            {camp.title}
                          </h3>
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full shrink-0">
                            {camp.status === 'ACTIVE' ? 'Active' : camp.status}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 font-medium truncate mt-0.5">
                          {camp.organizationName}
                        </p>
                      </div>
                    </div>

                    {/* Financial Progress Bar */}
                    <div className="space-y-1.5 pt-1">
                      <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                        <div
                          className="bg-emerald-600 h-2 rounded-full transition-all duration-500"
                          style={{ width: `${percent}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                        <span>Rp {camp.currentAmount.toLocaleString('id-ID')}</span>
                        <span className="text-slate-400 font-normal">/ Rp {camp.targetAmount.toLocaleString('id-ID')}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bottom row: Ends in X days + View Details → */}
                <div className="p-4 pt-1 flex items-center justify-between border-t border-slate-100 text-xs">
                  <span className="text-slate-500 font-medium">
                    ⏰ Deadline: {camp.deadline}
                  </span>

                  <Link
                    href={`/fundraising/${camp.id}`}
                    className="py-1.5 px-4 rounded-full border border-slate-200 hover:border-emerald-700 hover:text-emerald-950 hover:bg-emerald-50/40 text-xs font-semibold text-slate-700 transition-colors"
                  >
                    View Details →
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
              No Campaigns Found
            </h3>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              {searchQuery
                ? `No campaigns matched the query "${searchQuery}". Try adjusting your keywords or clearing the filter.`
                : `No active fundraising drives match your current organization or status filter.`}
            </p>
          </div>

          <div className="flex items-center justify-center gap-3 pt-2">
            {(searchQuery || selectedOrgId !== 'ALL' || statusFilter !== 'ALL') && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setSelectedOrgId('ALL');
                  setStatusFilter('ALL');
                }}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-semibold transition-colors"
              >
                Reset Filters
              </button>
            )}
            {canManageSelectedOrg && (
              <button
                onClick={() => setCreateModalOpen(true)}
                className="px-4 py-2 bg-emerald-950 hover:bg-emerald-900 text-white rounded-xl text-xs font-semibold transition-colors flex items-center space-x-1.5"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Create campaign</span>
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
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-brand-600"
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
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-brand-600"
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
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-brand-600"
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
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-brand-600"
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
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-brand-600"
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
