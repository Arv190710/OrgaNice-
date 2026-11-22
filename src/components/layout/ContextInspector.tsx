'use client';

import React from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Download,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  X,
  ArrowUpRight,
  Lock,
} from 'lucide-react';
import {
  getCopilotRankingProof,
  getGovernanceSignOff,
} from '@/lib/adapters/workspace';

export type ContextInspectorMode = 'ranking' | 'governance';

interface ContextInspectorProps {
  mode: ContextInspectorMode;
  onOpenCopilot?: () => void;
  onExportCsv?: () => void;
  onClose?: () => void;
  embedded?: boolean;
}

export function ContextInspector({
  mode,
  onOpenCopilot,
  onExportCsv,
  onClose,
  embedded = false,
}: ContextInspectorProps) {
  const ranking = getCopilotRankingProof();
  const governance = getGovernanceSignOff();

  const scoreCircumference = 2 * Math.PI * 26;
  const scoreOffset = scoreCircumference * (1 - ranking.totalScore / 100);

  return (
    <div
      className={
        embedded
          ? 'rounded-2xl border border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] p-5 space-y-4'
          : 'flex h-full flex-col bg-[#FAFBF8] p-5 space-y-5 overflow-y-auto'
      }
      aria-label={mode === 'governance' ? 'Multi-Sig Governance Sign-Off' : 'Copilot and Ranking Proof'}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#EBF0EC] text-[#043927]">
            {mode === 'governance' ? (
              <Lock className="h-3.5 w-3.5" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
          </span>
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#0C1712] truncate">
            {mode === 'governance'
              ? 'Multi-Sig Governance Sign-Off'
              : '✦ Copilot & Ranking Proof'}
          </h2>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close contextual inspector"
            className="btn-tactile rounded-lg p-1.5 text-[#4B5E54] hover:bg-[#EBF0EC] hover:text-[#0C1712]"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {mode === 'ranking' ? (
        <>
          {/* Hype Score Ring Gauge & Totals */}
          <div className="rounded-xl border border-[rgba(4,57,39,0.12)] bg-white p-4">
            <div className="flex items-center gap-4">
              <div className="relative h-16 w-16 shrink-0 flex items-center justify-center">
                <svg className="h-16 w-16 -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
                  <circle
                    cx="32"
                    cy="32"
                    r="26"
                    fill="none"
                    stroke="#EBF0EC"
                    strokeWidth="6"
                  />
                  <circle
                    cx="32"
                    cy="32"
                    r="26"
                    fill="none"
                    stroke="#043927"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={scoreCircumference}
                    strokeDashoffset={scoreOffset}
                  />
                </svg>
                <span className="absolute font-mono text-sm font-bold tabular-nums text-[#0C1712]">
                  {ranking.totalScore}
                </span>
              </div>

              <div className="min-w-0 flex-1 space-y-1">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#EBF0EC] px-2 py-0.5 text-[10px] font-bold tracking-wider text-[#043927]">
                  <TrendingUp className="h-3 w-3 text-[#059669]" />
                  {ranking.percentileLabel}
                </span>
                <p className="font-mono text-xs font-semibold tabular-nums text-[#0C1712]">
                  {ranking.engagementsLabel}
                </p>
                <p className="text-[11px] text-[#4B5E54] leading-snug">
                  {ranking.auditNote}
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-2 border-t border-[rgba(4,57,39,0.12)] pt-3">
              {ranking.factors.map((factor) => (
                <div
                  key={factor.label}
                  className="flex items-center justify-between text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-[#0C1712]">{factor.label}</span>
                    <span className="ml-1.5 text-[11px] text-[#4B5E54]">
                      ({factor.detail})
                    </span>
                  </div>
                  <span className="font-mono font-bold tabular-nums text-[#059669]">
                    {factor.delta}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-3 rounded-lg bg-[#EBF0EC]/70 px-3 py-2 font-mono text-[11px] tabular-nums text-[#043927]">
              {ranking.formulaSummary}
            </div>
          </div>

          <div className="rounded-xl border border-[rgba(4,57,39,0.12)] bg-white p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-[#0C1712]">
                Escrow Readiness Proof
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#059669]">
                <ShieldCheck className="h-3.5 w-3.5" />
                Verified
              </span>
            </div>
            <p className="font-mono text-[11px] tabular-nums text-[#4B5E54]">
              SHA-256: 8f2a...c014 · 0 Discrepancies
            </p>
            <Link
              href="/dashboard/finance"
              className="btn-tactile inline-flex w-full items-center justify-between rounded-lg border border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] px-3 py-2 text-xs font-semibold text-[#043927] hover:bg-[#EBF0EC]"
            >
              <span>Inspect Dual-Track Ledger</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {onOpenCopilot && (
            <button
              type="button"
              onClick={onOpenCopilot}
              className="btn-tactile w-full rounded-xl bg-[#043927] hover:bg-[#064E3B] px-4 py-2.5 text-xs font-semibold text-white flex items-center justify-center gap-2 shadow-2xs"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Ask OrgaNice Copilot</span>
            </button>
          )}
        </>
      ) : (
        <>
          {/* Multi-Sig Governance Sign-Off */}
          <div className="rounded-xl border border-[rgba(4,57,39,0.12)] bg-white p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#0C1712]">
                {governance.campaignLabel}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] border border-[#059669]/25 px-2 py-0.5 font-mono text-[10px] font-bold text-[#059669]">
                2/2 SIGNED
              </span>
            </div>

            <div className="space-y-2.5">
              {governance.signers.map((signer) => (
                <div
                  key={signer.role}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0C1712] truncate">
                      {signer.role}
                    </p>
                    <p className="font-mono text-[11px] tabular-nums text-[#4B5E54] truncate">
                      {signer.identity} · {signer.timestamp}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#059669] shrink-0">
                    <CheckCircle2 className="h-4 w-4" />
                    Verified
                  </span>
                </div>
              ))}
            </div>

            <div className="rounded-lg bg-[#EBF0EC]/70 px-3 py-2 space-y-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#4B5E54]">
                Cryptographic Merkle Root
              </p>
              <p className="font-mono text-[11px] tabular-nums font-semibold text-[#043927]">
                {governance.merkleRoot}
              </p>
            </div>
          </div>

          {onExportCsv ? (
            <button
              type="button"
              onClick={onExportCsv}
              className="btn-tactile w-full rounded-xl bg-[#043927] hover:bg-[#064E3B] px-4 py-2.5 text-xs font-semibold text-white flex items-center justify-center gap-2 shadow-2xs"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export Signed Audit CSV</span>
            </button>
          ) : (
            <Link
              href="/dashboard/finance"
              className="btn-tactile w-full rounded-xl bg-[#043927] hover:bg-[#064E3B] px-4 py-2.5 text-xs font-semibold text-white flex items-center justify-center gap-2 shadow-2xs"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export Signed Audit CSV</span>
            </Link>
          )}
        </>
      )}
    </div>
  );
}
