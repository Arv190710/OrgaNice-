'use client';

import React from 'react';
import Link from 'next/link';
import {
  ShieldCheck,
  TrendingUp,
  X,
  ArrowUpRight,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';

export type ContextInspectorMode = 'ranking';

interface ContextInspectorProps {
  mode?: ContextInspectorMode;
  onClose?: () => void;
  embedded?: boolean;
}

const SIGNAL_INDEXES = [0, 1, 2, 3] as const;

export function ContextInspector({
  onClose,
  embedded = false,
}: ContextInspectorProps) {
  const { t } = useI18n();
  return (
    <div
      className={
        embedded
          ? 'rounded-2xl border border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] p-5 space-y-4'
          : 'flex h-full flex-col bg-[#FAFBF8] p-5 space-y-5 overflow-y-auto'
      }
      aria-label={t('inspector.aria')}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#EBF0EC] text-[#043927]">
            <TrendingUp className="h-4 w-4" aria-hidden="true" />
          </span>
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#0C1712] truncate">
            {t('inspector.heading')}
          </h2>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="btn-tactile min-h-11 min-w-11 flex items-center justify-center rounded-lg text-[#4B5E54] hover:bg-[#EBF0EC] hover:text-[#0C1712]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="rounded-xl border border-[rgba(4,57,39,0.12)] bg-white p-4 space-y-3">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#EBF0EC] px-2.5 py-0.5 text-xs font-semibold text-[#043927]">
            {t('inspector.transparentOrdering')}
          </span>
          <p className="text-xs text-[#4B5E54] leading-relaxed">
            {t('inspector.orderingDesc')}
          </p>
        </div>

        <div className="space-y-2 border-t border-[rgba(4,57,39,0.12)] pt-3">
          {SIGNAL_INDEXES.map((idx) => (
            <div key={idx} className="space-y-0.5 text-xs">
              <p className="font-semibold text-[#0C1712]">{t(`inspector.signals.${idx}.label`)}</p>
              <p className="text-[#4B5E54]">{t(`inspector.signals.${idx}.role`)}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-[rgba(4,57,39,0.12)] bg-white p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#0C1712]">
            {t('inspector.partnerScopeHeading')}
          </span>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#043927]">
            <ShieldCheck className="h-4 w-4 text-[#059669]" aria-hidden="true" />
            {t('common.verified')}
          </span>
        </div>
        <p className="text-xs text-[#4B5E54] leading-relaxed">
          {t('inspector.partnerScopeDesc')}
        </p>
        <Link
          href="/partners"
          className="btn-tactile inline-flex min-h-11 w-full items-center justify-between rounded-lg border border-[rgba(4,57,39,0.14)] bg-[#FAFBF8] px-3 py-2 text-xs font-semibold text-[#043927] hover:bg-[#EBF0EC]"
        >
          <span>{t('inspector.browseOpportunities')}</span>
          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
