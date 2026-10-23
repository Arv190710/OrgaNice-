'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useOrganiceStore } from '@/lib/store';
import { Search, Bell, Plus, Sparkles, MessageSquare, ShieldCheck, CheckCircle2 } from 'lucide-react';

interface HeaderProps {
  onMobileMenuToggle?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onMobileMenuToggle }) => {
  const router = useRouter();
  const { activePersona, toggleCopilot } = useOrganiceStore();
  const [searchQuery, setSearchQuery] = useState('');

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/events?q=${encodeURIComponent(searchQuery)}`);
    }
  };

  return (
    <header className="h-14 bg-white border-b border-slate-200 px-4 md:px-6 flex items-center justify-between z-30">
      {/* Mobile Menu trigger & Search */}
      <div className="flex items-center space-x-3 flex-1 max-w-lg">
        {onMobileMenuToggle && (
          <button
            onClick={onMobileMenuToggle}
            className="md:hidden p-1.5 rounded-md text-slate-500 hover:bg-slate-100"
            aria-label="Toggle Mobile Menu"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 6h16M4 12h16M4 18h16"
              />
            </svg>
          </button>
        )}

        <form onSubmit={handleSearchSubmit} className="relative w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search competitions, organizations, campaigns, or students..."
            className="w-full bg-slate-50 border border-slate-200 focus:border-emerald-500 focus:bg-white rounded-lg pl-9 pr-4 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none transition-colors"
          />
        </form>
      </div>

      {/* Action Controls */}
      <div className="flex items-center space-x-3 ml-4">
        {/* AI Copilot shortcut */}
        <button
          onClick={toggleCopilot}
          className="hidden sm:inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors"
          title="Open Organice Copilot"
        >
          <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
          <span>Ask Copilot</span>
        </button>

        {/* Notifications */}
        <Link
          href="/notifications"
          className="relative p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition-colors"
          title="Notifications"
        >
          <Bell className="w-4 h-4" />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-emerald-600 rounded-full ring-2 ring-white" />
        </Link>

        {/* Messages */}
        <Link
          href="/messages"
          className="p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition-colors"
          title="Messages & Networking"
        >
          <MessageSquare className="w-4 h-4" />
        </Link>

        <div className="h-5 w-px bg-slate-200" />

        {/* Profile Avatar & Badge */}
        <Link
          href={`/profile/${activePersona.id}`}
          className="flex items-center space-x-2 pl-1 hover:opacity-90 transition-opacity"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={activePersona.avatar}
            alt={activePersona.name}
            className="w-7 h-7 rounded-full object-cover border border-slate-200"
          />
          <div className="hidden lg:block text-left">
            <span className="text-xs font-semibold text-slate-900 block leading-tight truncate max-w-[120px]">
              {activePersona.name}
            </span>
            <span className="text-[10px] text-slate-500 block leading-none">
              {activePersona.handle}
            </span>
          </div>
        </Link>
      </div>
    </header>
  );
};
