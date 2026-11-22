'use client';

import { MediaImage } from '@/components/ui/MediaImage';

import React, { useState } from 'react';
import Link from 'next/link';
import { useOrganiceStore } from '@/lib/store';
import {
  ShieldCheck,
  Building2,
  FileText,
  Upload,
  CheckCircle2,
  AlertCircle,
  Clock,
  ArrowRight,
  ExternalLink,
  Info,
} from 'lucide-react';
import { VerificationStatus } from '@/lib/types';

export default function VerificationCenterPage() {
  const {
    activePersona,
    organizations,
    verificationApplications,
    submitVerification,
  } = useOrganiceStore();

  const currentOrg =
    organizations.find((o) => o.id === activePersona.organizationId) ||
    organizations[0];

  const existingApp = verificationApplications.find(
    (a) => a.organizationId === currentOrg.id
  );

  // Form states
  const [repName, setRepName] = useState(activePersona.name);
  const [repRole, setRepRole] = useState(activePersona.roleTitle);
  const [email, setEmail] = useState(activePersona.email);
  const [phone, setPhone] = useState('+62 812-9988-7766');
  const [fileName, setFileName] = useState('Surat_Keputusan_Dekan_2026.pdf');
  const [submittedSuccess, setSubmittedSuccess] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    submitVerification({
      organizationId: currentOrg.id,
      organizationName: currentOrg.name,
      category: currentOrg.category,
      representativeName: repName,
      representativeRole: repRole,
      officialEmail: email,
      officialPhone: phone,
      letterheadFileName: fileName,
      letterheadDocumentUrl:
        'https://images.unsplash.com/photo-1586281380349-632531db7ed4?w=800&fit=crop',
    });

    setSubmittedSuccess(true);
  };

  const getStatusBadge = (status: VerificationStatus) => {
    switch (status) {
      case 'VERIFIED':
        return {
          label: 'Verified Institutional Badge Active',
          color: 'bg-emerald-50 text-emerald-800 border-emerald-200',
          icon: CheckCircle2,
        };
      case 'PENDING':
        return {
          label: 'Application Under Administrative Review',
          color: 'bg-amber-50 text-amber-800 border-amber-200',
          icon: Clock,
        };
      case 'NEEDS_INFO':
        return {
          label: 'Additional Information Required',
          color: 'bg-blue-50 text-blue-800 border-blue-200',
          icon: AlertCircle,
        };
      case 'REJECTED':
        return {
          label: 'Application Declined',
          color: 'bg-rose-50 text-rose-800 border-rose-200',
          icon: AlertCircle,
        };
      default:
        return {
          label: 'Not Verified',
          color: 'bg-slate-100 text-slate-700 border-slate-200',
          icon: ShieldCheck,
        };
    }
  };

  const badgeInfo = getStatusBadge(currentOrg.verifiedStatus);
  const StatusIcon = badgeInfo.icon;

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Organization Verification Center
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Submit authentic letterhead credentials to earn the official institutional verified badge
        </p>
      </div>

      {/* Current Organization Status Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-subtle space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center space-x-3">
            { }
            <MediaImage
              src={currentOrg.logo}
              alt={currentOrg.name}
              className="w-12 h-12 rounded-xl object-cover border border-slate-200"
            />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {currentOrg.name}
              </h2>
              <p className="text-xs text-slate-500">
                {currentOrg.institutionAffiliation || 'Independent Student Organization'}
              </p>
            </div>
          </div>

          <div
            className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border ${badgeInfo.color}`}
          >
            <StatusIcon className="w-4 h-4 flex-shrink-0" />
            <span>{badgeInfo.label}</span>
          </div>
        </div>

        {/* 5-State Workflow Progress Bar (Section 4 Requirement) */}
        <div className="pt-4 border-t border-slate-100">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-3">
            Verification Lifecycle Progression
          </p>
          <div className="grid grid-cols-5 gap-2 text-center text-[10px]">
            <div className="p-2 rounded-lg bg-slate-100 font-semibold text-slate-800">
              1. Not Verified
            </div>
            <div
              className={`p-2 rounded-lg font-semibold ${
                currentOrg.verifiedStatus === 'PENDING'
                  ? 'bg-amber-100 text-amber-900 ring-2 ring-amber-400'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              2. Pending Review
            </div>
            <div
              className={`p-2 rounded-lg font-semibold ${
                currentOrg.verifiedStatus === 'NEEDS_INFO'
                  ? 'bg-blue-100 text-blue-900 ring-2 ring-blue-400'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              3. Info Required
            </div>
            <div
              className={`p-2 rounded-lg font-semibold ${
                currentOrg.verifiedStatus === 'VERIFIED'
                  ? 'bg-emerald-100 text-emerald-900 ring-2 ring-emerald-500'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              4. Verified Badge
            </div>
            <div
              className={`p-2 rounded-lg font-semibold ${
                currentOrg.verifiedStatus === 'REJECTED'
                  ? 'bg-rose-100 text-rose-900 ring-2 ring-rose-400'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              5. Declined
            </div>
          </div>
        </div>
      </div>

      {/* Trust & Policy Guidance Note */}
      <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs text-slate-600 flex items-start space-x-3">
        <Info className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-semibold text-slate-900">
            About the Verified Badge
          </p>
          <p className="leading-relaxed">
            The verified badge confirms that the applicant holds legitimate authority
            to represent the specified institution or student body based on audited
            letterhead documentation. The badge does not guarantee that every future
            activity, donation request, or claim is audited.
          </p>
        </div>
      </div>

      {/* Application Form */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-subtle space-y-6">
        <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Submit Official Letterhead Application
            </h3>
            <p className="text-xs text-slate-500">
              Upload institutional authorization signed by a Dean, Faculty Advisor, or Student Council President
            </p>
          </div>
          {activePersona.role === 'PLATFORM_ADMIN' && (
            <Link
              href="/admin"
              className="text-xs font-semibold text-emerald-700 hover:underline"
            >
              Platform Admin Adjudication Queue &rarr;
            </Link>
          )}
        </div>

        {submittedSuccess ? (
          <div className="text-center py-8 space-y-3">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h4 className="font-bold text-sm text-slate-900">
              Application Successfully Queued for Review!
            </h4>
            <p className="text-xs text-slate-600 max-w-md mx-auto">
              Your official letterhead document ({fileName}) has been securely stored.
              Authorized platform reviewers will inspect the authorization and update
              your status within 24-48 business hours.
            </p>
            <p className="text-[11px] text-slate-400">
              Tip: Switch persona to <strong>Alex Rivera (Platform Admin)</strong> in the top
              bar to inspect and approve this application in the admin portal.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Representative Full Name
                </label>
                <input
                  type="text"
                  required
                  value={repName}
                  onChange={(e) => setRepName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Representative Role in Club
                </label>
                <input
                  type="text"
                  required
                  value={repRole}
                  onChange={(e) => setRepRole(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Official Institutional Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Official Phone / Contact
                </label>
                <input
                  type="text"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-500"
                />
              </div>
            </div>

            {/* Document Upload Card */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Official Letterhead Proof (PDF / High-Res Image)
              </label>
              <div className="border-2 border-dashed border-slate-300 rounded-xl p-5 text-center bg-slate-50/50 hover:bg-slate-50 transition-colors">
                <FileText className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                <p className="text-xs font-semibold text-slate-800">
                  Attached file: {fileName}
                </p>
                <p className="text-[10px] text-slate-400 mt-0.5">
                  Must include institutional header, dean/advisor signature, and official seal
                </p>
              </div>
            </div>

            <div className="flex items-start space-x-2 pt-2">
              <input
                type="checkbox"
                required
                id="declaration"
                className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              <label htmlFor="declaration" className="text-xs text-slate-600">
                I solemnly certify that the submitted letterhead document is authentic,
                and I am authorized to represent this organization on Organice.
              </label>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-sm transition-colors"
            >
              Submit Verification Application
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
