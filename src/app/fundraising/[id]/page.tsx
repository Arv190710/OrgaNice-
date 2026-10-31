'use client';

import React, { useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useOrganiceStore } from '@/lib/store';
import { QrisDisplay } from '@/components/fundraising/QrisDisplay';
import {
  HeartHandshake,
  ShieldCheck,
  Calendar,
  Wallet,
  Building2,
  QrCode,
  CreditCard,
  CheckCircle2,
  AlertCircle,
  Copy,
  Upload,
  ArrowRight,
  TrendingUp,
  FileText,
  Clock,
  Sparkles,
} from 'lucide-react';
import { DonationMethod } from '@/lib/types';

export default function FundraisingCampaignPage() {
  const params = useParams();
  const campaignId = params?.id as string;
  const { campaigns, activePersona, submitDonation, donations } = useOrganiceStore();

  const campaign = campaigns.find((c) => c.id === campaignId);

  const campaignDonations = campaign ? donations.filter((d) => d.campaignId === campaign.id) : [];

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [method, setMethod] = useState<DonationMethod>('QRIS_MANUAL');
  const [amount, setAmount] = useState<number>(100000);
  const [donorName, setDonorName] = useState(activePersona.name);
  const [donorEmail, setDonorEmail] = useState(activePersona.email);
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [receiptUrl, setReceiptUrl] = useState('');
  const [message, setMessage] = useState('');
  const [copiedAccount, setCopiedAccount] = useState(false);
  const [completedTx, setCompletedTx] = useState<any | null>(null);

  if (!campaign) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
          <HeartHandshake className="w-8 h-8" />
        </div>
        <h1 className="text-xl font-bold text-slate-900">
          Campaign Not Found
        </h1>
        <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
          The requested fundraising initiative <code className="font-mono text-slate-700 bg-slate-100 px-1 py-0.5 rounded">&ldquo;{campaignId}&rdquo;</code> could not be found or has concluded.
        </p>
        <div className="pt-2">
          <Link
            href="/fundraising"
            className="inline-flex items-center space-x-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-colors"
          >
            <span>Back to Fundraising Directory</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    );
  }

  const percentFunded = Math.min(
    100,
    Math.round((campaign.currentAmount / campaign.targetAmount) * 100)
  );

  const handleCopyAccount = () => {
    navigator.clipboard.writeText(campaign.bankInfo.accountNumber);
    setCopiedAccount(true);
    setTimeout(() => setCopiedAccount(false), 2000);
  };

  const handleDonationSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const tx = submitDonation({
      campaignId: campaign.id,
      amount: Number(amount),
      method,
      donorName,
      donorEmail,
      isAnonymous,
      receiptUrl: receiptUrl || 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?w=600&fit=crop',
      message,
    });

    setCompletedTx(tx);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      {/* Campaign Header & Hero */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-subtle p-6 sm:p-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
          <div className="space-y-3 flex-1">
            <div className="flex items-center space-x-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200">
                {campaign.category}
              </span>
              <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                Active Initiative
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 leading-tight">
              {campaign.title}
            </h1>

            {/* Organizer row */}
            <div className="flex items-center space-x-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={campaign.organizationLogo}
                alt={campaign.organizationName}
                className="w-6 h-6 rounded-md object-cover border border-slate-200"
              />
              <span className="text-xs font-semibold text-slate-800">
                {campaign.organizationName}
              </span>
              {campaign.isOrganizerVerified && (
                <span className="inline-flex items-center space-x-1 text-emerald-700 font-semibold text-xs bg-emerald-50 px-2 py-0.2 rounded-full border border-emerald-200">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Verified Club</span>
                </span>
              )}
            </div>
          </div>

          {/* Progress Box */}
          <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200 w-full md:w-80 space-y-4">
            <div>
              <span className="text-[11px] text-slate-500 font-medium">Fundraising Target</span>
              <p className="text-2xl font-extrabold text-slate-900">
                Rp {campaign.currentAmount.toLocaleString()}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                of Rp {campaign.targetAmount.toLocaleString()} goal ({percentFunded}%)
              </p>
            </div>

            {/* Progress Bar */}
            <div className="w-full bg-slate-200 rounded-full h-2.5 overflow-hidden">
              <div
                className="bg-emerald-600 h-2.5 rounded-full transition-all duration-500"
                style={{ width: `${percentFunded}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-xs text-slate-500">
              <span><strong>{campaign.donorCount}</strong> Backers</span>
              <span>Deadline: <strong>{campaign.deadline}</strong></span>
            </div>

            <button
              onClick={() => {
                setCompletedTx(null);
                setModalOpen(true);
              }}
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-sm transition-colors flex items-center justify-center space-x-2"
            >
              <HeartHandshake className="w-4 h-4" />
              <span>Support This Campaign</span>
            </button>
          </div>
        </div>
      </div>

      {/* Trust & Transparency Disclosure (Section 9 Requirement) */}
      <div className="bg-amber-50/80 border border-amber-200/90 rounded-2xl p-5 text-xs text-amber-950 flex items-start space-x-3.5 shadow-subtle">
        <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-bold text-amber-900">
            Financial Disclosure & Payment Verification Policy
          </p>
          <p className="leading-relaxed">
            Institutional Chapter Verification signifies vetted official university letterhead accreditation; it is not a direct audit guarantee of financial statements or event delivery. Donations made via Manual QRIS or Bank Transfer
            remain <strong>"Pending Confirmation"</strong> until reconciled with bank
            receipts by the organization treasurer. Real-time automatic clearance is strictly limited to verified gateway transactions.
          </p>
        </div>
      </div>

      {/* Main Grid: Details, Itemized Budget & Donor Wall */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-6">
          {/* Campaign Purpose */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-subtle space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              Purpose & Intended Use of Funds
            </h2>
            <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
              {campaign.description}
            </p>
          </div>

          {/* Itemized Budget Breakdown Table (Section 9 Requirement) */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-subtle overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <FileText className="w-4 h-4 text-emerald-600" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                  Itemized Budget Allocation
                </h3>
              </div>
              <span className="text-[11px] text-slate-500 font-medium">
                100% Itemized
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold">Budget Item</th>
                    <th className="py-2.5 px-4 font-semibold">Allocated Target</th>
                    <th className="py-2.5 px-4 font-semibold">Disbursed / Spent</th>
                    <th className="py-2.5 px-4 font-semibold">Notes / Vendor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {campaign.budgetItems.map((b, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/50">
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        {b.item}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-800">
                        Rp {b.plannedAmount.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 font-medium text-emerald-700">
                        Rp {b.spentAmount.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-slate-500 text-[11px]">
                        {b.notes}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Milestone Updates Timeline */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-subtle space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              Progress & Project Updates ({campaign.updates.length})
            </h3>
            <div className="space-y-4">
              {campaign.updates.map((u, idx) => (
                <div key={idx} className="border-l-2 border-emerald-500 pl-4 space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-900">{u.title}</span>
                    <span className="text-slate-400 text-[11px]">{u.date}</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{u.content}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Sidebar: Donor Wall & Bank Details */}
        <div className="space-y-6">
          {/* Bank & QRIS Details Card */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-subtle space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              Official Club Account
            </h3>
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
              <p className="text-xs font-bold text-slate-800">{campaign.bankInfo.bankName}</p>
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono font-semibold text-slate-900">
                  {campaign.bankInfo.accountNumber}
                </span>
                <button
                  onClick={handleCopyAccount}
                  className="p-1 text-slate-500 hover:text-emerald-700"
                  title="Copy account number"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>
              {copiedAccount && (
                <span className="text-[10px] text-emerald-600 font-semibold block">
                  Account number copied!
                </span>
              )}
              <p className="text-[11px] text-slate-500">
                A/N: {campaign.bankInfo.accountHolder}
              </p>
            </div>
          </div>

          {/* Recent Donors Wall */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-subtle space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              Community Donor Wall ({campaignDonations.length})
            </h3>
            <div className="space-y-3">
              {campaignDonations.map((d) => (
                <div
                  key={d.id}
                  className="p-2.5 rounded-lg border border-slate-100 bg-slate-50/60 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">{d.donorName}</span>
                    <span className="font-semibold text-emerald-700">
                      Rp {d.amount.toLocaleString()}
                    </span>
                  </div>
                  {d.message && (
                    <p className="text-[11px] text-slate-600 italic">"{d.message}"</p>
                  )}
                  <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-slate-200/60">
                    <span>{d.method}</span>
                    <span
                      className={`font-semibold ${
                        d.status === 'CONFIRMED'
                          ? 'text-emerald-600'
                          : 'text-amber-600'
                      }`}
                    >
                      {d.status === 'CONFIRMED' ? 'Confirmed' : 'Pending Confirmation'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Dual Checkout Modal (Section 9 Requirement) */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-sm text-slate-900">
                Support Campaign: {campaign.title}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 font-bold"
              >
                ✕
              </button>
            </div>

            {completedTx ? (
              /* Success / Pending Receipt View */
              <div className="text-center py-6 space-y-3">
                <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h4 className="font-bold text-base text-slate-900">
                  {completedTx.status === 'CONFIRMED'
                    ? 'Payment Confirmed by Gateway!'
                    : 'Donation Receipt Submitted!'}
                </h4>
                <p className="text-xs text-slate-600 max-w-sm mx-auto leading-relaxed">
                  {completedTx.status === 'CONFIRMED'
                    ? `Thank you for your generous gift of Rp ${completedTx.amount.toLocaleString()}. Your payment was instantly verified and recorded.`
                    : `Thank you for supporting this cause. Your transfer of Rp ${completedTx.amount.toLocaleString()} is marked as "Pending Confirmation" until reconciled by the treasurer.`}
                </p>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs font-mono max-w-xs mx-auto">
                  Reference: {completedTx.referenceCode}
                </div>
                <button
                  onClick={() => setModalOpen(false)}
                  className="mt-4 px-6 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold"
                >
                  Close & View Campaign
                </button>
              </div>
            ) : (
              /* Form View */
              <form onSubmit={handleDonationSubmit} className="space-y-4">
                {/* Method Switcher */}
                <div className="flex rounded-xl bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setMethod('QRIS_MANUAL')}
                    className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all flex items-center justify-center space-x-1.5 ${
                      method === 'QRIS_MANUAL'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>Manual QRIS / Bank</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMethod('GATEWAY_CARD')}
                    className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all flex items-center justify-center space-x-1.5 ${
                      method === 'GATEWAY_CARD'
                        ? 'bg-white text-emerald-800 shadow-sm'
                        : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                    <span>Payment Gateway (Instant)</span>
                  </button>
                </div>

                {/* Amount presets */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Select Contribution Amount (IDR)
                  </label>
                  <div className="grid grid-cols-4 gap-2 mb-2">
                    {[50000, 100000, 250000, 500000].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setAmount(preset)}
                        className={`py-1.5 text-xs font-semibold rounded-lg border transition-all ${
                          amount === preset
                            ? 'bg-emerald-50 border-emerald-600 text-emerald-800'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        Rp {preset / 1000}k
                      </button>
                    ))}
                  </div>
                  <input
                    type="number"
                    min={10000}
                    value={amount}
                    onChange={(e) => setAmount(Number(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-500"
                  />
                </div>

                {/* Donor Details */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Your Name
                    </label>
                    <input
                      type="text"
                      required
                      value={donorName}
                      onChange={(e) => setDonorName(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      value={donorEmail}
                      onChange={(e) => setDonorEmail(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-500"
                    />
                  </div>
                </div>

                {/* Optional Message */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Support Message (Optional)
                  </label>
                  <input
                    type="text"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="e.g. Good luck at RoboCup!"
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-500"
                  />
                </div>

                {/* Method-specific instructions */}
                {method === 'QRIS_MANUAL' ? (
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-3">
                    <QrisDisplay
                      merchantName={campaign.bankInfo.accountHolder}
                      amount={amount}
                      referenceCode="QRIS-SCAN"
                    />

                    <div className="space-y-1">
                      <p className="font-semibold text-slate-800">
                        Or Manual Bank Transfer:
                      </p>
                      <p className="text-slate-600 text-[11px]">
                        Transfer to {campaign.bankInfo.bankName} Account:{' '}
                        <strong>{campaign.bankInfo.accountNumber}</strong> (A/N {campaign.bankInfo.accountHolder}).
                      </p>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Optional Payment Receipt URL / Reference:
                      </label>
                      <input
                        type="text"
                        value={receiptUrl}
                        onChange={(e) => setReceiptUrl(e.target.value)}
                        placeholder="https://... (or leave blank for sample proof)"
                        className="w-full bg-white border border-slate-300 rounded-lg p-1.5 text-xs text-slate-900 focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 text-xs text-emerald-900 space-y-1">
                    <p className="font-semibold">Payment Gateway Sandbox Mode</p>
                    <p className="text-[11px] leading-relaxed">
                      Instant clearance will simulate card / e-wallet processing and record
                      this donation with a "Confirmed Provider" badge.
                    </p>
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-sm transition-colors"
                >
                  {method === 'GATEWAY_CARD'
                    ? `Pay Rp ${amount.toLocaleString()} with Gateway`
                    : `Submit Rp ${amount.toLocaleString()} Manual Donation`}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
