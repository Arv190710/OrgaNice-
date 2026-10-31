'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useOrganiceStore } from '@/lib/store';
import {
  LayoutDashboard,
  Users,
  Calendar,
  Wallet,
  ShieldCheck,
  Plus,
  Sparkles,
  BarChart3,
  TrendingUp,
  FileText,
  AlertCircle,
  CheckCircle2,
  Building2,
} from 'lucide-react';

export default function OrgDashboardPage() {
  const { activePersona, organizations, events, campaigns } = useOrganiceStore();

  const canManageOrg =
    activePersona.role === 'ORG_OWNER' ||
    activePersona.role === 'ORG_ADMIN' ||
    activePersona.role === 'INSTITUTION_ADMIN' ||
    activePersona.role === 'PLATFORM_ADMIN';

  const org =
    organizations.find((o) => o.id === activePersona.organizationId) ||
    organizations[0];

  const [aiProposalOpen, setAiProposalOpen] = useState(false);
  const [proposalDraft, setProposalDraft] = useState('');
  const [proposalTopic, setProposalTopic] = useState('');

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
      `**Institution:** ${org.institutionAffiliation}\n\n` +
      `## 1. Executive Summary\n` +
      `We invite your esteemed organization to partner with us as a Title Sponsor. This initiative will engage 350+ top STEM students across 12 universities in hands-on competitive engineering.\n\n` +
      `## 2. Partnership Tiers\n` +
      `- **Platinum Sponsor (Rp 20M)**: Keynote address, branded challenge track, full access to verified resume book.\n` +
      `- **Gold Sponsor (Rp 10M)**: Exhibition booth, promotional banner on all platform event pages.\n\n` +
      `## 3. Financial Transparency Commitment\n` +
      `All sponsor disbursements will be logged in our public Organice financial ledger with verified vendor receipts.`
    );
  };

  const members = [
    { name: 'David Prasetyo', role: 'Organization Owner', email: 'david@techinnovators.org', active: true },
    { name: 'Maya Lin', role: 'Treasurer', email: 'treasurer@techinnovators.org', active: true },
    { name: 'Rizky Ramadhan', role: 'Event Manager', email: 'events@techinnovators.org', active: true },
    { name: 'Sarah Chen', role: 'Member / Participant', email: 'sarah.chen@student.ac.id', active: true },
    { name: 'Jessica Hartono', role: 'Member', email: 'jessica@student.ac.id', active: true },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      {/* Top Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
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

        <div className="flex items-center space-x-3">
          <button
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

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-subtle">
          <span className="text-xs font-medium text-slate-500">Active Members</span>
          <p className="text-2xl font-bold text-slate-900 mt-1">{org.memberCount}</p>
          <span className="text-[10px] text-emerald-600 font-semibold">+18% this semester</span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-subtle">
          <span className="text-xs font-medium text-slate-500">Events Hosted</span>
          <p className="text-2xl font-bold text-slate-900 mt-1">4</p>
          <span className="text-[10px] text-slate-400">1 upcoming</span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-subtle">
          <span className="text-xs font-medium text-slate-500">Funds Raised</span>
          <p className="text-2xl font-bold text-emerald-700 mt-1">Rp 18.75M</p>
          <span className="text-[10px] text-slate-400">75% of RoboCup target</span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-subtle">
          <span className="text-xs font-medium text-slate-500">Community Rating</span>
          <p className="text-2xl font-bold text-amber-500 mt-1">★ 4.9</p>
          <span className="text-[10px] text-slate-400">38 verified reviews</span>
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
          <span className="text-xs text-slate-500">5 of 482 shown</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Member</th>
                <th className="py-2.5 px-4 font-semibold">Assigned Role</th>
                <th className="py-2.5 px-4 font-semibold">Email</th>
                <th className="py-2.5 px-4 font-semibold">Status</th>
                <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {members.map((m, idx) => (
                <tr key={idx} className="hover:bg-slate-50/50">
                  <td className="py-3 px-4 font-semibold text-slate-900">
                    {m.name}
                  </td>
                  <td className="py-3 px-4">
                    <span className="bg-slate-100 text-slate-800 px-2 py-0.5 rounded text-[11px] font-medium border border-slate-200">
                      {m.role}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-500">{m.email}</td>
                  <td className="py-3 px-4">
                    <span className="inline-flex items-center text-emerald-600 space-x-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Active</span>
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button className="text-xs text-slate-500 hover:text-slate-900 font-semibold">
                      Edit Role
                    </button>
                  </td>
                </tr>
              ))}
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
              onClick={generateProposal}
              className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl shadow-sm transition-colors flex items-center justify-center space-x-2"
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
                  onClick={() => {
                    navigator.clipboard.writeText(proposalDraft);
                    alert('Proposal copied to clipboard!');
                  }}
                  className="mt-2 text-xs font-semibold text-emerald-700 hover:underline"
                >
                  Copy to Clipboard
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
