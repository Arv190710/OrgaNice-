'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { useOrganiceStore } from '@/lib/store';
import {
  Users,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  Building2,
  Clock,
  Check,
} from 'lucide-react';

const AVAILABLE_ORG_ROLES = [
  'President & Founder',
  'Treasurer',
  'Event Manager',
  'Committee Officer',
  'Active Member',
];

export default function OrgDashboardPage() {
  const {
    activePersona,
    organizations,
    events,
    campaigns,
    reviews,
    memberships,
    personas,
    updateMembershipRole,
  } = useOrganiceStore();

  const canManageOrg =
    activePersona.role === 'ORG_OWNER' ||
    activePersona.role === 'ORG_ADMIN' ||
    activePersona.role === 'INSTITUTION_ADMIN' ||
    activePersona.role === 'PLATFORM_ADMIN';

  const defaultOrg =
    organizations.find((o) => o.id === activePersona.organizationId) ||
    organizations[0];

  const [selectedOrgId, setSelectedOrgId] = useState(defaultOrg.id);
  const org = organizations.find((o) => o.id === selectedOrgId) || defaultOrg;

  const [aiProposalOpen, setAiProposalOpen] = useState(false);
  const [proposalDraft, setProposalDraft] = useState('');
  const [proposalTopic, setProposalTopic] = useState('');
  const [copiedProposal, setCopiedProposal] = useState(false);

  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [draftRole, setDraftRole] = useState<string>('Active Member');

  const orgEvents = useMemo(
    () => events.filter((e) => e.organizerId === org.id),
    [events, org.id]
  );

  const orgCampaigns = useMemo(
    () => campaigns.filter((c) => c.organizationId === org.id),
    [campaigns, org.id]
  );

  const orgReviews = useMemo(
    () => reviews.filter((r) => r.organizationId === org.id),
    [reviews, org.id]
  );

  const orgMemberships = useMemo(
    () => memberships.filter((m) => m.organizationId === org.id),
    [memberships, org.id]
  );

  const totalFundsRaised = useMemo(
    () => orgCampaigns.reduce((sum, c) => sum + c.currentAmount, 0),
    [orgCampaigns]
  );

  const totalTargetAmount = useMemo(
    () => orgCampaigns.reduce((sum, c) => sum + c.targetAmount, 0),
    [orgCampaigns]
  );

  const avgRating = useMemo(() => {
    if (orgReviews.length === 0) return null;
    const sum = orgReviews.reduce((acc, r) => acc + r.rating, 0);
    return (sum / orgReviews.length).toFixed(1);
  }, [orgReviews]);

  if (!canManageOrg) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
          <Building2 className="w-8 h-8" />
        </div>
        <h1 className="text-xl font-bold text-slate-900">
          Club Dashboard Restricted
        </h1>
        <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
          Access to student club administration, proposal drafting, and membership management is restricted to Organization Leaders, Officers, and Institutional Administrators.
        </p>
        <div className="p-4 bg-white rounded-xl border border-slate-200 max-w-sm mx-auto text-xs text-slate-700 space-y-2">
          <p className="font-semibold text-amber-800">
            Organization Officers Only
          </p>
          <p className="text-xs text-slate-500">
            Club Owner, Organization Admin, or Institutional Admin
          </p>
          <div className="pt-2 flex flex-col gap-2">
            <Link
              href="/dashboard/org?demo=true"
              className="inline-flex items-center justify-center space-x-1.5 px-3 py-1.5 bg-amber-50 text-amber-800 border border-amber-200 rounded-lg font-semibold hover:bg-amber-100 transition-colors"
            >
              <span>Enable Demo Switcher (?demo=true)</span>
            </Link>
            <Link
              href="/feed"
              className="inline-flex items-center justify-center px-3 py-1.5 bg-slate-100 text-slate-700 rounded-lg font-semibold hover:bg-slate-200 transition-colors"
            >
              <span>Return to Platform Feed</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const generateProposal = () => {
    setProposalDraft(
      `# Sponsorship & Collaboration Proposal: ${proposalTopic || 'Autonomous AI Drone Challenge'}\n\n` +
      `**Organizer:** ${org.name} (${org.verificationBadgeLabel})\n` +
      `**Institution:** ${org.institutionAffiliation || 'Independent Community'}\n\n` +
      `## 1. Executive Summary\n` +
      `We invite your organization to partner with ${org.name} as an official event sponsor. Our events engage student engineers and community builders in hands-on workshops and competitions.\n\n` +
      `## 2. Partnership Tiers\n` +
      `- **Platinum Sponsor (Rp 20M)**: Keynote address, branded challenge track, and verified participant networking.\n` +
      `- **Gold Sponsor (Rp 10M)**: Exhibition booth and official recognition on event pages.\n\n` +
      `## 3. Financial Transparency Commitment\n` +
      `All sponsor disbursements are logged in the OrgaNice financial ledger with itemized vendor receipts.`
    );
  };

  const handleCopyProposal = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(proposalDraft);
    }
    setCopiedProposal(true);
    setTimeout(() => setCopiedProposal(false), 2500);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      {/* Top Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center flex-wrap gap-2">
            <h1 className="text-xl font-bold text-slate-900">
              {org.name} — Management Dashboard
            </h1>
            <span className="text-xs bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold px-2 py-0.5 rounded-full">
              {org.verifiedStatus}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Logged in as: <strong>{activePersona.name}</strong> ({activePersona.roleTitle})
          </p>
        </div>

        <div className="flex items-center flex-wrap gap-2.5">
          <select
            aria-label="Select organization to manage"
            value={org.id}
            onChange={(e) => setSelectedOrgId(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:border-emerald-600"
          >
            {organizations.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setAiProposalOpen(true)}
            className="px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
            <span>AI Proposal Generator</span>
          </button>
          <Link
            href="/verification"
            className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-colors"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>Verification Status</span>
          </Link>
        </div>
      </div>

      {/* Dynamic Metrics Grid (Derived from Store State) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-subtle">
          <span className="text-xs font-medium text-slate-500">Recorded Roster</span>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {orgMemberships.filter((m) => m.status === 'ACTIVE').length}
          </p>
          <span className="text-[10px] text-emerald-700 font-semibold">
            {orgMemberships.filter((m) => m.status === 'PENDING').length} pending join requests
          </span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-subtle">
          <span className="text-xs font-medium text-slate-500">Events Hosted</span>
          <p className="text-2xl font-bold text-slate-900 mt-1">{orgEvents.length}</p>
          <span className="text-[10px] text-slate-500">
            {orgEvents.reduce((sum, e) => sum + e.registeredCount, 0)} total registrations
          </span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-subtle">
          <span className="text-xs font-medium text-slate-500">Funds Raised</span>
          <p className="text-2xl font-bold text-emerald-700 mt-1">
            Rp {(totalFundsRaised / 1000000).toFixed(2)}M
          </p>
          <span className="text-[10px] text-slate-500">
            {totalTargetAmount > 0
              ? `${Math.round((totalFundsRaised / totalTargetAmount) * 100)}% of Rp ${(totalTargetAmount / 1000000).toFixed(1)}M target`
              : 'No active fundraising target'}
          </span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-subtle">
          <span className="text-xs font-medium text-slate-500">Participant Rating</span>
          <p className="text-2xl font-bold text-amber-600 mt-1">
            {avgRating ? `★ ${avgRating}` : 'No reviews'}
          </p>
          <span className="text-[10px] text-slate-500">
            {orgReviews.length} verified participant {orgReviews.length === 1 ? 'review' : 'reviews'}
          </span>
        </div>
      </div>

      {/* Member Management Roster (RBAC) */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-subtle">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Users className="w-4 h-4 text-emerald-600" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              Member Roster & Assigned Roles
            </h2>
          </div>
          <span className="text-xs text-slate-500">
            {orgMemberships.length} recorded {orgMemberships.length === 1 ? 'membership' : 'memberships'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Member</th>
                <th className="py-2.5 px-4 font-semibold">Assigned Role</th>
                <th className="py-2.5 px-4 font-semibold">Joined</th>
                <th className="py-2.5 px-4 font-semibold">Status</th>
                <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {orgMemberships.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-xs text-slate-500">
                    No memberships recorded for {org.name} yet.
                  </td>
                </tr>
              ) : (
                orgMemberships.map((m) => {
                  const memberPersona = personas.find((p) => p.id === m.userId);
                  const isEditing = editingMemberId === m.id;
                  return (
                    <tr key={m.id} className="hover:bg-slate-50/50">
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        {memberPersona ? (
                          <Link
                            href={`/profile/${memberPersona.id}`}
                            className="hover:text-emerald-800 transition-colors"
                          >
                            {memberPersona.name}
                          </Link>
                        ) : (
                          m.userId
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {isEditing ? (
                          <select
                            aria-label="Select member role"
                            value={draftRole}
                            onChange={(e) => setDraftRole(e.target.value)}
                            className="bg-white border border-emerald-600 rounded-lg px-2 py-1 text-xs font-medium text-slate-900"
                          >
                            {AVAILABLE_ORG_ROLES.map((r) => (
                              <option key={r} value={r}>
                                {r}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="bg-slate-100 text-slate-800 px-2 py-0.5 rounded text-[11px] font-medium border border-slate-200">
                            {m.role}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-500">{m.joinedAt}</td>
                      <td className="py-3 px-4">
                        {m.status === 'ACTIVE' ? (
                          <span className="inline-flex items-center text-emerald-700 space-x-1 font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Active</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center text-amber-700 space-x-1 font-semibold">
                            <Clock className="w-3.5 h-3.5" />
                            <span>Pending Approval</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right space-x-2">
                        {m.status === 'PENDING' && !isEditing && (
                          <button
                            type="button"
                            onClick={() => updateMembershipRole(m.id, 'Active Member', 'ACTIVE')}
                            className="px-2.5 py-1 rounded-lg bg-emerald-950 hover:bg-emerald-900 text-white text-[11px] font-semibold transition-colors"
                          >
                            Approve Member
                          </button>
                        )}
                        {isEditing ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                updateMembershipRole(m.id, draftRole, 'ACTIVE');
                                setEditingMemberId(null);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-emerald-950 text-white text-[11px] font-semibold"
                            >
                              Save Role
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingMemberId(null)}
                              className="px-2 py-1 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-semibold"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMemberId(m.id);
                              setDraftRole(m.role);
                            }}
                            className="text-xs text-slate-600 hover:text-emerald-900 font-semibold"
                          >
                            Edit Role
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* AI Proposal Generator Modal */}
      {aiProposalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2">
                <Sparkles className="w-5 h-5 text-emerald-600" />
                <h3 className="font-bold text-sm text-slate-900">
                  AI Proposal & Sponsorship Assistant
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setAiProposalOpen(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Enter Event or Project Name
              </label>
              <input
                type="text"
                value={proposalTopic}
                onChange={(e) => setProposalTopic(e.target.value)}
                placeholder="e.g. Nusantara Autonomous Rover 2026"
                className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-xs focus:outline-none focus:bg-white focus:border-emerald-500"
              />
            </div>

            <button
              type="button"
              onClick={generateProposal}
              className="w-full py-2 bg-emerald-950 hover:bg-emerald-900 text-white font-semibold text-xs rounded-xl shadow-sm transition-colors flex items-center justify-center space-x-2"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Generate Draft Proposal</span>
            </button>

            {proposalDraft && (
              <div className="mt-4 p-4 bg-slate-50 rounded-xl border border-slate-200">
                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">
                  Draft Proposal Preview (Markdown)
                </p>
                <textarea
                  readOnly
                  value={proposalDraft}
                  rows={10}
                  className="w-full bg-white border border-slate-200 rounded-lg p-3 text-xs font-mono text-slate-800 resize-none focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleCopyProposal}
                  className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 hover:underline"
                >
                  {copiedProposal ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-700" />
                      <span>Proposal Copied to Clipboard</span>
                    </>
                  ) : (
                    <span>Copy to Clipboard</span>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
