'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useOrganiceStore } from '@/lib/store';
import {
  ShieldAlert,
  ShieldCheck,
  Building2,
  FileText,
  CheckCircle2,
  AlertCircle,
  XCircle,
  Lock,
  ExternalLink,
  MessageSquare,
  Search,
} from 'lucide-react';
import { VerificationStatus } from '@/lib/types';

export default function AdminConsolePage() {
  const {
    activePersona,
    verificationApplications,
    adjudicateVerification,
  } = useOrganiceStore();

  const isPlatformAdmin = activePersona.role === 'PLATFORM_ADMIN';

  const [notes, setNotes] = useState<{ [appId: string]: string }>({});
  const [activeTab, setActiveTab] = useState<'VERIFICATIONS' | 'MODERATION'>('VERIFICATIONS');

  const handleAction = (appId: string, status: VerificationStatus) => {
    const reviewerNote =
      notes[appId] ||
      (status === 'VERIFIED'
        ? 'Official letterhead verified with Dean endorsement stamp.'
        : status === 'NEEDS_INFO'
        ? 'Please provide active faculty advisor counter-signature.'
        : 'Application does not meet institutional verification criteria.');

    adjudicateVerification(appId, status, reviewerNote);
  };

  // If unauthorized persona, show RBAC Guard
  if (!isPlatformAdmin) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h1 className="text-xl font-bold text-slate-900">
          Platform Administration Restricted
        </h1>
        <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
          The System Moderation and Official Letterhead Adjudication Console is restricted
          to designated Platform Administrators.
        </p>
        <div className="p-4 bg-white rounded-xl border border-slate-200 max-w-sm mx-auto text-xs text-slate-700 space-y-2">
          <p className="font-semibold text-rose-800">
            Platform Administrators Only
          </p>
          <p className="text-xs text-slate-500">
            Designated system administrator role required
          </p>
          <div className="pt-2 flex flex-col gap-2">
            <Link
              href="/admin?demo=true"
              className="inline-flex items-center justify-center space-x-1.5 px-3 py-1.5 bg-rose-50 text-rose-800 border border-rose-200 rounded-lg font-semibold hover:bg-rose-100 transition-colors"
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

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <h1 className="text-xl font-bold text-slate-900">
              Platform Administration & Moderation Console
            </h1>
            <span className="text-[10px] bg-rose-100 text-rose-800 font-bold px-2 py-0.5 rounded-full border border-rose-200">
              Super Admin View
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Review submitted official letterheads, adjudicate verified badges, and moderate reported content
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 space-x-6 text-xs font-semibold">
        <button
          onClick={() => setActiveTab('VERIFICATIONS')}
          className={`pb-3 transition-colors flex items-center space-x-2 ${
            activeTab === 'VERIFICATIONS'
              ? 'border-b-2 border-emerald-600 text-emerald-900'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          <span>Letterhead Verification Queue ({verificationApplications.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('MODERATION')}
          className={`pb-3 transition-colors flex items-center space-x-2 ${
            activeTab === 'MODERATION'
              ? 'border-b-2 border-emerald-600 text-emerald-900'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <ShieldAlert className="w-4 h-4" />
          <span>Content Reports & Impersonation (0 Active)</span>
        </button>
      </div>

      {/* Verification Adjudication Queue */}
      {activeTab === 'VERIFICATIONS' && (
        <div className="space-y-4">
          {verificationApplications.map((app) => (
            <div
              key={app.id}
              className="bg-white rounded-2xl border border-slate-200 p-6 shadow-subtle space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div>
                  <div className="flex items-center space-x-2">
                    <h3 className="text-sm font-bold text-slate-900">
                      {app.organizationName}
                    </h3>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                        app.status === 'VERIFIED'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : app.status === 'NEEDS_INFO'
                          ? 'bg-blue-50 text-blue-800 border-blue-200'
                          : app.status === 'REJECTED'
                          ? 'bg-rose-50 text-rose-800 border-rose-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {app.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Category: {app.category} • Submitted on: {new Date(app.submittedAt).toLocaleString('en-GB', { timeZone: 'Asia/Jakarta' })}
                  </p>
                </div>

                <div className="text-right text-xs">
                  <span className="text-slate-500">Representative:</span>{' '}
                  <strong className="text-slate-800">{app.representativeName}</strong> ({app.representativeRole})
                </div>
              </div>

              {/* Document Preview Box */}
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between text-xs">
                <div className="flex items-center space-x-2.5">
                  <FileText className="w-5 h-5 text-slate-500" />
                  <div>
                    <p className="font-semibold text-slate-800">
                      Document: {app.letterheadFileName}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Official letterhead with dean seal and faculty advisor endorsement
                    </p>
                  </div>
                </div>

                <a
                  href={app.letterheadDocumentUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1 bg-white border border-slate-300 hover:border-emerald-500 rounded-lg text-xs font-semibold text-slate-800 flex items-center space-x-1 shadow-sm"
                >
                  <span>Inspect Document</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              {/* Reviewer Note Input */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Reviewer Decision Notes (Recorded in audit history):
                </label>
                <input
                  type="text"
                  value={notes[app.id] || app.reviewerNotes || ''}
                  onChange={(e) =>
                    setNotes({ ...notes, [app.id]: e.target.value })
                  }
                  placeholder="e.g. Dean seal verified via university registry portal"
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-xs focus:outline-none focus:bg-white focus:border-emerald-500"
                />
              </div>

              {/* Action Buttons */}
              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-end gap-2">
                <button
                  onClick={() => handleAction(app.id, 'REJECTED')}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors"
                >
                  Decline Application
                </button>

                <button
                  onClick={() => handleAction(app.id, 'NEEDS_INFO')}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-colors"
                >
                  Request Additional Info
                </button>

                <button
                  onClick={() => handleAction(app.id, 'VERIFIED')}
                  className="px-4 py-1.5 rounded-lg text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 shadow-sm transition-colors flex items-center space-x-1"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Grant Official Verified Badge</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Moderation Tab */}
      {activeTab === 'MODERATION' && (
        <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-xs text-slate-500">
          <ShieldCheck className="w-10 h-10 text-emerald-600 mx-auto mb-2" />
          <p className="font-bold text-slate-800">
            Platform Clean: Zero Flagged Inappropriate Content
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            Community moderation filters and automated impersonation scanners are active.
          </p>
        </div>
      )}
    </div>
  );
}
