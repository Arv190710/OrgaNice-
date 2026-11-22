'use client';

import React, { useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { MediaImage } from '@/components/ui/MediaImage';
import { useOrganiceStore } from '@/lib/store';
import { QrisDisplay } from '@/components/fundraising/QrisDisplay';
import { ContextInspector } from '@/components/layout/ContextInspector';
import { computeDeterministicProofHash, LEDGER_PROOF_TRANSACTIONS } from '@/lib/seed-fixtures';
import {
  HeartHandshake,
  ShieldCheck,
  QrCode,
  CreditCard,
  CheckCircle2,
  AlertCircle,
  Copy,
  ArrowRight,
  FileText,
  Lock,
} from 'lucide-react';
import { DonationMethod, DonationRecord } from '@/lib/types';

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
  const [completedTx, setCompletedTx] = useState<(DonationRecord & { proofHash?: string; txId?: string }) | null>(null);
  const [donationError, setDonationError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!campaign) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-[#EBF0EC] text-[#043927] flex items-center justify-center mx-auto border border-[rgba(4,57,39,0.12)]">
          <HeartHandshake className="w-8 h-8" />
        </div>
        <h1 className="text-xl font-bold text-[#0C1712]">
          Campaign Not Found
        </h1>
        <p className="text-xs text-[#4B5E54] max-w-sm mx-auto leading-relaxed">
          The requested fundraising initiative{' '}
          <code className="font-mono text-[#043927] bg-[#EBF0EC] px-1.5 py-0.5 rounded">&ldquo;{campaignId}&rdquo;</code>{' '}
          could not be found or has concluded.
        </p>
        <div className="pt-2">
          <Link
            href="/fundraising"
            className="btn-tactile inline-flex items-center space-x-1.5 px-4 py-2 bg-[#043927] hover:bg-[#064E3B] text-white rounded-xl text-xs font-semibold shadow-2xs"
          >
            <span>Back to Fundraising Directory</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    );
  }

  const percentFunded = Math.min(100, Math.round((campaign.currentAmount / campaign.targetAmount) * 100));
  const totalBudgetSpent = campaign.budgetItems.reduce((sum, item) => sum + item.spentAmount, 0);
  const escrowLocked = Math.max(0, campaign.currentAmount - totalBudgetSpent);
  const campaignProofs = LEDGER_PROOF_TRANSACTIONS.filter(
    (tx) => tx.campaignId === campaign.id || tx.organizationId === campaign.organizationId
  );

  const handleCopyAccount = () => {
    navigator.clipboard.writeText(campaign.bankInfo.accountNumber);
    setCopiedAccount(true);
    setTimeout(() => setCopiedAccount(false), 2000);
  };

  const handleDonationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setDonationError('');
    setSubmitting(true);
    try {
      const tx = submitDonation({
        campaignId: campaign.id,
        amount: Number(amount),
        method,
        donorName,
        donorEmail,
        isAnonymous,
        receiptUrl: receiptUrl.trim() ? receiptUrl.trim() : undefined,
        message,
      });
      const idempotencyKey = `${campaign.id}:${activePersona.id}:${amount}:${tx.id}`;

      let serverProof: { proofHash?: string; transactionId?: string } = {};
      try {
        const res = await fetch('/api/donate', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': idempotencyKey,
          },
          body: JSON.stringify({
            campaignId: campaign.id,
            campaignTitle: campaign.title,
            amount: Number(amount),
            method,
            donorName,
            donorEmail,
            idempotencyKey,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          serverProof = { proofHash: data.proofHash, transactionId: data.transactionId };
        }
      } catch {
        // Fallback to deterministic local digest below when offline
      }

      const fallbackDigest = computeDeterministicProofHash(`${tx.id}:${tx.amount}:${tx.campaignId}`);
      setCompletedTx({
        ...tx,
        proofHash: serverProof.proofHash || `SHA-256: ${fallbackDigest.shortHash}`,
        txId: serverProof.transactionId || tx.referenceCode,
      });
    } catch (error) {
      setDonationError(error instanceof Error ? error.message : 'The contribution could not be saved.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Campaign Header & Hero */}
      <div className="bg-white rounded-2xl border border-[rgba(4,57,39,0.12)] overflow-hidden p-6 sm:p-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
          <div className="space-y-3 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#043927] bg-[#EBF0EC] px-2.5 py-1 rounded-full border border-[rgba(4,57,39,0.12)]">
                {campaign.category}
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-[#059669] bg-[#ECFDF5] px-2.5 py-1 rounded-full border border-[#059669]/25">
                <ShieldCheck className="w-3 h-3" />
                DUAL-TRACK ESCROW ACTIVE
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0C1712] leading-tight">
              {campaign.title}
            </h1>

            {/* Organizer row */}
            <div className="flex items-center space-x-2">
              <MediaImage
                src={campaign.organizationLogo}
                alt={campaign.organizationName}
                className="w-6 h-6 rounded-md object-cover border border-[rgba(4,57,39,0.12)]"
              />
              <span className="text-xs font-semibold text-[#0C1712]">
                {campaign.organizationName}
              </span>
              {campaign.isOrganizerVerified && (
                <span className="inline-flex items-center space-x-1 text-[#059669] font-semibold text-xs bg-[#ECFDF5] px-2 py-0.5 rounded-full border border-[#059669]/25">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Verified Club</span>
                </span>
              )}
            </div>
          </div>

          {/* Progress Box */}
          <div className="bg-[#FAFBF8] p-6 rounded-2xl border border-[rgba(4,57,39,0.12)] w-full md:w-80 space-y-4">
            <div>
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#4B5E54] font-bold">
                Track 1 Verified Inflow
              </span>
              <p className="font-mono text-2xl font-bold tabular-nums text-[#043927] mt-0.5">
                Rp {campaign.currentAmount.toLocaleString('id-ID')}
              </p>
              <p className="font-mono text-xs tabular-nums text-[#4B5E54] mt-0.5">
                of Rp {campaign.targetAmount.toLocaleString('id-ID')} goal ({percentFunded}%)
              </p>
            </div>

            <div className="w-full bg-[#EBF0EC] rounded-full h-2.5 overflow-hidden">
              <div
                className="bg-[#043927] h-2.5 rounded-full transition-editorial"
                style={{ width: `${percentFunded}%` }}
              />
            </div>

            <div className="flex items-center justify-between font-mono text-xs tabular-nums text-[#4B5E54]">
              <span><strong>{campaign.donorCount}</strong> Backers</span>
              <span>Deadline: <strong>{campaign.deadline}</strong></span>
            </div>

            <button
              type="button"
              onClick={() => {
                setCompletedTx(null);
                setModalOpen(true);
              }}
              className="btn-tactile w-full py-3 bg-[#043927] hover:bg-[#064E3B] text-white font-bold text-xs rounded-xl shadow-2xs flex items-center justify-center space-x-2"
            >
              <HeartHandshake className="w-4 h-4" />
              <span>Support This Campaign</span>
            </button>
          </div>
        </div>

        {/* 3 Tabular Dual-Track Escrow Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-[rgba(4,57,39,0.12)]">
          <div className="rounded-xl border border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] p-4">
            <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#4B5E54]">
              Track 1: Donor Inflow
            </p>
            <p className="font-mono text-lg font-bold tabular-nums text-[#043927] mt-1">
              Rp {campaign.currentAmount.toLocaleString('id-ID')}
            </p>
          </div>
          <div className="rounded-xl border border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] p-4">
            <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#4B5E54]">
              Track 2: Settled Receipts
            </p>
            <p className="font-mono text-lg font-bold tabular-nums text-[#0C1712] mt-1">
              Rp {totalBudgetSpent.toLocaleString('id-ID')}
            </p>
          </div>
          <div className="rounded-xl border border-[rgba(4,57,39,0.12)] bg-[#EBF0EC] p-4">
            <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#043927]">
              Escrow Locked
            </p>
            <p className="font-mono text-lg font-bold tabular-nums text-[#043927] mt-1">
              Rp {escrowLocked.toLocaleString('id-ID')}
            </p>
          </div>
        </div>
      </div>

      {/* Trust & Transparency Disclosure */}
      <div className="bg-[#EBF0EC] border border-[rgba(4,57,39,0.12)] rounded-2xl p-5 text-xs text-[#0C1712] flex items-start space-x-3.5">
        <AlertCircle className="w-5 h-5 text-[#043927] flex-shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-bold text-[#043927]">
            Financial Disclosure &amp; Dual-Track Verification Policy
          </p>
          <p className="leading-relaxed text-[#4B5E54]">
            Institutional Chapter Verification signifies vetted official university letterhead accreditation. Donations made via Manual QRIS or Bank Transfer remain <strong className="text-[#0C1712]">&ldquo;Pending Confirmation&rdquo;</strong> until reconciled with SHA-256 bank receipts by the organization treasurer and co-signed by the supervising Faculty Advisor.
          </p>
        </div>
      </div>

      {/* Main Grid: Details, Itemized Budget, SHA-256 Proofs & Right Governance Column */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          {/* Campaign Purpose */}
          <div className="bg-white p-6 rounded-2xl border border-[rgba(4,57,39,0.12)] space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#0C1712]">
              Purpose &amp; Intended Use of Funds
            </h2>
            <p className="text-xs text-[#4B5E54] leading-relaxed whitespace-pre-line">
              {campaign.description}
            </p>
          </div>

          {/* Itemized Budget Breakdown Table */}
          <div className="bg-white rounded-2xl border border-[rgba(4,57,39,0.12)] overflow-hidden">
            <div className="p-4 border-b border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <FileText className="w-4 h-4 text-[#059669]" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#0C1712]">
                  Itemized Budget Allocation (Track 2)
                </h3>
              </div>
              <span className="font-mono text-[11px] text-[#059669] font-semibold">
                100% Itemized
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAFBF8] text-[#4B5E54] border-b border-[rgba(4,57,39,0.12)]">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold">Budget Item</th>
                    <th className="py-2.5 px-4 font-semibold">Allocated Target</th>
                    <th className="py-2.5 px-4 font-semibold">Disbursed / Spent</th>
                    <th className="py-2.5 px-4 font-semibold">Notes / Vendor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[rgba(4,57,39,0.12)] text-[#0C1712]">
                  {campaign.budgetItems.map((b, idx) => (
                    <tr key={idx} className="hover:bg-[#FAFBF8]">
                      <td className="py-3 px-4 font-semibold text-[#0C1712]">
                        {b.item}
                      </td>
                      <td className="py-3 px-4 font-mono font-medium tabular-nums text-[#0C1712]">
                        Rp {b.plannedAmount.toLocaleString('id-ID')}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold tabular-nums text-[#059669]">
                        Rp {b.spentAmount.toLocaleString('id-ID')}
                      </td>
                      <td className="py-3 px-4 text-[#4B5E54] text-[11px]">
                        {b.notes}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Cryptographic SHA-256 Receipts */}
          {campaignProofs.length > 0 && (
            <div className="bg-white rounded-2xl border border-[rgba(4,57,39,0.12)] overflow-hidden">
              <div className="p-4 border-b border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Lock className="w-4 h-4 text-[#043927]" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#0C1712]">
                    SHA-256 Receipt Proof Log
                  </h3>
                </div>
                <Link href="/dashboard/finance" className="text-[11px] font-semibold text-[#043927] hover:underline">
                  Full Treasury Portal →
                </Link>
              </div>
              <div className="divide-y divide-[rgba(4,57,39,0.12)]">
                {campaignProofs.map((tx) => (
                  <div key={tx.id} className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <p className="font-semibold text-[#0C1712]">
                        <span className="font-mono text-[#043927] mr-2">{tx.txId}</span>
                        {tx.counterparty}
                      </p>
                      <p className="font-mono text-[11px] tabular-nums text-[#4B5E54]">
                        {tx.proofHash} · {tx.trackLabel}
                      </p>
                    </div>
                    <span className="font-mono font-bold tabular-nums text-[#059669] shrink-0">
                      Rp {tx.amount.toLocaleString('id-ID')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Milestone Updates Timeline */}
          <div className="bg-white p-6 rounded-2xl border border-[rgba(4,57,39,0.12)] space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0C1712]">
              Progress &amp; Project Updates ({campaign.updates.length})
            </h3>
            <div className="space-y-4">
              {campaign.updates.map((u, idx) => (
                <div key={idx} className="border-l-2 border-[#059669] pl-4 space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#0C1712]">{u.title}</span>
                    <span className="font-mono text-[#4B5E54] text-[11px]">{u.date}</span>
                  </div>
                  <p className="text-xs text-[#4B5E54] leading-relaxed">{u.content}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Sidebar: Multi-Sig Governance Sign-Off, Bank Details & Donor Wall */}
        <div className="lg:col-span-4 space-y-6">
          <ContextInspector mode="governance" embedded />

          {/* Bank & QRIS Details Card */}
          <div className="bg-white p-5 rounded-2xl border border-[rgba(4,57,39,0.12)] space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0C1712]">
              Official Club Escrow Account
            </h3>
            <div className="p-3 bg-[#FAFBF8] rounded-xl border border-[rgba(4,57,39,0.12)] space-y-2">
              <p className="text-xs font-bold text-[#0C1712]">{campaign.bankInfo.bankName}</p>
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono font-semibold tabular-nums text-[#043927]">
                  {campaign.bankInfo.accountNumber}
                </span>
                <button
                  type="button"
                  onClick={handleCopyAccount}
                  className="p-1 text-[#4B5E54] hover:text-[#043927]"
                  title="Copy account number"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>
              {copiedAccount && (
                <span className="text-[10px] text-[#059669] font-semibold block">
                  Account number copied!
                </span>
              )}
              <p className="text-[11px] text-[#4B5E54]">
                A/N: {campaign.bankInfo.accountHolder}
              </p>
            </div>
          </div>

          {/* Recent Donors Wall */}
          <div className="bg-white p-5 rounded-2xl border border-[rgba(4,57,39,0.12)] space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0C1712]">
              Community Donor Wall ({campaignDonations.length})
            </h3>
            <div className="space-y-3">
              {campaignDonations.map((d) => (
                <div
                  key={d.id}
                  className="p-3 rounded-xl border border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] text-xs space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#0C1712]">
                      {d.isAnonymous ? 'Anonymous Supporter' : d.donorName}
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-[#059669]">
                      Rp {d.amount.toLocaleString('id-ID')}
                    </span>
                  </div>
                  {d.message && (
                    <p className="text-[11px] text-[#4B5E54] italic">&ldquo;{d.message}&rdquo;</p>
                  )}
                  <div className="flex items-center justify-between font-mono text-[10px] text-[#4B5E54] pt-1 border-t border-[rgba(4,57,39,0.12)]">
                    <span>{d.method}</span>
                    <span
                      className={`font-semibold ${
                        d.status === 'CONFIRMED' ? 'text-[#059669]' : 'text-amber-700'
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

      {/* Dual Checkout Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-[#0C1712]/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-[rgba(4,57,39,0.12)] space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[rgba(4,57,39,0.12)]">
              <h3 className="font-bold text-sm text-[#0C1712]">
                Support Campaign: {campaign.title}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-[#4B5E54] hover:text-[#0C1712] font-bold"
              >
                ✕
              </button>
            </div>

            {completedTx ? (
              <div className="text-center py-6 space-y-3">
                <div className="w-12 h-12 rounded-full bg-[#ECFDF5] text-[#059669] flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h4 className="font-bold text-base text-[#0C1712]">
                  {completedTx.status === 'CONFIRMED'
                    ? 'Payment Confirmed by Gateway!'
                    : 'Sandbox Escrow Receipt Issued!'}
                </h4>
                <p className="text-xs text-[#4B5E54] max-w-sm mx-auto leading-relaxed">
                  {completedTx.status === 'CONFIRMED'
                    ? `Thank you for your generous gift of Rp ${completedTx.amount.toLocaleString('id-ID')}. Your payment was instantly verified and recorded.`
                    : `Your pledge of Rp ${completedTx.amount.toLocaleString('id-ID')} has been assigned a cryptographic receipt hash and queued as "Pending Confirmation" for treasurer reconciliation.`}
                </p>
                <div className="p-3 bg-[#FAFBF8] rounded-xl border border-[rgba(4,57,39,0.12)] text-xs font-mono tabular-nums max-w-xs mx-auto space-y-1 text-[#043927]">
                  <p>TX: {completedTx.txId || completedTx.referenceCode}</p>
                  {completedTx.proofHash && <p>{completedTx.proofHash}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="btn-tactile mt-4 px-6 py-2 bg-[#043927] hover:bg-[#064E3B] text-white rounded-xl text-xs font-semibold"
                >
                  Close &amp; View Campaign
                </button>
              </div>
            ) : (
              <form onSubmit={handleDonationSubmit} className="space-y-4">
                <div className="flex rounded-xl bg-[#EBF0EC] p-1">
                  <button
                    type="button"
                    onClick={() => setMethod('QRIS_MANUAL')}
                    className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-editorial flex items-center justify-center space-x-1.5 ${
                      method === 'QRIS_MANUAL'
                        ? 'bg-white text-[#043927] shadow-2xs'
                        : 'text-[#4B5E54] hover:text-[#0C1712]'
                    }`}
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>Manual QRIS / Bank</span>
                  </button>

                  <button
                    type="button"
                    disabled
                    title="A payment provider is not connected"
                    className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-editorial flex items-center justify-center space-x-1.5 ${
                      method === 'GATEWAY_CARD'
                        ? 'bg-white text-[#043927] shadow-2xs'
                        : 'text-[#4B5E54] opacity-70'
                    }`}
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                    <span>Card payments unavailable</span>
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0C1712] mb-1">
                    Select Contribution Amount (IDR)
                  </label>
                  <div className="grid grid-cols-4 gap-2 mb-2">
                    {[50000, 100000, 250000, 500000].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setAmount(preset)}
                        className={`py-1.5 font-mono text-xs font-semibold rounded-lg border transition-editorial ${
                          amount === preset
                            ? 'bg-[#EBF0EC] border-[#043927] text-[#043927]'
                            : 'bg-white border-[rgba(4,57,39,0.12)] text-[#4B5E54] hover:bg-[#FAFBF8]'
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
                    className="w-full bg-[#FAFBF8] border border-[rgba(4,57,39,0.14)] rounded-lg p-2 font-mono text-xs text-[#0C1712] focus:outline-none focus:bg-white focus:border-[#043927]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#0C1712] mb-1">
                      Your Name
                    </label>
                    <input
                      type="text"
                      required
                      value={donorName}
                      onChange={(e) => setDonorName(e.target.value)}
                      className="w-full bg-[#FAFBF8] border border-[rgba(4,57,39,0.14)] rounded-lg p-2 text-xs text-[#0C1712] focus:outline-none focus:bg-white focus:border-[#043927]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0C1712] mb-1">
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      value={donorEmail}
                      onChange={(e) => setDonorEmail(e.target.value)}
                      className="w-full bg-[#FAFBF8] border border-[rgba(4,57,39,0.14)] rounded-lg p-2 text-xs text-[#0C1712] focus:outline-none focus:bg-white focus:border-[#043927]"
                    />
                  </div>
                </div>

                <label className="flex items-center space-x-2 text-xs text-[#4B5E54] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isAnonymous}
                    onChange={(e) => setIsAnonymous(e.target.checked)}
                    className="rounded border-[rgba(4,57,39,0.2)] text-[#043927] focus:ring-[#043927]"
                  />
                  <span>Display my contribution as Anonymous Supporter on the public donor wall</span>
                </label>

                <div>
                  <label className="block text-xs font-semibold text-[#0C1712] mb-1">
                    Support Message (Optional)
                  </label>
                  <input
                    type="text"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="e.g. Good luck at RoboCup!"
                    className="w-full bg-[#FAFBF8] border border-[rgba(4,57,39,0.14)] rounded-lg p-2 text-xs text-[#0C1712] focus:outline-none focus:bg-white focus:border-[#043927]"
                  />
                </div>

                <div className="p-3 bg-[#FAFBF8] rounded-xl border border-[rgba(4,57,39,0.12)] text-xs space-y-3">
                  <QrisDisplay
                    merchantName={campaign.bankInfo.accountHolder}
                    amount={amount}
                    referenceCode="QRIS-SCAN"
                  />

                  <div className="space-y-1">
                    <p className="font-semibold text-[#0C1712]">Or Manual Bank Transfer:</p>
                    <p className="text-[#4B5E54] text-[11px]">
                      Transfer to {campaign.bankInfo.bankName} Account:{' '}
                      <strong className="font-mono">{campaign.bankInfo.accountNumber}</strong> (A/N {campaign.bankInfo.accountHolder}).
                    </p>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[#0C1712] mb-1">
                      Payment Receipt URL / Transfer Reference:
                    </label>
                    <input
                      type="text"
                      value={receiptUrl}
                      onChange={(e) => setReceiptUrl(e.target.value)}
                      placeholder="https://... or bank reference number"
                      className="w-full bg-white border border-[rgba(4,57,39,0.14)] rounded-lg p-1.5 text-xs text-[#0C1712] focus:outline-none focus:border-[#043927]"
                    />
                  </div>
                </div>

                <p className="text-xs text-[#4B5E54]">
                  Demo contribution: generates a sandbox SHA-256 escrow receipt. No live funds are debited.
                </p>
                {donationError && <p role="alert" className="text-sm text-rose-700">{donationError}</p>}
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-tactile w-full py-2.5 bg-[#043927] hover:bg-[#064E3B] disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-2xs"
                >
                  {submitting
                    ? 'Issuing Escrow Receipt...'
                    : `Submit Rp ${amount.toLocaleString('id-ID')} Manual Transfer (Pending Confirmation)`}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
