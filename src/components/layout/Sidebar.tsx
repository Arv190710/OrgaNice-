'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useOrganiceStore } from '@/lib/store';
import {
  Home,
  Users,
  Building2,
  User,
  Calendar,
  Heart,
  BadgeCheck,
  ShieldAlert,
  Wallet,
  Sparkles,
  Settings,
  LayoutDashboard,
  ChevronRight,
} from 'lucide-react';

function SidebarContent() {
  const pathname = usePathname();
  const { activePersona, personas, setActivePersona, toggleCopilot } = useOrganiceStore();

  const isTreasurerOrOwner =
    activePersona.role === 'TREASURER' ||
    activePersona.role === 'ORG_OWNER' ||
    activePersona.role === 'INSTITUTION_ADMIN';

  const isPlatformAdmin = activePersona.role === 'PLATFORM_ADMIN';

  // Primary Botanical Editorial Navigation
  const primaryNav = [
    {
      name: 'Campus Stream',
      href: '/feed',
      icon: Home,
    },
    {
      name: 'Events & Quests',
      href: '/events',
      icon: Calendar,
    },
    {
      name: 'Verified Orgs',
      href: '/organizations',
      icon: Building2,
    },
    {
      name: 'Treasury Ledger',
      href: '/dashboard/finance',
      icon: Wallet,
    },
    {
      name: 'Fundraising',
      href: '/fundraising',
      icon: Heart,
    },
    {
      name: 'Connections',
      href: '/connections',
      icon: Users,
    },
    {
      name: 'Profile',
      href: `/profile/${activePersona.id}`,
      icon: User,
    },
  ];

  // Verification stays separate from daily discovery routes.
  const secondaryNav = [
    {
      name: 'Verification Center',
      href: '/verification',
      icon: BadgeCheck,
    },
  ];

  // Messaging and notifications are available through the header.
  const appNav = [
    {
      name: 'Settings',
      href: '/settings',
      icon: Settings,
    },
  ];

  const roleLabels: Record<string, string> = {
    STUDENT: 'Student Builder',
    ORG_OWNER: 'Org Lead',
    ORG_ADMIN: 'Org Admin',
    TREASURER: 'Treasurer',
    INSTITUTION_ADMIN: 'Faculty Advisor',
    PLATFORM_ADMIN: 'Platform Auditor',
    SPONSOR: 'Sponsor',
  };

  return (
    <aside className="w-64 bg-[#FAFBF8] border-r border-[rgba(4,57,39,0.12)] flex flex-col sticky top-0 h-screen select-none relative overflow-hidden">
      {/* Brand Logo & Title with Botanical Leaf Emblem */}
      <div className="h-16 px-5 border-b border-[rgba(4,57,39,0.12)] flex items-center justify-between shrink-0">
        <Link href="/feed" className="flex items-center space-x-2.5 group">
          <div className="w-8 h-8 rounded-xl bg-[#043927] text-white flex items-center justify-center shadow-2xs group-hover:bg-[#064E3B] transition-editorial">
            <svg
              className="w-4 h-4 text-white"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
              <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
            </svg>
          </div>
          <div>
            <span className="text-base font-bold tracking-tight text-[#0C1712] block leading-tight">
              OrgaNice
            </span>
            <span className="font-mono text-[10px] font-medium tracking-wider uppercase text-[#4B5E54] block">
              Botanical OS
            </span>
          </div>
        </Link>
        <span className="h-2 w-2 rounded-full bg-[#059669]" title="Workspace Active" />
      </div>

      {/* Main Nav Scrollable Area */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-4">
        {/* Core Nav Links */}
        <div className="space-y-1">
          <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#4B5E54]">
            Workspace
          </div>
          {primaryNav.map((item) => {
            const Icon = item.icon;
            const isActive = (() => {
              if (item.href === '/feed') return pathname === '/feed';
              if (item.href === '/events') return pathname.startsWith('/events') || pathname.startsWith('/journals');
              if (item.href === '/organizations') return pathname.startsWith('/organizations') || pathname.startsWith('/org');
              if (item.href === '/dashboard/finance') return pathname.startsWith('/dashboard/finance');
              if (item.href === '/fundraising') return pathname.startsWith('/fundraising');
              if (item.href === '/connections') return pathname.startsWith('/connections');
              if (item.href.startsWith('/profile')) return pathname.startsWith('/profile');
              return pathname === item.href;
            })();

            return (
              <Link
                key={item.name}
                href={item.href}
                aria-current={isActive ? 'page' : undefined}
                className={`btn-tactile flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold ${
                  isActive
                    ? 'bg-[#EBF0EC] text-[#043927] border border-[rgba(4,57,39,0.12)]'
                    : 'text-[#4B5E54] hover:bg-[#EBF0EC]/60 hover:text-[#0C1712] border border-transparent'
                }`}
              >
                <div className="flex items-center space-x-2.5 min-w-0">
                  <Icon
                    className={`w-4 h-4 flex-shrink-0 ${
                      isActive ? 'text-[#043927]' : 'text-[#4B5E54]'
                    }`}
                  />
                  <span className="truncate">{item.name}</span>
                </div>
                {isActive && <span className="h-1.5 w-1.5 rounded-full bg-[#059669] shrink-0" />}
              </Link>
            );
          })}

          {appNav.map((item) => {
            const Icon = item.icon;
            const isActive = pathname.startsWith(item.href);

            return (
              <Link
                key={item.name}
                href={item.href}
                aria-current={isActive ? 'page' : undefined}
                className={`btn-tactile flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold ${
                  isActive
                    ? 'bg-[#EBF0EC] text-[#043927] border border-[rgba(4,57,39,0.12)]'
                    : 'text-[#4B5E54] hover:bg-[#EBF0EC]/60 hover:text-[#0C1712] border border-transparent'
                }`}
              >
                <div className="flex items-center space-x-2.5 min-w-0">
                  <Icon
                    className={`w-4 h-4 flex-shrink-0 ${
                      isActive ? 'text-[#043927]' : 'text-[#4B5E54]'
                    }`}
                  />
                  <span className="truncate">{item.name}</span>
                </div>
                {isActive && <span className="h-1.5 w-1.5 rounded-full bg-[#059669] shrink-0" />}
              </Link>
            );
          })}
        </div>

        {/* Explore & Verification */}
        <div className="pt-3 border-t border-[rgba(4,57,39,0.12)]">
          <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#4B5E54]">
            Governance & Trust
          </div>
          <div className="space-y-1">
            {secondaryNav.map((item) => {
              const Icon = item.icon;
              const isActive = pathname.startsWith(item.href);

              return (
                <Link
                  key={item.name}
                  href={item.href}
                  aria-current={isActive ? 'page' : undefined}
                  className={`btn-tactile flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold ${
                    isActive
                      ? 'bg-[#EBF0EC] text-[#043927] border border-[rgba(4,57,39,0.12)]'
                      : 'text-[#4B5E54] hover:bg-[#EBF0EC]/60 hover:text-[#0C1712] border border-transparent'
                  }`}
                >
                  <div className="flex items-center space-x-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 flex-shrink-0 ${
                        isActive ? 'text-[#059669]' : 'text-[#4B5E54]'
                      }`}
                    />
                    <span className="truncate">{item.name}</span>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 opacity-40" />
                </Link>
              );
            })}
          </div>
        </div>

        {/* Role Management (RBAC) */}
        {(isTreasurerOrOwner || isPlatformAdmin) && (
          <div className="pt-3 border-t border-[rgba(4,57,39,0.12)]">
            <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#4B5E54]">
              Management
            </div>
            <div className="space-y-1">
              {(activePersona.role === 'ORG_OWNER' ||
                activePersona.role === 'ORG_ADMIN' ||
                activePersona.role === 'INSTITUTION_ADMIN') && (
                <Link
                  href="/dashboard/org"
                  className={`btn-tactile flex items-center space-x-2.5 px-3 py-2 rounded-xl text-xs font-semibold ${
                    pathname === '/dashboard/org'
                      ? 'bg-[#EBF0EC] text-[#043927]'
                      : 'text-[#4B5E54] hover:bg-[#EBF0EC]/60 hover:text-[#0C1712]'
                  }`}
                >
                  <LayoutDashboard className="w-4 h-4 text-[#043927] flex-shrink-0" />
                  <span>Club Dashboard</span>
                </Link>
              )}

              {isPlatformAdmin && (
                <Link
                  href="/admin"
                  className={`btn-tactile flex items-center space-x-2.5 px-3 py-2 rounded-xl text-xs font-semibold ${
                    pathname === '/admin'
                      ? 'bg-rose-50 text-rose-900'
                      : 'text-[#4B5E54] hover:bg-[#EBF0EC]/60 hover:text-[#0C1712]'
                  }`}
                >
                  <ShieldAlert className="w-4 h-4 text-rose-600 flex-shrink-0" />
                  <span>Admin Console</span>
                </Link>
              )}
            </div>
          </div>
        )}

        {/* Studio & Demo Tools (Isolated Section strictly adhering to tests) */}
        <div className="pt-3 border-t border-[rgba(4,57,39,0.12)]">
          <div className="px-3 pb-1.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#4B5E54]">
            <span>Studio & Demo Tools</span>
            <span className="bg-[#EBF0EC] text-[#043927] px-1.5 py-0.5 rounded text-[9px] font-semibold border border-[rgba(4,57,39,0.12)]">
              Demo
            </span>
          </div>
          <Link
            href="/launch"
            className={`btn-tactile flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold ${
              pathname === '/launch'
                ? 'bg-[#EBF0EC] text-[#043927]'
                : 'text-[#4B5E54] hover:bg-[#EBF0EC]/60 hover:text-[#0C1712]'
            }`}
          >
            <div className="flex items-center space-x-2.5">
              <Sparkles className="w-4 h-4 text-[#059669] flex-shrink-0" />
              <span>Insta Launch Studio</span>
            </div>
            <span className="text-[10px] bg-white text-[#4B5E54] border border-[rgba(4,57,39,0.12)] px-1.5 py-0.5 rounded font-medium">
              Preview
            </span>
          </Link>
        </div>

        {/* Bottom Persona / Role Switcher Card */}
        <div className="rounded-2xl border border-[rgba(4,57,39,0.12)] bg-white p-3.5 space-y-2.5 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#4B5E54]">
              Active Role
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#EBF0EC] px-2 py-0.5 text-[10px] font-semibold text-[#043927]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#059669]" />
              {roleLabels[activePersona.role] || activePersona.role}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={activePersona.avatar}
              alt={activePersona.name}
              className="h-8 w-8 rounded-full object-cover border border-[rgba(4,57,39,0.12)] shrink-0"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-[#0C1712] truncate">
                {activePersona.name}
              </p>
              <p className="font-mono text-[10px] text-[#4B5E54] truncate">
                {activePersona.handle}
              </p>
            </div>
          </div>

          <label className="block">
            <span className="sr-only">Switch workspace persona</span>
            <select
              aria-label="Switch workspace persona"
              value={activePersona.id}
              onChange={(e) => setActivePersona(e.target.value)}
              className="w-full rounded-lg border border-[rgba(4,57,39,0.14)] bg-[#FAFBF8] px-2.5 py-1.5 text-[11px] font-medium text-[#0C1712] focus:outline-none focus:border-[#043927]"
            >
              {personas.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({roleLabels[p.role] || p.role})
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={toggleCopilot}
            className="btn-tactile w-full rounded-lg bg-[#EBF0EC] hover:bg-[#dce5de] px-3 py-1.5 text-[11px] font-semibold text-[#043927] flex items-center justify-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#059669]" />
            <span>Open Copilot Guide</span>
          </button>
        </div>
      </div>
    </aside>
  );
}

export const Sidebar: React.FC = () => {
  return (
    <Suspense
      fallback={
        <aside className="w-64 bg-[#FAFBF8] border-r border-[rgba(4,57,39,0.12)] sticky top-0 h-screen" />
      }
    >
      <SidebarContent />
    </Suspense>
  );
};
