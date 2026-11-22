'use client';

import React from 'react';
import { QrCode, ShieldCheck } from 'lucide-react';

interface QrisDisplayProps {
  merchantName: string;
  amount: number;
  referenceCode: string;
}

export const QrisDisplay: React.FC<QrisDisplayProps> = ({
  merchantName,
  amount,
  referenceCode,
}) => {
  return (
    <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm max-w-xs mx-auto text-center space-y-3">
      {/* QRIS Header */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-2">
        <div className="flex items-center space-x-1.5">
          <span className="font-extrabold text-sm tracking-tight text-slate-900">
            QRIS
          </span>
          <span className="text-[9px] text-slate-400 font-medium">
            (Quick Response Code Indonesia Standard)
          </span>
        </div>
        <ShieldCheck className="w-4 h-4 text-emerald-600" />
      </div>

      <div className="text-left space-y-0.5">
        <p className="text-xs font-bold text-slate-900 truncate">
          {merchantName}
        </p>
        <p className="text-[10px] text-slate-400 font-mono">
          NMID: ID1020268821901
        </p>
      </div>

      {/* SVG QR Code Simulation */}
      <div className="relative p-3 bg-slate-50 border border-slate-200 rounded-xl inline-block">
        <svg
          viewBox="0 0 160 160"
          className="w-40 h-40 mx-auto"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Outer Border */}
          <rect width="160" height="160" fill="white" />
          {/* Top-Left Finder Pattern */}
          <rect x="10" y="10" width="40" height="40" fill="#0F172A" />
          <rect x="16" y="16" width="28" height="28" fill="white" />
          <rect x="22" y="22" width="16" height="16" fill="#0F172A" />

          {/* Top-Right Finder Pattern */}
          <rect x="110" y="10" width="40" height="40" fill="#0F172A" />
          <rect x="116" y="16" width="28" height="28" fill="white" />
          <rect x="122" y="22" width="16" height="16" fill="#0F172A" />

          {/* Bottom-Left Finder Pattern */}
          <rect x="10" y="110" width="40" height="40" fill="#0F172A" />
          <rect x="16" y="116" width="28" height="28" fill="white" />
          <rect x="22" y="122" width="16" height="16" fill="#0F172A" />

          {/* Data Pattern Clusters */}
          <rect x="58" y="15" width="8" height="8" fill="#0F172A" />
          <rect x="74" y="22" width="8" height="8" fill="#0F172A" />
          <rect x="90" y="15" width="8" height="8" fill="#0F172A" />
          <rect x="62" y="32" width="12" height="6" fill="#0F172A" />
          <rect x="80" y="35" width="14" height="6" fill="#0F172A" />

          <rect x="18" y="58" width="6" height="12" fill="#0F172A" />
          <rect x="30" y="66" width="12" height="6" fill="#0F172A" />
          <rect x="22" y="80" width="16" height="8" fill="#0F172A" />

          {/* Center Pattern & Logo Emblem */}
          <rect x="58" y="58" width="44" height="44" fill="#059669" rx="6" />
          <path
            d="M74 80L80 86L90 74"
            stroke="white"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          <rect x="115" y="60" width="8" height="8" fill="#0F172A" />
          <rect x="130" y="75" width="10" height="10" fill="#0F172A" />
          <rect x="118" y="90" width="8" height="8" fill="#0F172A" />

          <rect x="60" y="115" width="12" height="8" fill="#0F172A" />
          <rect x="80" y="120" width="14" height="8" fill="#0F172A" />
          <rect x="105" y="115" width="8" height="12" fill="#0F172A" />
          <rect x="125" y="125" width="15" height="8" fill="#0F172A" />
        </svg>
      </div>

      <div className="bg-slate-50 p-2 rounded-lg border border-slate-200">
        <span className="text-[10px] text-slate-500 block">Donation Amount:</span>
        <span className="text-sm font-bold text-slate-900">
          Rp {amount.toLocaleString('id-ID')}
        </span>
      </div>

      <p className="text-[10px] text-slate-400">
        Scan using GoPay, OVO, Dana, BCA Mobile, Livin Mandiri, or any QRIS-supported banking app.
      </p>
    </div>
  );
};
