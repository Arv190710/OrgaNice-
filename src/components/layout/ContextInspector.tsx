'use client';

import React from 'react';
import Link from 'next/link';
import {
  ShieldCheck,
  TrendingUp,
  X,
  ArrowUpRight,
} from 'lucide-react';
import { RANKING_SIGNALS } from '@/lib/adapters/workspace';

export type ContextInspectorMode = 'ranking';

interface ContextInspectorProps {
  mode?: ContextInspectorMode;
  onClose?: () => void;
  embedded?: boolean;
}

export function ContextInspector({
  onClose,
  embedded = false,
}: ContextInspectorProps) {
  return (
    <div
      className={
        embedded
          ? 'rounded-2xl border border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] p-5 space-y-4'
          : 'flex h-full flex-col bg-[#FAFBF8] p-5 space-y-5 overflow-y-auto'
      }
      aria-label="Feed Ranking Transparency"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#EBF0EC] text-[#043927]">
            <TrendingUp className="h-4 w-4" aria-hidden="true" />
          </span>
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#0C1712] truncate">
            Feed Ranking Rules
          </h2>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close contextual inspector"
            className="btn-tactile min-h-11 min-w-11 flex items-center justify-center rounded-lg text-[#4B5E54] hover:bg-[#EBF0EC] hover:text-[#0C1712]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="rounded-xl border border-[rgba(4,57,39,0.12)] bg-white p-4 space-y-3">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#EBF0EC] px-2.5 py-0.5 text-xs font-semibold text-[#043927]">
            Transparent Ordering
          </span>
          <p className="text-xs text-[#4B5E54] leading-relaxed">
            For You orders posts using deterministic rules rather than paid ad auctions. Following is always strictly chronological.
          </p>
        </div>

        <div className="space-y-2 border-t border-[rgba(4,57,39,0.12)] pt-3">
          {RANKING_SIGNALS.map((signal) => (
            <div key={signal.label} className="space-y-0.5 text-xs">
              <p className="font-semibold text-[#0C1712]">{signal.label}</p>
              <p className="text-[#4B5E54]">{signal.role}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-[rgba(4,57,39,0.12)] bg-white p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#0C1712]">
            Partner &amp; Verification Scope
          </span>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#043927]">
            <ShieldCheck className="h-4 w-4 text-[#059669]" aria-hidden="true" />
            Verified
          </span>
        </div>
        <p className="text-xs text-[#4B5E54] leading-relaxed">
          Partner badges require recipient confirmation. Organization verification confirms representation, not financial auditing.
        </p>
        <Link
          href="/partners"
          className="btn-tactile inline-flex min-h-11 w-full items-center justify-between rounded-lg border border-[rgba(4,57,39,0.14)] bg-[#FAFBF8] px-3 py-2 text-xs font-semibold text-[#043927] hover:bg-[#EBF0EC]"
        >
          <span>Browse Partner Opportunities</span>
          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
