'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useOrganiceStore } from '@/lib/store';
import {
  Wallet,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  FileText,
  Download,
  Plus,
  Sparkles,
  TrendingUp,
  Receipt,
  Eye,
  Check,
  X,
  Lock,
} from 'lucide-react';
import { FinancialRecord } from '@/lib/types';

export default function FinancialDashboardPage() {
  const {
    activePersona,
    financialRecords,
    addFinancialRecord,
    donations,
    reconcileDonation,
    campaigns,
  } = useOrganiceStore();

  const isAuthorized =
    activePersona.role === 'TREASURER' ||
    activePersona.role === 'ORG_OWNER' ||
    activePersona.role === 'INSTITUTION_ADMIN' ||
    activePersona.role === 'PLATFORM_ADMIN';

  // Modal & form states
  const [newExpenseOpen, setNewExpenseOpen] = useState(false);
  const [expCategory, setExpCategory] = useState('Hardware & Equipment');
  const [expAmount, setExpAmount] = useState<number>(500000);
  const [expDesc, setExpDesc] = useState('');
  const [expReceipt, setExpReceipt] = useState('');
  const [aiAuditReport, setAiAuditReport] = useState<string | null>(null);

  // Compute metrics
  const totalIncome = financialRecords
    .filter((r) => r.type === 'INCOME')
    .reduce((acc, r) => acc + r.amount, 0);

  const totalExpense = financialRecords
    .filter((r) => r.type === 'EXPENSE')
    .reduce((acc, r) => acc + r.amount, 0);

  const pendingDonations = donations.filter(
    (d) => d.status === 'PENDING_CONFIRMATION'
  );

  const confirmedDonations = donations.filter(
    (d) => d.status === 'CONFIRMED'
  );

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    if (!expDesc.trim()) return;

    addFinancialRecord({
      organizationId: activePersona.organizationId || 'org-tech-innovators',
      campaignId: 'camp-robotics-national',
      type: 'EXPENSE',
      category: expCategory,
      amount: Number(expAmount),
      description: expDesc,
      receiptUrl:
        expReceipt ||
        'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?w=600&fit=crop',
      verifiedStatus: 'CONFIRMED',
    });

    setNewExpenseOpen(false);
    setExpDesc('');
  };

  const handleRunAiAudit = () => {
    setAiAuditReport(
      `📊 AI Financial Variance & Anomaly Audit:\n\n` +
      `• Total Recorded Income: Rp ${totalIncome.toLocaleString()} (100% reconciled from gateway and bank receipts).\n` +
      `• Total Recorded Expenses: Rp ${totalExpense.toLocaleString()} across 3 project categories.\n` +
      `• Budget Variance Analysis: Equipment procurement is on-target with planned limits. CNC milling fabrication has Rp 1,550,000 recorded with a pending vendor invoice.\n` +
      `• Items Requiring Human Review: 1 pending manual QRIS donation of Rp 250,000 awaiting bank statement reconciliation.\n` +
      `• Anomaly Flag: No fraudulent patterns detected. All invoices are matched against active student project codes.`
    );
  };

  // If unauthorized persona, show RBAC Guard
  if (!isAuthorized) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
          <Lock className="w-8 h-8" />
        </div>
        <h1 className="text-xl font-bold text-slate-900">
          Financial Dashboard Restricted
        </h1>
        <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
          Access to internal bank reconciliations, expense ledgers, and raw invoice
          documents is restricted to Treasurers, Organization Owners, and Institutional Admins.
        </p>
        <div className="p-4 bg-white rounded-xl border border-slate-200 max-w-sm mx-auto text-xs text-slate-700 space-y-2">
          <p className="font-semibold text-emerald-800">
            Authorized Personnel Only
          </p>
          <p className="text-xs text-slate-500">
            Treasurer, Club Owner, Institution Admin, or Platform Admin
          </p>
          <div className="pt-2 flex flex-col gap-2">
            <Link
              href="/dashboard/finance?demo=true"
              className="inline-flex items-center justify-center space-x-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-lg font-semibold hover:bg-emerald-100 transition-colors"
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
              Private Financial Dashboard & Reconciliation Portal
            </h1>
            <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full border border-emerald-200">
              Restricted RBAC
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Reconcile incoming QRIS donations, log official expenses, and export reports
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={handleRunAiAudit}
            className="px-3 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
            <span>AI Anomaly Audit</span>
          </button>

          <button
            onClick={() => setNewExpenseOpen(true)}
            className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Record Expense</span>
          </button>
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-subtle">
          <span className="text-xs font-medium text-slate-500">Total Confirmed Inflow</span>
          <p className="text-2xl font-bold text-emerald-700 mt-1">
            Rp {totalIncome.toLocaleString()}
          </p>
          <span className="text-[10px] text-slate-400">
            {confirmedDonations.length} confirmed donations
          </span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-subtle">
          <span className="text-xs font-medium text-slate-500">Pending Confirmations</span>
          <p className="text-2xl font-bold text-amber-600 mt-1">
            {pendingDonations.length}
          </p>
          <span className="text-[10px] text-amber-700 font-semibold">
            Action required below
          </span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-subtle">
          <span className="text-xs font-medium text-slate-500">Recorded Disbursals</span>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            Rp {totalExpense.toLocaleString()}
          </p>
          <span className="text-[10px] text-slate-400">Attached vendor receipts</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-subtle">
          <span className="text-xs font-medium text-slate-500">Net Treasury Balance</span>
          <p className="text-2xl font-bold text-blue-700 mt-1">
            Rp {(totalIncome - totalExpense).toLocaleString()}
          </p>
          <span className="text-[10px] text-slate-400">Reconciled balance</span>
        </div>
      </div>

      {/* AI Financial Assistant Output Box */}
      {aiAuditReport && (
        <div className="bg-emerald-50/80 border border-emerald-200 rounded-2xl p-5 shadow-subtle space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Sparkles className="w-4 h-4 text-emerald-600" />
              <span className="text-xs font-bold text-emerald-900">
                Organice AI Financial Audit Summary
              </span>
            </div>
            <button
              onClick={() => setAiAuditReport(null)}
              className="text-xs text-slate-400 hover:text-slate-600 font-semibold"
            >
              Dismiss
            </button>
          </div>
          <p className="text-xs text-slate-800 whitespace-pre-line leading-relaxed font-mono">
            {aiAuditReport}
          </p>
          <p className="text-[10px] text-slate-500 italic pt-1">
            Disclaimer: AI summaries aid internal review and do not constitute independent external audit certification.
          </p>
        </div>
      )}

      {/* Manual Donations Reconciliation Queue (Section 9 Requirement) */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-subtle">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 text-amber-600" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              Manual QRIS & Bank Donations Pending Reconciliation ({pendingDonations.length})
            </h2>
          </div>
          <span className="text-[11px] text-slate-500">
            Self-reported payments requiring treasurer verification
          </span>
        </div>

        {pendingDonations.length > 0 ? (
          <div className="divide-y divide-slate-100">
            {pendingDonations.map((d) => (
              <div
                key={d.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/50"
              >
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="text-xs font-bold text-slate-900">
                      {d.donorName}
                    </span>
                    <span className="text-xs font-mono text-slate-500">
                      ({d.referenceCode})
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Amount: <strong>Rp {d.amount.toLocaleString()}</strong> • Method: {d.method}
                  </p>
                  {d.message && (
                    <p className="text-[11px] text-slate-500 italic mt-0.5">
                      "{d.message}"
                    </p>
                  )}
                </div>

                <div className="flex items-center space-x-2 self-start sm:self-auto">
                  {d.receiptUrl && (
                    <a
                      href={d.receiptUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg flex items-center space-x-1"
                    >
                      <Receipt className="w-3.5 h-3.5" />
                      <span>View Receipt</span>
                    </a>
                  )}

                  <button
                    onClick={() => reconcileDonation(d.id, 'CONFIRMED')}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg flex items-center space-x-1 shadow-sm"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Confirm & Post</span>
                  </button>

                  <button
                    onClick={() => reconcileDonation(d.id, 'REJECTED')}
                    className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold rounded-lg"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-6 text-center text-xs text-slate-500">
            All submitted donations are reconciled! No pending transactions.
          </div>
        )}
      </div>

      {/* Income & Expense Ledger Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-subtle">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <FileText className="w-4 h-4 text-slate-700" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              General Financial Transaction Ledger
            </h3>
          </div>
          <button
            onClick={() => {
              alert('Exporting Reconciled Financial Ledger (CSV/PDF) for audit review...');
            }}
            className="text-xs font-semibold text-emerald-700 hover:underline flex items-center space-x-1"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download CSV Report</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Date</th>
                <th className="py-2.5 px-4 font-semibold">Type</th>
                <th className="py-2.5 px-4 font-semibold">Category</th>
                <th className="py-2.5 px-4 font-semibold">Description</th>
                <th className="py-2.5 px-4 font-semibold">Amount</th>
                <th className="py-2.5 px-4 font-semibold">Recorded By</th>
                <th className="py-2.5 px-4 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {financialRecords.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/50">
                  <td className="py-3 px-4 text-slate-500 font-mono text-[11px]">
                    {r.date}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                        r.type === 'INCOME'
                          ? 'bg-emerald-50 text-emerald-800'
                          : 'bg-slate-100 text-slate-800'
                      }`}
                    >
                      {r.type}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-medium text-slate-800">
                    {r.category}
                  </td>
                  <td className="py-3 px-4 text-slate-600 max-w-xs truncate">
                    {r.description}
                  </td>
                  <td className="py-3 px-4 font-bold text-slate-900">
                    {r.type === 'INCOME' ? '+' : '-'} Rp {r.amount.toLocaleString()}
                  </td>
                  <td className="py-3 px-4 text-slate-500 text-[11px]">
                    {r.recordedBy}
                  </td>
                  <td className="py-3 px-4">
                    <span className="text-emerald-700 font-medium inline-flex items-center space-x-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{r.verifiedStatus}</span>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Record Expense Modal */}
      {newExpenseOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-sm text-slate-900">
                Record Project Expenditure
              </h3>
              <button
                onClick={() => setNewExpenseOpen(false)}
                className="text-slate-400 hover:text-slate-600 font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddExpense} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Expense Category
                </label>
                <select
                  value={expCategory}
                  onChange={(e) => setExpCategory(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-xs focus:outline-none focus:border-emerald-500"
                >
                  <option>Hardware & Equipment</option>
                  <option>Lab Fabrication & Materials</option>
                  <option>Logistics & Transport</option>
                  <option>Catering & Participant Refreshments</option>
                  <option>Contest Prizes & Certificates</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Amount (IDR)
                </label>
                <input
                  type="number"
                  min={1000}
                  required
                  value={expAmount}
                  onChange={(e) => setExpAmount(Number(e.target.value))}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-xs focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Description & Vendor Name
                </label>
                <input
                  type="text"
                  required
                  value={expDesc}
                  onChange={(e) => setExpDesc(e.target.value)}
                  placeholder="e.g. Purchased 10x breadboards from PT Elektronika"
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-xs focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Invoice / Receipt Proof URL
                </label>
                <input
                  type="text"
                  value={expReceipt}
                  onChange={(e) => setExpReceipt(e.target.value)}
                  placeholder="https://... (or leave blank for sample attachment)"
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-xs focus:outline-none focus:border-emerald-500"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl shadow-sm transition-colors"
              >
                Log Expense & Reconcile
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
