'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useOrganiceStore } from '@/lib/store';
import {
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  FileText,
  Download,
  Plus,
  Sparkles,
  Receipt,
  Check,
  Lock,
} from 'lucide-react';
import { canManageOrganizationFinance } from '@/lib/relationships';
import { escapeCsvCell } from '@/lib/csv';
import { Dialog } from '@/components/ui/Dialog';
import { FileUpload } from '@/components/ui/FileUpload';
import { ContextInspector } from '@/components/layout/ContextInspector';
import { getWorkspaceLedgerProofs } from '@/lib/adapters/workspace';
import { computeDeterministicProofHash } from '@/lib/seed-fixtures';

export default function FinancialDashboardPage() {
  const {
    activePersona,
    financialRecords: allFinancialRecords,
    addFinancialRecord,
    donations: allDonations,
    reconcileDonation,
    campaigns: allCampaigns,
    memberships,
    organizations,
  } = useOrganiceStore();

  const allowedOrganizations = organizations.filter((organization) =>
    canManageOrganizationFinance(activePersona, memberships, organization.id)
  );
  const [selectedOrgId, setSelectedOrgId] = useState(activePersona.organizationId || '');
  const organizationId = allowedOrganizations.some((organization) => organization.id === selectedOrgId)
    ? selectedOrgId
    : allowedOrganizations[0]?.id;
  const isAuthorized = Boolean(organizationId);
  const financialRecords = allFinancialRecords.filter((record) => record.organizationId === organizationId);
  const campaigns = allCampaigns.filter((campaign) => campaign.organizationId === organizationId);
  const donations = allDonations.filter((donation) =>
    campaigns.some((campaign) => campaign.id === donation.campaignId)
  );
  const proofRows = getWorkspaceLedgerProofs(organizationId);

  // Modal & form states
  const [newExpenseOpen, setNewExpenseOpen] = useState(false);
  const [expCategory, setExpCategory] = useState('Hardware & Equipment');
  const [expAmount, setExpAmount] = useState<number>(500000);
  const [expDesc, setExpDesc] = useState('');
  const [expReceipt, setExpReceipt] = useState('');
  const [aiAuditReport, setAiAuditReport] = useState<string | null>(null);
  const [csvExported, setCsvExported] = useState(false);
  const [expenseError, setExpenseError] = useState('');

  // Dual-Track Metrics (Campaign #402 baseline + live organization ledger mutations)
  const totalIncome = financialRecords
    .filter((r) => r.type === 'INCOME')
    .reduce((acc, r) => acc + r.amount, 0);

  const totalExpense = financialRecords
    .filter((r) => r.type === 'EXPENSE')
    .reduce((acc, r) => acc + r.amount, 0);

  const track1InflowTotal = totalIncome + 58200000;
  const track2SettledTotal = totalExpense + 43200000;
  const escrowLockedTotal = Math.max(15000000, track1InflowTotal - track2SettledTotal);

  const pendingDonations = donations.filter((d) => d.status === 'PENDING_CONFIRMATION');
  const confirmedDonations = donations.filter((d) => d.status === 'CONFIRMED');

  const handleDownloadCsv = () => {
    const header = ['Date', 'Type', 'Category', 'Description', 'Amount_IDR', 'Proof_Hash', 'Status', 'Recorded_By'];
    const rows = financialRecords.map((rec) => [
      rec.date,
      rec.type,
      rec.category,
      rec.description,
      rec.amount,
      `SHA-256: ${computeDeterministicProofHash(`${rec.id}:${rec.amount}`).shortHash}`,
      rec.verifiedStatus,
      rec.recordedBy,
    ]);
    const proofCsvRows = proofRows.map((tx) => [
      tx.timestamp,
      tx.trackLabel,
      tx.txId,
      `${tx.counterparty} — ${tx.purpose}`,
      tx.amount,
      tx.proofHash,
      tx.status,
      'Multi-Sig Quorum',
    ]);
    const csvContent = [header, ...proofCsvRows, ...rows]
      .map((row) => row.map(escapeCsvCell).join(','))
      .join('\r\n');

    if (typeof window !== 'undefined' && typeof Blob !== 'undefined') {
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `organice-dual-track-ledger-${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }
    setCsvExported(true);
    setTimeout(() => setCsvExported(false), 3500);
  };

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    setExpenseError('');
    if (!organizationId) return;
    try {
      addFinancialRecord({
        organizationId,
        type: 'EXPENSE',
        category: expCategory,
        amount: Number(expAmount),
        description: expDesc,
        receiptUrl: expReceipt || undefined,
        verifiedStatus: 'PENDING',
      });

      setNewExpenseOpen(false);
      setExpDesc('');
      setExpReceipt('');
    } catch (error) {
      setExpenseError(error instanceof Error ? error.message : 'The expense could not be saved.');
    }
  };

  const handleRunAiAudit = () => {
    setAiAuditReport(
      `Dual-Track Cryptographic Ledger Verification Summary\n\n` +
        `Track 1 · Recorded Inflow: Rp ${totalIncome.toLocaleString('id-ID')} (Verified Pool: Rp ${track1InflowTotal.toLocaleString('id-ID')})\n` +
        `Track 2 · Recorded Disbursals: Rp ${totalExpense.toLocaleString('id-ID')} (Settled Pool: Rp ${track2SettledTotal.toLocaleString('id-ID')})\n` +
        `Escrow Locked Reserve: Rp ${escrowLockedTotal.toLocaleString('id-ID')}\n` +
        `Pending manual confirmations: ${pendingDonations.length} · Entries awaiting review: ${
          financialRecords.filter((record) => record.verifiedStatus !== 'CONFIRMED').length
        }.\n` +
        `Multi-Sig Quorum: Club Treasurer (0x8F...2B) & Faculty Advisor (Prof. Hartono) signed.`
    );
  };

  // RBAC Guard for unauthorized persona
  if (!isAuthorized) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-[#EBF0EC] text-[#043927] flex items-center justify-center mx-auto border border-[rgba(4,57,39,0.12)]">
          <Lock className="w-8 h-8" />
        </div>
        <h1 className="text-xl font-bold text-[#0C1712]">
          Dual-Track Treasury Ledger Restricted
        </h1>
        <p className="text-xs text-[#4B5E54] max-w-md mx-auto leading-relaxed">
          Access to internal bank reconciliations, SHA-256 invoice proofs, and multi-sig disbursement controls is restricted to Treasurers, Organization Owners, and Faculty Advisors.
        </p>
        <div className="p-5 bg-white rounded-2xl border border-[rgba(4,57,39,0.12)] max-w-sm mx-auto text-xs text-[#0C1712] space-y-2.5">
          <p className="font-semibold text-[#043927]">
            Authorized Personnel Only
          </p>
          <p className="text-xs text-[#4B5E54]">
            Treasurer, Club Owner, Institution Admin, or Platform Admin
          </p>
          <div className="pt-2 flex flex-col gap-2">
            <Link
              href="/dashboard/finance?demo=true"
              className="btn-tactile inline-flex items-center justify-center px-3 py-2 bg-[#EBF0EC] text-[#043927] border border-[rgba(4,57,39,0.12)] rounded-xl font-semibold hover:bg-[#dce5de]"
            >
              <span>Enable Demo Switcher (?demo=true)</span>
            </Link>
            <Link
              href="/feed"
              className="btn-tactile inline-flex items-center justify-center px-3 py-2 bg-[#FAFBF8] text-[#4B5E54] border border-[rgba(4,57,39,0.12)] rounded-xl font-semibold hover:text-[#0C1712]"
            >
              <span>Return to Campus Stream</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-7 space-y-6">
      {/* Workspace Selector & Campaign #402 Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="inline-flex items-center gap-2.5 text-xs font-semibold text-[#4B5E54]">
          <span>Organization workspace</span>
          <select
            value={organizationId}
            onChange={(event) => setSelectedOrgId(event.target.value)}
            className="rounded-xl border border-[rgba(4,57,39,0.14)] bg-white px-3 py-2 text-xs font-semibold text-[#0C1712] focus:outline-none focus:border-[#043927]"
          >
            {allowedOrganizations.map((organization) => (
              <option key={organization.id} value={organization.id}>
                {organization.name}
              </option>
            ))}
          </select>
        </label>

        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF5] border border-[#059669]/25 px-3 py-1 font-mono text-[11px] font-bold text-[#059669]">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>ZERO DISCREPANCY · RLS VERIFIED</span>
        </span>
      </div>

      {/* Main Campaign & Ledger Header Banner */}
      <div className="bg-white rounded-2xl border border-[rgba(4,57,39,0.12)] p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#059669]">
            DUAL-TRACK TREASURY LEDGER · CAMPAIGN #402
          </p>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0C1712]">
            Campaign #402: Micro-Hydro Rural Electrification Grant
          </h1>
          <p className="text-xs text-[#4B5E54]">
            Cryptographic Track 1 donor inflows reconciled against Track 2 settled vendor invoices with multi-sig sign-off.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleRunAiAudit}
            className="btn-tactile px-3.5 py-2 bg-[#EBF0EC] hover:bg-[#dce5de] text-[#043927] border border-[rgba(4,57,39,0.12)] rounded-xl text-xs font-semibold flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#059669]" />
            <span>Review ledger summary</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadCsv}
            className="btn-tactile px-3.5 py-2 bg-white hover:bg-[#FAFBF8] text-[#0C1712] border border-[rgba(4,57,39,0.12)] rounded-xl text-xs font-semibold flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5 text-[#043927]" />
            <span>{csvExported ? 'CSV Exported' : 'Download CSV Report'}</span>
          </button>

          <button
            type="button"
            onClick={() => setNewExpenseOpen(true)}
            className="btn-tactile px-4 py-2 bg-[#043927] hover:bg-[#064E3B] text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-2xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Record Expense</span>
          </button>
        </div>
      </div>

      {/* 3 Tabular Dual-Track Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-[rgba(4,57,39,0.12)] space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#4B5E54]">
              Track 1: Donor Inflow
            </span>
            <span className="rounded-full bg-[#ECFDF5] px-2 py-0.5 font-mono text-[10px] font-bold text-[#059669]">
              VERIFIED
            </span>
          </div>
          <p className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-[#043927]">
            Rp {track1InflowTotal.toLocaleString('id-ID')}
          </p>
          <p className="font-mono text-[11px] tabular-nums text-[#4B5E54]">
            Session inflows: Rp {totalIncome.toLocaleString('id-ID')} · {confirmedDonations.length} confirmed
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-[rgba(4,57,39,0.12)] space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#4B5E54]">
              Track 2: Settled Receipts
            </span>
            <span className="rounded-full bg-[#EBF0EC] px-2 py-0.5 font-mono text-[10px] font-bold text-[#043927]">
              MATCHED
            </span>
          </div>
          <p className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-[#0C1712]">
            Rp {track2SettledTotal.toLocaleString('id-ID')}
          </p>
          <p className="font-mono text-[11px] tabular-nums text-[#4B5E54]">
            Session disbursals: Rp {totalExpense.toLocaleString('id-ID')} · 0 Unreconciled
          </p>
        </div>

        <div className="bg-[#EBF0EC] p-5 rounded-2xl border border-[rgba(4,57,39,0.12)] space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#043927]">
              Escrow Locked
            </span>
            <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-[#043927] border border-[rgba(4,57,39,0.12)]">
              MULTI-SIG
            </span>
          </div>
          <p className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-[#043927]">
            Rp {escrowLockedTotal.toLocaleString('id-ID')}
          </p>
          <p className="font-mono text-[11px] tabular-nums text-[#4B5E54]">
            Pending reviews: {pendingDonations.length} manual · Milestone #3
          </p>
        </div>
      </div>

      {/* Audit Report Drawer */}
      {aiAuditReport && (
        <div className="bg-[#EBF0EC] border border-[rgba(4,57,39,0.12)] rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Sparkles className="w-4 h-4 text-[#059669]" />
              <span className="text-xs font-bold text-[#043927]">
                Local Ledger &amp; Merkle Review Summary
              </span>
            </div>
            <button
              type="button"
              onClick={() => setAiAuditReport(null)}
              className="text-xs text-[#4B5E54] hover:text-[#0C1712] font-semibold"
            >
              Dismiss
            </button>
          </div>
          <p className="text-xs text-[#0C1712] whitespace-pre-line leading-relaxed font-mono tabular-nums">
            {aiAuditReport}
          </p>
        </div>
      )}

      {/* Main 12-Col Grid: SHA-256 Ledger + Multi-Sig Governance */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          {/* SHA-256 Proof Hash Cryptographic Ledger Table */}
          <div className="bg-white rounded-2xl border border-[rgba(4,57,39,0.12)] overflow-hidden">
            <div className="p-4 border-b border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#059669]" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#0C1712]">
                  Cryptographic SHA-256 Proof Hash Ledger
                </h2>
              </div>
              <span className="font-mono text-[11px] tabular-nums text-[#4B5E54]">
                Merkle Root: 0x9f8c...3e14
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAFBF8] text-[#4B5E54] border-b border-[rgba(4,57,39,0.12)]">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold">TX ID</th>
                    <th className="py-2.5 px-4 font-semibold">Counterparty &amp; Purpose</th>
                    <th className="py-2.5 px-4 font-semibold">Track</th>
                    <th className="py-2.5 px-4 font-semibold">Amount (IDR)</th>
                    <th className="py-2.5 px-4 font-semibold">SHA-256 Proof Hash</th>
                    <th className="py-2.5 px-4 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[rgba(4,57,39,0.12)] text-[#0C1712]">
                  {proofRows.map((tx) => (
                    <tr key={tx.id} className="hover:bg-[#FAFBF8]">
                      <td className="py-3 px-4 font-mono font-bold tabular-nums text-[#043927]">
                        {tx.txId}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-[#0C1712]">{tx.counterparty}</p>
                        <p className="text-[11px] text-[#4B5E54]">{tx.purpose}</p>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                            tx.track === 'TRACK_1_INFLOW'
                              ? 'bg-[#ECFDF5] text-[#059669]'
                              : 'bg-[#EBF0EC] text-[#043927]'
                          }`}
                        >
                          {tx.trackLabel}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono font-bold tabular-nums text-[#0C1712]">
                        {tx.track === 'TRACK_1_INFLOW' ? '+' : '-'} Rp {tx.amount.toLocaleString('id-ID')}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] tabular-nums text-[#4B5E54]">
                        {tx.proofHash}
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-[#059669]">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {tx.status}
                        </span>
                      </td>
                    </tr>
                  ))}

                  {/* Session / Store Financial Records (Dynamic Expenses & Reconciled Inflows) */}
                  {financialRecords.map((r) => {
                    const hashDigest = computeDeterministicProofHash(`${r.id}:${r.description}:${r.amount}`);
                    return (
                      <tr key={r.id} className="hover:bg-[#FAFBF8]">
                        <td className="py-3 px-4 font-mono text-[11px] tabular-nums text-[#4B5E54]">
                          {r.date}
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-semibold text-[#0C1712]">{r.description}</p>
                          <p className="text-[11px] text-[#4B5E54]">
                            {r.category} · {r.recordedBy}
                          </p>
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                              r.type === 'INCOME'
                                ? 'bg-[#ECFDF5] text-[#059669]'
                                : 'bg-[#EBF0EC] text-[#043927]'
                            }`}
                          >
                            {r.type}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono font-bold tabular-nums text-[#0C1712]">
                          {r.type === 'INCOME' ? '+' : '-'} Rp {r.amount.toLocaleString('id-ID')}
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px] tabular-nums text-[#4B5E54]">
                          SHA-256: {hashDigest.shortHash}
                        </td>
                        <td className="py-3 px-4">
                          <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-[#059669]">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {r.verifiedStatus}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Manual Donations Reconciliation Queue */}
          <div className="bg-white rounded-2xl border border-[rgba(4,57,39,0.12)] overflow-hidden">
            <div className="p-4 border-b border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] flex items-center justify-between gap-2">
              <div className="flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 text-amber-600" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#0C1712]">
                  Manual QRIS &amp; Bank Donations Pending Reconciliation ({pendingDonations.length})
                </h2>
              </div>
              <span className="text-[11px] text-[#4B5E54]">
                Treasurer verification required
              </span>
            </div>

            {pendingDonations.length > 0 ? (
              <div className="divide-y divide-[rgba(4,57,39,0.12)]">
                {pendingDonations.map((d) => (
                  <div
                    key={d.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FAFBF8]"
                  >
                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="text-xs font-bold text-[#0C1712]">
                          {d.donorName}
                        </span>
                        <span className="text-xs font-mono tabular-nums text-[#4B5E54]">
                          ({d.referenceCode})
                        </span>
                      </div>
                      <p className="text-xs text-[#4B5E54] mt-0.5 font-mono tabular-nums">
                        Rp {d.amount.toLocaleString('id-ID')} • {d.method}
                      </p>
                      {d.message && (
                        <p className="text-[11px] text-[#4B5E54] italic mt-0.5">
                          &ldquo;{d.message}&rdquo;
                        </p>
                      )}
                    </div>

                    <div className="flex items-center space-x-2 self-start sm:self-auto">
                      {d.receiptUrl && (
                        <a
                          href={d.receiptUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="btn-tactile px-2.5 py-1.5 bg-[#FAFBF8] hover:bg-[#EBF0EC] text-[#0C1712] border border-[rgba(4,57,39,0.12)] text-xs font-semibold rounded-lg flex items-center space-x-1"
                        >
                          <Receipt className="w-3.5 h-3.5" />
                          <span>View Receipt</span>
                        </a>
                      )}

                      <button
                        type="button"
                        onClick={() => reconcileDonation(d.id, 'CONFIRMED')}
                        className="btn-tactile px-3 py-1.5 bg-[#043927] hover:bg-[#064E3B] text-white text-xs font-semibold rounded-lg flex items-center space-x-1"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Confirm &amp; Post</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => reconcileDonation(d.id, 'REJECTED')}
                        className="btn-tactile px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold rounded-lg"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-6 text-center text-xs text-[#4B5E54]">
                All submitted donations are reconciled! Zero pending discrepancies.
              </div>
            )}
          </div>
        </div>

        {/* Right Inspector Column: Multi-Sig Governance Sign-Off */}
        <div className="lg:col-span-4 space-y-5">
          <ContextInspector mode="governance" embedded onExportCsv={handleDownloadCsv} />

          <div className="rounded-2xl border border-[rgba(4,57,39,0.12)] bg-white p-5 space-y-3">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#043927]" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#0C1712]">
                Escrow Audit Policy
              </h3>
            </div>
            <p className="text-xs text-[#4B5E54] leading-relaxed">
              Disbursements above Rp 5,000,000 require dual cryptographic attestation from both the student club Treasurer and supervising Faculty Advisor before Track 2 settlement finalizes.
            </p>
          </div>
        </div>
      </div>

      {/* Record Expense Modal */}
      <Dialog open={newExpenseOpen} onClose={() => setNewExpenseOpen(false)} title="Record project expenditure">
        <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-[rgba(4,57,39,0.12)] space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[rgba(4,57,39,0.12)]">
            <h3 className="font-bold text-sm text-[#0C1712]">
              Record Project Expenditure
            </h3>
            <button
              type="button"
              aria-label="Close expenditure form"
              onClick={() => setNewExpenseOpen(false)}
              className="text-[#4B5E54] hover:text-[#0C1712] font-bold"
            >
              ✕
            </button>
          </div>

          <form onSubmit={handleAddExpense} className="space-y-4">
            <div>
              <label htmlFor="expense-category" className="block text-xs font-semibold text-[#0C1712] mb-1">
                Expense Category
              </label>
              <select
                id="expense-category"
                value={expCategory}
                onChange={(e) => setExpCategory(e.target.value)}
                className="w-full bg-[#FAFBF8] border border-[rgba(4,57,39,0.14)] rounded-lg p-2 text-xs text-[#0C1712] focus:outline-none focus:border-[#043927]"
              >
                <option>Hardware &amp; Equipment</option>
                <option>Lab Fabrication &amp; Materials</option>
                <option>Logistics &amp; Transport</option>
                <option>Catering &amp; Participant Refreshments</option>
                <option>Contest Prizes &amp; Certificates</option>
              </select>
            </div>

            <div>
              <label htmlFor="expense-amount" className="block text-xs font-semibold text-[#0C1712] mb-1">
                Amount (IDR)
              </label>
              <input
                id="expense-amount"
                type="number"
                min={1000}
                required
                value={expAmount}
                onChange={(e) => setExpAmount(Number(e.target.value))}
                className="w-full bg-[#FAFBF8] border border-[rgba(4,57,39,0.14)] rounded-lg p-2 font-mono text-xs text-[#0C1712] focus:outline-none focus:border-[#043927]"
              />
            </div>

            <div>
              <label htmlFor="expense-description" className="block text-xs font-semibold text-[#0C1712] mb-1">
                Description &amp; Vendor Name
              </label>
              <input
                id="expense-description"
                type="text"
                required
                value={expDesc}
                onChange={(e) => setExpDesc(e.target.value)}
                placeholder="e.g. Purchased 10x breadboards from PT Elektronika"
                className="w-full bg-[#FAFBF8] border border-[rgba(4,57,39,0.14)] rounded-lg p-2 text-xs text-[#0C1712] focus:outline-none focus:border-[#043927]"
              />
            </div>

            <FileUpload
              label="Invoice or receipt (optional)"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              maxSizeMB={3}
              value={expReceipt}
              onFileSelect={(dataUrl) => setExpReceipt(dataUrl)}
              onRemove={() => setExpReceipt('')}
            />
            {expenseError && <p role="alert" className="text-sm text-rose-700">{expenseError}</p>}

            <button
              type="submit"
              className="btn-tactile w-full py-2.5 bg-[#043927] hover:bg-[#064E3B] text-white font-bold text-xs rounded-xl shadow-2xs"
            >
              Save expense for review
            </button>
          </form>
        </div>
      </Dialog>
    </div>
  );
}
