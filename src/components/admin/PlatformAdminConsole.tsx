'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Building2,
  CheckCircle2,
  Crown,
  Download,
  FileCheck2,
  HelpCircle,
  Megaphone,
  Search,
  Shield,
  ShieldCheck,
  UserCog,
  XCircle,
} from 'lucide-react';
import type { ArchiveDocumentItem } from '@/lib/archives';
import type { PlatformVerificationQueueItem } from '@/lib/personal-verification';
import type {
  OrgVerificationQueueItem,
  PlatformAdminOverview,
  PlatformAdminUser,
} from '@/lib/platform-admin';
import { PlatformVerificationQueue } from '@/components/verification/PlatformVerificationQueue';

type AdminTab = 'ROLES' | 'ARCHIVES' | 'ORG_VERIF' | 'PERSONAL_VERIF';

const control =
  'mt-1 min-h-11 w-full rounded-xl border border-[#DFE7E0] bg-[#FAFBF8] px-3 py-2 text-sm text-[#0F1F18] focus:border-[#064E3B] focus:bg-white';

export function PlatformAdminConsole({
  overview,
  archiveDocuments,
  personalVerifications,
  currentUserId,
}: {
  overview: PlatformAdminOverview;
  archiveDocuments: ArchiveDocumentItem[];
  personalVerifications: PlatformVerificationQueueItem[];
  currentUserId: string;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [tab, setTab] = useState<AdminTab>('ROLES');
  const [userSearch, setUserSearch] = useState('');

  // Per-user role form controls
  const [selectedOrgByUser, setSelectedOrgByUser] = useState<Record<string, string>>({});
  const [selectedPromoOrgByUser, setSelectedPromoOrgByUser] = useState<Record<string, string>>({});

  // Notes for archive & org verification reviews
  const [archiveNotes, setArchiveNotes] = useState<Record<string, string>>({});
  const [orgVerifNotes, setOrgVerifNotes] = useState<Record<string, string>>({});

  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const defaultOrgId = overview.organizations[0]?.id || '';
  const promoOrgs = overview.organizations.filter((o) => o.orgType === 'PROMOTION');

  const filteredUsers = overview.users.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return `${u.fullName} ${u.handle} ${u.email}`.toLowerCase().includes(q);
  });

  async function assignUserRole(
    user: PlatformAdminUser,
    payload: {
      makePromoter?: boolean | null;
      targetPromotionOrgId?: string | null;
      targetOrgId?: string | null;
      makeOrgLeader?: boolean | null;
      nextPlatformRole?: 'PLATFORM_ADMIN' | 'GENERAL_USER' | null;
    },
    successLabel: string
  ) {
    if (busyId) return;
    setBusyId(user.id);
    setError('');
    setMessage('');
    try {
      const response = await fetch('/api/platform/roles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetUserId: user.id,
          ...payload,
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.user?.id) {
        setError(result.error?.message || 'Role update could not be saved.');
        return;
      }
      setMessage(successLabel);
      startTransition(() => router.refresh());
    } catch {
      setError('Role management service is unavailable.');
    } finally {
      setBusyId(null);
    }
  }

  async function decideArchive(doc: ArchiveDocumentItem, decision: 'APPROVED' | 'REJECTED') {
    if (busyId) return;
    const notes = (archiveNotes[doc.id] || '').trim();
    if (!notes) {
      setError('Enter a review note before approving or rejecting a document.');
      return;
    }
    setBusyId(doc.id);
    setError('');
    setMessage('');
    try {
      const response = await fetch(`/api/archives/${doc.id}/decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          decision,
          notes,
          expectedRevision: doc.revision,
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.document?.id) {
        setError(result.error?.message || 'Document decision could not be recorded.');
        return;
      }
      setMessage(`${decision === 'APPROVED' ? 'Approved' : 'Rejected'} document "${doc.title}".`);
      startTransition(() => router.refresh());
    } catch {
      setError('Archive decision service is unavailable.');
    } finally {
      setBusyId(null);
    }
  }

  async function decideOrgVerification(
    item: OrgVerificationQueueItem,
    status: 'VERIFIED' | 'NEEDS_INFO' | 'REJECTED'
  ) {
    if (busyId) return;
    const notes = (orgVerifNotes[item.id] || '').trim();
    if (!notes) {
      setError('Enter a review note before deciding organization verification.');
      return;
    }
    setBusyId(item.id);
    setError('');
    setMessage('');
    try {
      const response = await fetch(`/api/verification/${item.id}/decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, notes }),
      });
      const result = await response.json();
      if (!response.ok || !result.application?.id) {
        setError(result.error?.message || 'Organization verification decision failed.');
        return;
      }
      setMessage(`Updated ${item.organizationName} verification to ${status}.`);
      startTransition(() => router.refresh());
    } catch {
      setError('Organization verification service is unavailable.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#DFE7E0] bg-white p-4 shadow-[var(--shadow-card)]">
          <p className="text-xs font-semibold text-[#475B50]">Registered Accounts</p>
          <p className="mt-1 text-2xl font-bold text-[#0F1F18]">{overview.users.length}</p>
        </div>
        <div className="rounded-2xl border border-[#DFE7E0] bg-white p-4 shadow-[var(--shadow-card)]">
          <p className="text-xs font-semibold text-[#475B50]">Pending Archive Docs</p>
          <p className="mt-1 text-2xl font-bold text-[#064E3B]">{overview.pendingArchivesCount}</p>
        </div>
        <div className="rounded-2xl border border-[#DFE7E0] bg-white p-4 shadow-[var(--shadow-card)]">
          <p className="text-xs font-semibold text-[#475B50]">Pending Org Verifications</p>
          <p className="mt-1 text-2xl font-bold text-[#064E3B]">{overview.pendingOrgVerificationsCount}</p>
        </div>
        <div className="rounded-2xl border border-[#DFE7E0] bg-white p-4 shadow-[var(--shadow-card)]">
          <p className="text-xs font-semibold text-[#475B50]">Pending Personal IDs</p>
          <p className="mt-1 text-2xl font-bold text-[#064E3B]">
            {overview.pendingPersonalVerificationsCount}
          </p>
        </div>
      </div>

      {/* Console Tabs */}
      <div
        className="flex flex-wrap gap-2 rounded-2xl border border-[#DFE7E0] bg-white p-2 shadow-[var(--shadow-card)]"
        role="group"
        aria-label="Admin console sections"
      >
        {(
          [
            ['ROLES', 'User Roles (Org Leader & Promoter)', UserCog],
            ['ARCHIVES', `Document Archive Approvals (${overview.pendingArchivesCount})`, FileCheck2],
            ['ORG_VERIF', `Organization Verifications (${overview.pendingOrgVerificationsCount})`, Building2],
            ['PERSONAL_VERIF', `Personal ID Evidence (${overview.pendingPersonalVerificationsCount})`, ShieldCheck],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            aria-pressed={tab === key}
            onClick={() => setTab(key)}
            className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-4 text-xs font-semibold transition-colors ${
              tab === key
                ? 'bg-[#064E3B] text-white'
                : 'text-[#475B50] hover:bg-[#EEF5F0] hover:text-[#0F1F18]'
            }`}
          >
            <Icon className="size-4 shrink-0" aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {message && (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-950">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">
          {error}
        </p>
      )}

      {/* TAB 1: User Role Assignment */}
      {tab === 'ROLES' && (
        <section aria-labelledby="admin-roles-heading" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="admin-roles-heading" className="text-lg font-bold text-[#0F1F18]">
                Assign Org Leader, Promoter &amp; Admin Roles
              </h2>
              <p className="text-xs text-[#475B50]">
                Grant or revoke Promoter status, link a Promotion Organization, or make a user an Organization Leader (`ORG_OWNER`) in any organization.
              </p>
            </div>
            <div className="flex min-h-11 min-w-[240px] items-center gap-2 rounded-xl border border-[#DFE7E0] bg-white px-3">
              <Search className="size-4 shrink-0 text-[#475B50]" aria-hidden="true" />
              <label htmlFor="admin-user-search" className="sr-only">
                Search users by name or email
              </label>
              <input
                id="admin-user-search"
                type="search"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search user name, handle, or email..."
                className="w-full min-w-0 bg-transparent text-sm text-[#0F1F18] focus:outline-none"
              />
            </div>
          </div>

          <ul className="space-y-4" aria-label="Platform user role management">
            {filteredUsers.map((user) => {
              const busy = busyId === user.id;
              const selectedOrg = selectedOrgByUser[user.id] || defaultOrgId;
              const selectedPromoOrg =
                selectedPromoOrgByUser[user.id] ?? user.promotionOrgId ?? promoOrgs[0]?.id ?? '';
              const isAlreadyLeaderOfSelected = user.memberships.some(
                (m) => m.organizationId === selectedOrg && m.role === 'ORG_OWNER'
              );

              return (
                <li
                  key={user.id}
                  className="rounded-2xl border border-[#DFE7E0] bg-white p-5 shadow-[var(--shadow-card)] space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-[#0F1F18] break-words">
                          {user.fullName}
                        </h3>
                        <span className="text-xs font-mono text-[#475B50]">@{user.handle}</span>
                        {user.role === 'PLATFORM_ADMIN' && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#064E3B] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                            <Shield className="size-3" aria-hidden="true" />
                            <span>Website Admin</span>
                          </span>
                        )}
                        {user.isPromoter && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-950">
                            <Megaphone className="size-3" aria-hidden="true" />
                            <span>
                              Promoter{user.promotionOrgName ? ` · ${user.promotionOrgName}` : ''}
                            </span>
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#475B50]">{user.email}</p>
                      {user.memberships.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {user.memberships.map((m) => (
                            <span
                              key={`${user.id}:${m.organizationId}`}
                              className="inline-flex items-center gap-1 rounded-md border border-[#DFE7E0] bg-[#F9FAF8] px-2 py-0.5 text-[11px] font-medium text-[#0F1F18]"
                            >
                              {m.role === 'ORG_OWNER' && (
                                <Crown className="size-3 text-[#047857]" aria-hidden="true" />
                              )}
                              <span>
                                {m.organizationName} ({m.role === 'ORG_OWNER' ? 'Org Leader' : m.role})
                              </span>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {user.id !== currentUserId && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void assignUserRole(
                            user,
                            {
                              nextPlatformRole:
                                user.role === 'PLATFORM_ADMIN' ? 'GENERAL_USER' : 'PLATFORM_ADMIN',
                            },
                            user.role === 'PLATFORM_ADMIN'
                              ? `Revoked Website Admin from ${user.fullName}.`
                              : `Granted Website Admin to ${user.fullName}.`
                          )
                        }
                        className="inline-flex min-h-10 cursor-pointer items-center rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] px-3 text-xs font-semibold text-[#0F1F18] hover:bg-[#EEF5F0] disabled:opacity-50"
                      >
                        {user.role === 'PLATFORM_ADMIN' ? 'Remove Admin' : 'Make Website Admin'}
                      </button>
                    )}
                  </div>

                  <div className="grid gap-4 border-t border-[#EDF2EE] pt-4 md:grid-cols-2">
                    {/* Promoter Role Control */}
                    <div className="space-y-2 rounded-xl border border-[#EDF2EE] bg-[#FAFBF8] p-3.5">
                      <p className="text-xs font-bold text-[#0F1F18]">Promoter Role &amp; Promotion Org</p>
                      <div className="flex flex-wrap items-center gap-2">
                        {promoOrgs.length > 0 && (
                          <select
                            aria-label={`Promotion organization for ${user.fullName}`}
                            value={selectedPromoOrg}
                            onChange={(e) =>
                              setSelectedPromoOrgByUser((curr) => ({
                                ...curr,
                                [user.id]: e.target.value,
                              }))
                            }
                            className="min-h-10 flex-1 rounded-lg border border-[#DFE7E0] bg-white px-2.5 text-xs text-[#0F1F18]"
                          >
                            <option value="">No linked promotion org</option>
                            {promoOrgs.map((po) => (
                              <option key={po.id} value={po.id}>
                                {po.name}
                              </option>
                            ))}
                          </select>
                        )}
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void assignUserRole(
                              user,
                              {
                                makePromoter: true,
                                targetPromotionOrgId: selectedPromoOrg || null,
                              },
                              `Granted Promoter role to ${user.fullName}.`
                            )
                          }
                          className="min-h-10 cursor-pointer rounded-lg bg-[#064E3B] px-3 text-xs font-semibold text-white hover:bg-[#043927] disabled:opacity-50"
                        >
                          {user.isPromoter ? 'Update Promoter' : 'Grant Promoter'}
                        </button>
                        {user.isPromoter && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void assignUserRole(
                                user,
                                { makePromoter: false, targetPromotionOrgId: null },
                                `Revoked Promoter role from ${user.fullName}.`
                              )
                            }
                            className="min-h-10 cursor-pointer rounded-lg border border-rose-200 bg-white px-3 text-xs font-semibold text-rose-800 hover:bg-rose-50 disabled:opacity-50"
                          >
                            Revoke
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Org Leader Control */}
                    <div className="space-y-2 rounded-xl border border-[#EDF2EE] bg-[#FAFBF8] p-3.5">
                      <p className="text-xs font-bold text-[#0F1F18]">
                        Organization Leader (ORG_OWNER)
                      </p>
                      {overview.organizations.length > 0 ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            aria-label={`Select organization for ${user.fullName}`}
                            value={selectedOrg}
                            onChange={(e) =>
                              setSelectedOrgByUser((curr) => ({
                                ...curr,
                                [user.id]: e.target.value,
                              }))
                            }
                            className="min-h-10 flex-1 rounded-lg border border-[#DFE7E0] bg-white px-2.5 text-xs text-[#0F1F18]"
                          >
                            {overview.organizations.map((org) => (
                              <option key={org.id} value={org.id}>
                                {org.name} ({org.orgType})
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={busy || !selectedOrg}
                            onClick={() =>
                              void assignUserRole(
                                user,
                                {
                                  targetOrgId: selectedOrg,
                                  makeOrgLeader: !isAlreadyLeaderOfSelected,
                                },
                                isAlreadyLeaderOfSelected
                                  ? `Demoted ${user.fullName} to Member in selected organization.`
                                  : `Assigned ${user.fullName} as Organization Leader.`
                              )
                            }
                            className={`min-h-10 cursor-pointer rounded-lg px-3 text-xs font-semibold disabled:opacity-50 ${
                              isAlreadyLeaderOfSelected
                                ? 'border border-amber-300 bg-amber-50 text-amber-950 hover:bg-amber-100'
                                : 'bg-[#064E3B] text-white hover:bg-[#043927]'
                            }`}
                          >
                            {isAlreadyLeaderOfSelected ? 'Remove Org Leader' : 'Make Org Leader'}
                          </button>
                        </div>
                      ) : (
                        <p className="text-xs text-[#475B50]">Create an organization first.</p>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* TAB 2: Document Archive Approvals */}
      {tab === 'ARCHIVES' && (
        <section aria-labelledby="admin-archives-heading" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 id="admin-archives-heading" className="text-lg font-bold text-[#0F1F18]">
                Document Archive Approval Queue
              </h2>
              <p className="text-xs text-[#475B50]">
                Approve or reject uploaded organizational PDFs, meeting minutes, proposals, and announcements.
              </p>
            </div>
            <Link href="/archives" className="text-xs font-semibold text-[#064E3B] underline">
              Open public archive
            </Link>
          </div>

          {archiveDocuments.length > 0 ? (
            <ul className="space-y-3">
              {archiveDocuments.map((doc) => {
                const busy = busyId === doc.id;
                return (
                  <li
                    key={doc.id}
                    className="rounded-2xl border border-[#DFE7E0] bg-white p-5 shadow-[var(--shadow-card)] space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                          <span className="rounded bg-[#EEF5F0] px-2 py-0.5 text-[#064E3B]">
                            {doc.docCategory}
                          </span>
                          <span className="rounded border border-[#DFE7E0] bg-[#F9FAF8] px-2 py-0.5 text-[#0F1F18]">
                            {doc.visibility}
                          </span>
                          <span
                            className={`rounded px-2 py-0.5 ${
                              doc.approvalStatus === 'APPROVED'
                                ? 'bg-emerald-50 text-emerald-900'
                                : doc.approvalStatus === 'REJECTED'
                                  ? 'bg-rose-50 text-rose-900'
                                  : 'bg-amber-50 text-amber-950'
                            }`}
                          >
                            {doc.approvalStatus}
                          </span>
                        </div>
                        <h3 className="text-base font-bold text-[#0F1F18]">{doc.title}</h3>
                        <p className="text-xs text-[#475B50]">
                          {doc.organizationName} · Uploaded by {doc.uploadedByName} · {doc.fileName}
                        </p>
                      </div>
                      <a
                        href={`/api/archives/${doc.id}/download`}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#CFE0D4] bg-white px-4 text-xs font-semibold text-[#064E3B] hover:bg-[#EEF5F0]"
                      >
                        <Download className="size-3.5" aria-hidden="true" />
                        <span>Download file</span>
                      </a>
                    </div>

                    {doc.approvalStatus === 'PENDING' && (
                      <div className="space-y-3 border-t border-[#EDF2EE] pt-3">
                        <label className="block text-xs font-semibold text-[#0F1F18]">
                          Decision note
                          <input
                            type="text"
                            maxLength={1000}
                            value={archiveNotes[doc.id] || ''}
                            onChange={(e) =>
                              setArchiveNotes((curr) => ({ ...curr, [doc.id]: e.target.value }))
                            }
                            placeholder="Note why this document is approved or rejected..."
                            className={control}
                          />
                        </label>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void decideArchive(doc, 'APPROVED')}
                            className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl bg-[#064E3B] px-4 text-xs font-semibold text-white hover:bg-[#043927] disabled:opacity-50"
                          >
                            <CheckCircle2 className="size-4" aria-hidden="true" />
                            <span>Approve document</span>
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void decideArchive(doc, 'REJECTED')}
                            className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-rose-300 bg-white px-4 text-xs font-semibold text-rose-800 hover:bg-rose-50 disabled:opacity-50"
                          >
                            <XCircle className="size-4" aria-hidden="true" />
                            <span>Reject document</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="rounded-2xl border border-[#DFE7E0] bg-white p-6 text-sm text-[#475B50]">
              No archive documents submitted yet.
            </p>
          )}
        </section>
      )}

      {/* TAB 3: Organization Verification Queue */}
      {tab === 'ORG_VERIF' && (
        <section aria-labelledby="admin-org-verif-heading" className="space-y-4">
          <div>
            <h2 id="admin-org-verif-heading" className="text-lg font-bold text-[#0F1F18]">
              Organization Representation Verification
            </h2>
            <p className="text-xs text-[#475B50]">
              Review letterhead and representative credentials submitted by organization leaders.
            </p>
          </div>

          {overview.orgVerifications.length > 0 ? (
            <ul className="space-y-4">
              {overview.orgVerifications.map((item) => {
                const busy = busyId === item.id;
                const reviewable = item.status === 'PENDING' || item.status === 'NEEDS_INFO';
                return (
                  <li
                    key={item.id}
                    className="rounded-2xl border border-[#DFE7E0] bg-white p-5 shadow-[var(--shadow-card)] space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <h3 className="text-base font-bold text-[#0F1F18]">
                          {item.organizationName} ({item.category})
                        </h3>
                        <p className="text-xs text-[#475B50]">
                          Representative: {item.representativeName} ({item.representativeRole}) ·{' '}
                          {item.officialEmail} · {item.officialPhone}
                        </p>
                      </div>
                      <span className="rounded-full border border-[#DFE7E0] bg-[#FAFBF8] px-3 py-1 text-xs font-semibold text-[#064E3B]">
                        {item.status}
                      </span>
                    </div>

                    <a
                      href={item.letterheadDocumentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[#DFE7E0] bg-[#FAFBF8] px-3 text-xs font-semibold text-[#064E3B] hover:bg-[#EEF5F0]"
                    >
                      <span>Open letterhead document ({item.letterheadFileName})</span>
                    </a>

                    {reviewable && (
                      <div className="space-y-3 border-t border-[#EDF2EE] pt-3">
                        <label className="block text-xs font-semibold text-[#0F1F18]">
                          Verification decision note
                          <textarea
                            rows={2}
                            maxLength={2000}
                            value={orgVerifNotes[item.id] || ''}
                            onChange={(e) =>
                              setOrgVerifNotes((curr) => ({ ...curr, [item.id]: e.target.value }))
                            }
                            placeholder="Record verification check details..."
                            className={control}
                          />
                        </label>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void decideOrgVerification(item, 'VERIFIED')}
                            className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl bg-[#064E3B] px-4 text-xs font-semibold text-white hover:bg-[#043927] disabled:opacity-50"
                          >
                            <CheckCircle2 className="size-4" aria-hidden="true" />
                            <span>Verify Organization</span>
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void decideOrgVerification(item, 'NEEDS_INFO')}
                            className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-4 text-xs font-semibold text-amber-950 hover:bg-amber-100 disabled:opacity-50"
                          >
                            <HelpCircle className="size-4" aria-hidden="true" />
                            <span>Request More Info</span>
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void decideOrgVerification(item, 'REJECTED')}
                            className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-rose-300 bg-white px-4 text-xs font-semibold text-rose-800 hover:bg-rose-50 disabled:opacity-50"
                          >
                            <XCircle className="size-4" aria-hidden="true" />
                            <span>Reject</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="rounded-2xl border border-[#DFE7E0] bg-white p-6 text-sm text-[#475B50]">
              No organization verification applications submitted yet.
            </p>
          )}
        </section>
      )}

      {/* TAB 4: Personal Verification Queue */}
      {tab === 'PERSONAL_VERIF' && (
        <section aria-labelledby="admin-personal-verif-heading" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="admin-personal-verif-heading" className="text-lg font-bold text-[#0F1F18]">
              Personal Identity &amp; Affiliation Evidence
            </h2>
            <Link href="/identity/review" className="text-xs font-semibold text-[#064E3B] underline">
              Open dedicated identity review page
            </Link>
          </div>
          <PlatformVerificationQueue items={personalVerifications} />
        </section>
      )}
    </div>
  );
}
